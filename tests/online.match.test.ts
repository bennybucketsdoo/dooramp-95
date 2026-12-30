import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HZ } from '../src/preset.ts'
import { callPenalty, endPlay } from '../src/rules/book.ts'
import { neutral, type Input } from '../src/shared.ts'
import { initialSettings, type InputPacket } from '../src/online/protocol.ts'
import { attemptSeconds, breakSeconds, Match, readFrame } from '../src/online/match.ts'

const packet=(seq:number,input:Partial<Input>={}):InputPacket=>({type:'input',seq,input:{...neutral(),...input}})
const wire=<T>(value:T):T=>JSON.parse(JSON.stringify(value))
function advance(m:Match,ticks:number){
  for(let i=0;i<ticks;i++)m.step()
}

test('room settings supply the same server-owned opening roster, court, rules and seats to all devices',()=>{
  for(const mode of ['versus','coop','duos'] as const){
    const settings=initialSettings(mode)
    settings.away=15
    settings.court='away'
    settings.lineups[0]=[2,1]
    settings.difficulty='allstar'
    settings.benny=true
    settings.quarter=30
    settings.overtime=45
    const m=new Match(settings)
    const opening=m.packet()
    const a=readFrame(undefined,wire(opening)),b=readFrame(undefined,wire(opening))
    assert.deepEqual(a,b)
    assert.deepEqual(a,wire(m.game))
    assert.equal(a.setup.court,'school')
    assert.equal(a.ref.phase,'inbound')
    assert.equal(a.ref.clock,30*HZ)
    assert.equal(a.ref.config.overtime,45)
    assert.equal(a.ref.config.difficulty,'allstar')
    assert.equal(a.players[a.ball.holder!].name,'Ben Martinsen')
    assert.equal(a.players[0].name,'Clark Sheffield')
    assert.deepEqual(a.seats?.map(s=>s.team),mode==='duos'?[0,0,1,1]:mode==='coop'?[0,0]:[0,1])
    m.step()
    assert.equal(a.tick,0)
    assert.equal(readFrame(undefined,opening).tick,0)
  }
})

test('only valid ordered controls enter the assigned channel and a short tap survives a batched arrival',()=>{
  const m=new Match(initialSettings('duos'))
  for(const invalid of [
    null,{},{type:'input',seq:1,input:null},packet(-1),packet(Infinity),packet(1.5),
    packet(0,{x:1.1}),packet(0,{y:NaN}),packet(0,{x:-Infinity}),
    {...packet(0),input:{...neutral(),shoot:1}},{...packet(0),input:{...neutral(),score:[100,0]}},
  ])assert.equal(m.receive(0,invalid as InputPacket),false)
  for(const i of [-1,4,1.5])assert.equal(m.receive(i,packet(0)),false)
  const tap=packet(0,{shoot:true})
  assert.ok(m.receive(0,tap))
  tap.input.shoot=false
  assert.ok(m.receive(0,packet(2)))
  assert.ok(!m.receive(0,packet(2,{pass:true})))
  assert.ok(!m.receive(0,packet(1,{pump:true})))
  for(const i of [1,2,3])assert.ok(m.receive(i,packet(0,{x:i/4})))
  m.step()
  assert.deepEqual(m.game.inputs.map(k=>k?.x),[0,.25,.5,.75])
  assert.equal(m.game.inputs[0].shoot,true)
  m.step()
  assert.equal(m.game.inputs[0].shoot,false)
  assert.equal(m.game.attempting,true)
  assert.deepEqual(m.game.ref.score,[0,0])
})

test('the host ignores retired switch requests from older clients',()=>{
  const m=new Match({...initialSettings('versus'),benny:true})
  const before=[...m.game.controlled]
  for(const i of [0,1])assert.ok(m.receive(i,packet(0,{switch:true})))
  m.step()
  assert.deepEqual(m.game.controlled,before)
  assert.ok(m.game.inputs.every(input=>!input?.switch))
})

test('disconnect discards queued actions and restores a neutral seat with a new sequence on return',()=>{
  const m=new Match(initialSettings('coop'))
  assert.ok(m.receive(0,packet(55,{shoot:true})))
  assert.ok(m.receive(1,packet(55,{x:1})))
  m.disconnect(0)
  assert.ok(!m.receive(0,packet(56,{pump:true})))
  m.step()
  assert.ok(m.game.agents[0].mind)
  assert.deepEqual(m.game.inputs[0],neutral())
  m.reconnect(0)
  m.step()
  assert.deepEqual(m.game.inputs[0],neutral())
  assert.equal(m.game.agents[0].mind,undefined)
  assert.ok(m.receive(0,packet(0,{y:1})))
  m.step()
  assert.equal(m.game.inputs[0].y,1)
  assert.equal(m.game.inputs[1].x,1)
})

