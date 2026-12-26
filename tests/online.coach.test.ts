import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HZ } from '../src/preset.ts'
import { neutral } from '../src/shared.ts'
import { callPenalty, endPlay } from '../src/rules/book.ts'
import { subsAllowed, timeoutAllowed } from '../src/online/coaching.ts'
import { initialSettings, type CoachAction } from '../src/online/protocol.ts'
import { breakSeconds, Match, readFrame, timeoutSeconds } from '../src/online/match.ts'

const inbound=()=>new Match({...initialSettings('duos'),benny:true})
const wire=<T>(value:T):T=>JSON.parse(JSON.stringify(value))
function advance(m:Match,ticks:number){
  for(let i=0;i<ticks;i++)m.step()
}
function horn(m:Match){
  const r=m.game.ref
  endPlay(r,1,'OUT')
  r.clock=0
  m.step()
  assert.equal(r.phase,'period')
}

test('coaching changes only the connected team’s plan and never accepts raw game commands',()=>{
  const m=new Match(initialSettings('coop')),g=m.game
  const snapshot=structuredClone(g)
  for(const action of [null,{}, {kind:'next'}, {kind:'shooter',player:1}, {kind:'injury'},
    {kind:'plan',tactic:'toString'},{kind:'plan',tactic:['alley']},{kind:'plan',tactic:'unknown'}])
    assert.throws(()=>m.coach(0,action as CoachAction))
  assert.throws(()=>m.coach(1,{kind:'plan',tactic:'alley'}))
  assert.throws(()=>m.coach(0,{kind:'timeout'}),/inbound/)
  assert.deepEqual(g,snapshot)
  for(const tactic of ['attack','alley','pressure','passing','balanced'] as const){
    m.coach(0,{kind:'plan',tactic})
    assert.deepEqual(g.tactics,[tactic,snapshot.tactics[1]])
    assert.deepEqual(g.players,snapshot.players)
  }
  g.ref.phase='final'
  assert.throws(()=>m.coach(0,{kind:'plan',tactic:'attack'}),/over/)
})

test('timeout costs one, freezes the court and lets only its owner resume early',()=>{
  const m=inbound(),g=m.game,r=g.ref
  advance(m,5)
  const {tick}=g,{clock}=r
  assert.equal(timeoutAllowed(g,0),true)
  assert.equal(timeoutAllowed(g,1),false)
  assert.throws(()=>m.coach(1,{kind:'timeout'}),/inbound/)
  assert.throws(()=>m.coach(0,{kind:'sub',out:0,into:4}),/window/)
  assert.ok(m.receive(1,{type:'input',seq:1,input:{...neutral(),shoot:true}}))
  m.step()
  assert.ok(m.receive(1,{type:'input',seq:2,input:{...neutral(),pass:true}}))
  g.players[0].energy=72
  m.coach(0,{kind:'timeout'})
  assert.deepEqual(r.timeouts,[0,1])
  assert.equal(r.timeout,0)
  assert.equal(g.onlineTimeout,30)
  assert.equal(subsAllowed(g),true)
  assert.throws(()=>m.coach(0,{kind:'timeout'}),/already/)
  assert.throws(()=>m.coach(1,{kind:'resume'}),/calling/)
  assert.ok(!m.receive(1,{type:'input',seq:3,input:{...neutral(),toss:true}}))
  advance(m,3*HZ+1)
  assert.equal(g.onlineTimeout,27)
  assert.equal(g.tick,tick+1)
  assert.equal(r.clock,clock)
  m.coach(0,{kind:'resume'})
  assert.equal(g.players[0].energy,77)
  assert.throws(()=>m.coach(0,{kind:'resume'}))
  assert.throws(()=>m.coach(0,{kind:'timeout'}),/left/)
  assert.equal(r.timeout,null)
  assert.equal(g.onlineTimeout,undefined)
  assert.ok(!m.receive(1,{type:'input',seq:3,input:{...neutral(),pass:true}}))
  advance(m,4)
  assert.equal(g.tick,tick+5)
  assert.deepEqual(g.inputs[1],neutral())
  assert.equal(g.agents[1].charge,-1)
  assert.equal(g.agents[1].fire,-1)
  assert.equal(g.ball.holder,1)
})

