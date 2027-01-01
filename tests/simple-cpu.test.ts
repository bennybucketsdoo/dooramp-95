import assert from 'node:assert/strict'
import {test} from 'node:test'
import {cpuInput} from '../src/game/cpu.ts'
import {ballAt,defaultConfig} from '../src/fixture.ts'
import {createGame,lineUp,place,stopped} from '../src/game/flow.ts'
import {stepGame} from '../src/game/step.ts'
import {kickPeak} from '../src/game/meter.ts'
import {bodyPoint} from '../src/physics/index.ts'
import {beginInbound} from '../src/rules/index.ts'
import {COURT,HZ} from '../src/preset.ts'
import type {Input} from '../src/shared.ts'

function possession(seed:number,depth=3){
  const g=createGame({simpleControls:true,humans:0,seed,home:1,away:0})
  beginInbound(g.ref,0,0)
  lineUp(g)
  g.ref.phase='play'
  g.ref.inbound=g.ref.firstJump=false
  g.ref.status='live'
  for(const [id,x,y] of [[0,0,depth],[1,4,0],[2,-4,3],[3,3,4]]){
    const p=g.players[id]
    place(p,x,y)
    p.grounded=false
    p.p.z=1.5
    p.v.z=3
  }
  g.tick=34
  g.ball.p=bodyPoint(g.players[0],'hands')
  return g
}

const noLegacyInputs=(i:Input)=>{
  assert.ok(!i.pump)
  if(i.mod)assert.ok(!i.redirect && !i.shoot && !i.pass && !i.toss)
  if(i.pass)assert.ok(!i.redirect && !i.shoot && !i.toss)
}

test('CPU reserves self-headers for the front, sets kicks and Spens before the pop and passes without a redirect',()=>{
  const choices=new Set<string>()
  for(const status of ['live','half'] as const)for(const depth of [3,-3])for(let seed=1;seed<=48;seed++){
    const g=possession(seed*1995,depth),p=g.players[0]
    g.ref.status=status
    cpuInput(g,p)
    g.tick+=46
    const input=cpuInput(g,p)
    noLegacyInputs(input)
    assert.equal(input.toss,false)
    const action=g.agents[0].mind!.action
    choices.add(action)
    if(status==='live'){
      assert.ok(input.pass || input.shoot || input.mod)
      assert.ok(!input.redirect)
      assert.equal(input.mod,action==='two')
      if(depth<0)assert.ok(!input.mod)
    }else{
      assert.ok(!input.pass)
      assert.equal(input.shoot,action==='kick')
      assert.equal(input.mod,action==='clamp')
      assert.equal(input.redirect,action==='pop')
    }
  }
  assert.deepEqual([...choices].sort(),['clamp','kick','one','pass','pop','two'])
})

test('CPU waits for the mat setup before releasing at the top',()=>{
  const g=possession(25),p=g.players[0],a=g.agents[0]
  g.ref.status='half'
  cpuInput(g,p)
  a.charge=g.tick
  a.finish='spens'
  a.setupReady=false
  p.v.z=-4
  assert.equal(cpuInput(g,p).mod,true)
  a.setupReady=true
  p.v.z=6
  assert.equal(cpuInput(g,p).mod,true)
  p.v.z=-2
  const release=cpuInput(g,p)
  assert.ok(!release.mod && !release.shoot && !release.redirect && !release.toss)
})

test('a CPU pop uses one tap for the plant, knee contact and catch, then bounces again',()=>{
  for(const start of ['inbound','pass','loose'] as const){
    const id=start==='pass'?1:0
    const g=createGame({humans:0,simpleControls:true,home:1,away:2,seed:1995,
      tactics:[start==='pass'?'passing':'alley','balanced']})
    beginInbound(g.ref,0,0)
    lineUp(g)
    g.freeze=[2,3]
    const p=g.players[id]
    if(start==='loose'){
      g.ref.phase='play'
      g.ref.inbound=g.ref.firstJump=false
      g.ref.mat=true
      g.ref.holder=null
      place(p,0,-1)
      g.ball=ballAt(0,-.3,COURT.ball)
    }
    const taps:number[]=[],sequence:string[]=[]
    // The inbound pass may follow a walk around to the front.
    for(let n=0;n<6*HZ && !stopped(g);n++){
      const grounded=p.grounded
      stepGame(g)
      for(const who of [0,1])if(g.agents[who].current.redirect){
        taps.push(who)
        assert.equal(grounded,start!=='pass',start)
      }
      for(const c of g.contacts)if(c.player===id){
        if(c.action==='pop'){
          assert.equal(c.part,'knee')
          assert.ok(p.grounded)
          sequence.push('pop')
        }
        if(c.action==='catch' && g.ref.status==='live')sequence.push('catch')
        if(c.kind==='launch' && sequence.includes('catch'))sequence.push('launch')
      }
      if(sequence.includes('launch'))break
    }
    assert.equal(g.ref.penalty,null,start)
    assert.deepEqual(taps,[id],start)
    assert.deepEqual(sequence,['pop','catch','launch'],start)
  }
})

test('a CPU three uses the ground meter even when its bounce peaks earlier',()=>{
  const g=possession(25),p=g.players[0],a=g.agents[0]
  g.ref.status='half'
  cpuInput(g,p)
  a.charge=g.tick
  a.finish='kick'
  a.current.shoot=true
  a.mind!.timing=0
  p.v.z=-4
  g.tick=a.charge+kickPeak
  assert.equal(cpuInput(g,p).shoot,true)
  p.v.z=7
  g.tick++
  assert.equal(cpuInput(g,p).shoot,false)
})