test('only the offended team can decline a whistle, without the same press tossing the inbound',()=>{
  const m=new Match({...initialSettings('duos'),benny:true})
  callPenalty(m.game.ref,{kind:'technical',player:2})
  m.receive(3,packet(1,{toss:true}))
  m.step()
  assert.ok(m.game.ref.penalty)
  m.receive(1,packet(1,{toss:true}))
  advance(m,4)
  assert.equal(m.game.ref.penalty,null)
  assert.equal(m.game.ref.phase,'inbound')
  assert.equal(m.game.inputs[1].toss,false)
  assert.equal(m.game.ball.holder,1)
  m.receive(1,packet(2))
  m.receive(1,packet(3,{toss:true}))
  advance(m,2)
  assert.equal(m.game.inputs[1].toss,true)
})

test('unattended opening and free throw decisions expire without pausing the room',()=>{
  const m=new Match(initialSettings('versus'))
  advance(m,attemptSeconds*HZ-1)
  assert.equal(m.game.ref.phase,'opening')
  m.step()
  assert.equal(m.game.ref.phase,'stoppage')
  assert.equal(m.game.ref.possession,1)
  m.game.ref.freeThrow={team:1,player:3}
  advance(m,8*HZ)
  assert.equal(m.game.ref.phase,'freeThrow')
  assert.equal(m.game.ref.shooter,3)
  advance(m,attemptSeconds*HZ)
  assert.equal(m.game.ref.phase,'stoppage')
  assert.equal(m.game.ref.possession,0)
})

test('20 Hz JSON deltas reconstruct the exact game, including journals, restarts and rejoin',()=>{
  const m=new Match({...initialSettings('duos'),quarter:15})
  m.game.rng=1995
  let view=readFrame(undefined,wire(m.packet()))
  const opening=view
  for(const i of [0,1,2,3])m.disconnect(i)
  let contacts=0
  for(let i=1;i<=180;i++){
    if(i===111)m.reconnect(3)
    advance(m,HZ/20)
    const update=wire(m.packet(i===111))
    if('game' in update){
      assert.equal(i,111)
      view=readFrame(undefined,update)
    }else{
      contacts+=update.contacts.length
      assert.ok(!Object.hasOwn(update.patch,'teams'))
      assert.ok(!Object.hasOwn(update.patch,'setup'))
      assert.equal(update.events.length,m.game.ref.events.length-view.ref.events.length)
      if(i===2)assert.throws(()=>readFrame(opening,update),/Missing match frame/)
      view=readFrame(view,update)
    }
    assert.deepEqual(view,wire(m.game),'tick '+update.tick)
  }
  assert.ok(contacts>0)
  assert.ok(view.start>0)
  assert.equal(opening.tick,0)
  assert.ok(opening.seats!.every(s=>s.connected))
})

test('a tied fourth quarter starts the selected online OT clock after the break',()=>{
  const m=new Match({...initialSettings('duos'),benny:true,quarter:90,overtime:15})
  const r=m.game.ref
  r.period=4
  endPlay(r,1,'OUT')
  r.clock=0
  m.step()
  assert.equal(m.game.onlineBreak,breakSeconds)
  advance(m,breakSeconds*HZ)
  assert.equal(r.period,5)
  assert.equal(r.phase,'opening')
  assert.equal(r.clock,15*HZ)
  assert.equal(readFrame(undefined,wire(m.packet(true))).ref.clock,15*HZ)
})

test('the authoritative clock advances quarters to a final score and freezes there',()=>{
  const m=new Match({...initialSettings('coop'),quarter:15})
  m.game.rng=1995
  m.disconnect(0)
  m.disconnect(1)
  for(let i=0;i<60000 && m.game.ref.phase!=='final';i++)m.step()
  const g=m.game,tick=g.tick
  assert.equal(g.ref.phase,'final')
  assert.ok(g.ref.period>=4)
  assert.ok(g.ref.winner!=null)
  assert.ok(g.ref.score[g.ref.winner]>g.ref.score[g.ref.winner===0?1:0])
  m.step()
  assert.equal(g.tick,tick)
})