test('both teams can sub during timeout, with Ben confirmation and identical frozen-tick deltas',()=>{
  const m=inbound(),g=m.game,r=g.ref
  advance(m,7)
  let client=readFrame(undefined,wire(m.packet()))
  function sync(){
    client=readFrame(client,wire(m.packet()))
    assert.deepEqual(client,wire(g))
  }
  m.coach(0,{kind:'timeout'})
  sync()
  for(const action of [{out:-1,into:4},{out:0,into:1},{out:0,into:5},{out:2,into:5},{out:'1',into:4},
    {out:0,into:4.1},{out:4,into:0},{out:1,into:4},{out:1,into:4,confirmBen:'true'}]){
    assert.throws(()=>m.coach(0,{kind:'sub',...action} as CoachAction))
  }
  assert.deepEqual(g.ref.active,[0,1,2,3])
  m.disconnect(1)
  m.coach(0,{kind:'sub',out:1,into:4,confirmBen:true})
  assert.equal(r.holder,4)
  assert.equal(g.ball.holder,4)
  assert.equal(r.benRequired,false)
  assert.equal(g.seats![1].connected,false)
  assert.equal(g.seats![1].player,4)
  m.coach(1,{kind:'sub',out:2,into:5})
  m.coach(1,{kind:'plan',tactic:'pressure'})
  assert.deepEqual(g.ref.active,[0,4,5,3])
  assert.equal(g.players[5].active,true)
  assert.equal(g.players[2].active,false)
  sync()
  m.reconnect(1)
  assert.equal(g.seats![1].player,4)
  sync()
  m.coach(0,{kind:'resume'})
  sync()
  m.step()
  sync()
})

test('a disconnected caller cannot stall the room, even during a stoppage',()=>{
  const m=inbound(),g=m.game
  endPlay(g.ref,1,'OUT')
  m.coach(1,{kind:'timeout'})
  m.disconnect(2)
  m.disconnect(3)
  advance(m,timeoutSeconds*HZ-1)
  assert.equal(g.onlineTimeout,1)
  assert.equal(g.ref.timeout,1)
  m.step()
  assert.equal(g.onlineTimeout,undefined)
  assert.equal(g.ref.timeout,null)
  assert.deepEqual(g.ref.timeouts,[1,0])
  m.step()
  assert.equal(g.tick,1)
})

test('a fresh pass clears old ball locks even with the same highest reserve ID',()=>{
  const m=inbound(),g=m.game
  g.ball.locks=[11,0,0,0,30]
  const first=readFrame(undefined,wire(m.packet()))
  g.ball.locks=[]
  g.ball.locks[4]=46
  const second=readFrame(first,wire(m.packet()))
  assert.deepEqual(second.ball.locks,[null,null,null,null,46])
  assert.deepEqual(first.ball.locks,[11,0,0,0,30])
})

test('a timed quarter break restores Ben before swaps and protects both captains from early skips',()=>{
  const m=inbound(),g=m.game,r=g.ref
  m.coach(0,{kind:'timeout'})
  m.coach(0,{kind:'sub',out:1,into:4,confirmBen:true})
  m.coach(0,{kind:'resume'})
  horn(m)
  assert.equal(g.onlineBreak,15)
  assert.equal(r.active[1],1)
  assert.equal(g.seats![1].player,1)
  assert.equal(subsAllowed(g),true)
  assert.throws(()=>m.coach(0,{kind:'sub',out:1,into:4}),/Ben/)
  m.coach(0,{kind:'sub',out:1,into:4,confirmBen:true})
  m.coach(1,{kind:'sub',out:3,into:5})
  assert.throws(()=>m.coach(1,{kind:'resume'}))
  assert.throws(()=>m.coach(1,{kind:'timeout'}))
  assert.equal(m.receive(3,{type:'input',seq:1,input:{...neutral(),pass:true}}),false)
  advance(m,breakSeconds*HZ-1)
  assert.equal(g.onlineBreak,1)
  assert.equal(r.period,1)
  m.step()
  assert.equal(r.period,2)
  assert.equal(g.onlineBreak,undefined)
  assert.deepEqual(g.seats!.map(s=>s.player),[0,4,2,5])
  assert.equal(g.ball.holder,4)
  assert.equal(r.phase,'inbound')
  assert.equal(r.clock,g.setup.config.quarter*HZ)
})

test('free throw substitutions protect the assigned shooter and close once their attempt begins',()=>{
  const m=inbound(),g=m.game,r=g.ref
  r.personal[0]=2
  callPenalty(r,{kind:'foul',player:2,victim:0})
  assert.equal(timeoutAllowed(g,0),false)
  assert.equal(subsAllowed(g),false)
  m.receive(0,{type:'input',seq:1,input:{...neutral(),pass:true}})
  m.step()
  assert.equal(r.freeThrow?.player,0)
  assert.equal(subsAllowed(g),true)
  assert.throws(()=>m.coach(0,{kind:'sub',out:0,into:4}),/Shooter/)
  m.coach(1,{kind:'sub',out:2,into:5})
  advance(m,8*HZ)
  assert.equal(r.phase,'freeThrow')
  assert.equal(r.shooter,0)
  assert.throws(()=>m.coach(0,{kind:'sub',out:0,into:4}),/Shooter/)
  assert.equal(g.seats![2].player,5)
  m.receive(0,{type:'input',seq:2,input:{...neutral(),shoot:true}})
  m.step()
  assert.equal(subsAllowed(g),false)
  assert.throws(()=>m.coach(1,{kind:'sub',out:5,into:2}),/window/)
})