test('open CPU ground kicks, self-headers and leg shots earn their actual point values',()=>{
  // Hold defenders out so each seeded drive exercises its planned finish.
  for(const [seed,home,away,action,part,points] of [
    [10004,1,2,'kick','foot',3],
    [23944,12,13,'header','head',2],
    [67831,2,3,'spens','legs',2],
  ] as const){
    const g=createGame({humans:0,simpleControls:true,seed,home,away,
      tactics:[action==='header'?'attack':'balanced','balanced']})
    beginInbound(g.ref,0,0)
    lineUp(g)
    g.freeze=[2,3]
    let finishes=0
    for(let t=0;t<8*HZ && !stopped(g);t++){
      stepGame(g)
      for(const c of g.contacts)if(c.action===action){
        finishes++
        assert.equal(c.part,part)
        if(action==='kick')assert.equal(c.groundKick,true)
        assert.ok(c.player!=null)
        const meter=g.agents[c.player].lastMeter
        assert.ok(meter && Math.abs(meter.vz)<=meter.window)
        assert.equal(meter.points,points)
      }
    }
    assert.equal(finishes,1,action)
    assert.deepEqual(g.ref.score,[points,0],action)
  }
})

test('the CPU takes a normal pass in the hands and anticipates the return for a rack',()=>{
  const g=possession(3),target=g.players[0]
  g.ball.holder=g.ref.holder=null
  g.pass={from:1,to:0,tick:g.tick,arrive:g.tick+60,redirect:false,aim:{x:0,y:0}}
  g.tick+=45
  const receive=cpuInput(g,target)
  assert.ok(!receive.redirect && !receive.shoot && !receive.toss)
  g.tactics[0]='alley'
  g.alley={lead:0,wing:1,side:1,tick:0,returning:true}
  const rack=cpuInput(g,target)
  assert.ok(rack.shoot && !rack.redirect && !rack.toss && !rack.pass)
})

test('CPU can steal an exposed ball, waits between swipes and blocks a shooter instead',()=>{
  const g=possession(1,-3),defender=g.players[2],a=g.agents[2]
  place(defender,0,-.9)
  defender.grounded=false
  defender.p.z=1.5
  defender.v.z=3
  cpuInput(g,defender)
  a.mind!.press=0
  assert.equal(cpuInput(g,defender).toss,true)
  a.stealAt=g.tick
  g.tick+=HZ/2
  assert.equal(cpuInput(g,defender).toss,false)
  g.agents[0].charge=g.tick-HZ/2
  const defend=cpuInput(g,defender)
  assert.ok(defend.shoot && !defend.toss)
  g.agents[0].charge=-1
  g.tick+=HZ/2
  stepGame(g)
  assert.equal(g.ball.holder,defender.id)
  assert.equal(g.ref.stats[defender.id].steals,1)
})

test('CPU possessions use only the new commands and never hit an incoming pass directly',()=>{
  for(const plan of ['alley','passing','attack','pressure','balanced'] as const){
    const g=createGame({humans:0,simpleControls:true,seed:1995,tactics:[plan,'balanced']})
    beginInbound(g.ref,0,0)
    lineUp(g)
    for(let t=0;t<8*HZ && !stopped(g);t++){
      const incoming=g.pass?.to
      stepGame(g)
      for(const p of g.players)if(p.active)noLegacyInputs(g.agents[p.id].current)
      for(const c of g.contacts){
        assert.ok(c.action!=='rear' && c.action!=='tip' && c.action!=='explosion')
        if(c.player===incoming)assert.ok(c.action!=='header' && c.action!=='kick')
      }
      if(g.pass)assert.ok(!g.pass.tip && !g.pass.redirect && !g.pass.low)
    }
  }
})

test('CPU opening shots decide possession without adding points at all three difficulties',()=>{
  for(const difficulty of ['rookie','pro','allstar'] as const){
    const g=createGame({humans:0,simpleControls:true,config:{...defaultConfig,difficulty}})
    const attempts=[]
    for(let t=0;t<6*HZ && !stopped(g);t++){
      stepGame(g)
      for(const c of g.contacts)if(c.kind==='release')attempts.push(c.action)
    }
    assert.deepEqual(attempts,['shot'])
    assert.deepEqual(g.ref.score,[0,0])
    assert.equal(g.ref.phase,'stoppage')
    assert.ok(g.ref.review?.text==='WON POSSESSION' || g.ref.review?.text==='OTHER SIDE INBOUNDS')
  }
})

test('an open alley return reaches the rising cutter and scores one as a rack from the hands',()=>{
  const g=createGame({humans:0,simpleControls:true,home:1,away:2,seed:1995,tactics:['alley','balanced']})
  beginInbound(g.ref,0,0)
  lineUp(g)
  g.freeze=[2,3]
  const play=[]
  for(let t=0;t<6*HZ && !stopped(g);t++){
    stepGame(g)
    for(const c of g.contacts){
      if(c.action==='pass'||c.action==='pop')play.push(c.player+' '+c.action)
      if(play.length>=3 && c.action==='catch' && c.player===0){
        assert.ok(g.players[0].v.z>0)
        play.push('0 catch')
      }
      if(c.action==='shot'){
        assert.equal(c.rack,'alley')
        assert.equal(c.part,'hands')
        play.push(c.player+' shot')
      }
    }
  }
  assert.deepEqual(play,['0 pop','0 pass','1 pass','0 catch','0 shot'])
  assert.deepEqual(g.ref.score,[1,0])
  assert.equal(g.ref.stats[1].assists,1)
})
