import assert from 'node:assert/strict'
import { test } from 'node:test'
import { command, createGame, lineUp } from '../src/game/flow.ts'
import { fixedTeam, human, seatOf, select, setSeatConnected, snapshot, teamHuman } from '../src/game/model.ts'
import { stepGame } from '../src/game/step.ts'
import { beginInbound, endPlay, finishAttempt } from '../src/rules/index.ts'
import { neutral, type MatchInputs } from '../src/shared.ts'

test('versus uses one switchable seat per team, co-op a fixed home pair and duos four fixed positions',()=>{
  for(const multiplayer of ['versus','coop','duos'] as const){
    const g=createGame({multiplayer})
    const expected=multiplayer==='versus'?[0,2]:multiplayer==='coop'?[0,1]:[0,1,2,3]
    assert.equal(g.setup.humans,multiplayer==='coop'?1:2)
    assert.equal(g.inputs.length,expected.length)
    assert.deepEqual(g.seats?.map(s=>s.player),expected)
    for(const p of g.players){
      assert.equal(seatOf(g,p),expected.indexOf(p.id))
      assert.equal(human(g,p),expected.includes(p.id))
    }
    assert.equal(fixedTeam(g,0),multiplayer!=='versus')
    assert.equal(fixedTeam(g,1),multiplayer==='duos')
    select(g,g.players[1])
    select(g,g.players[3])
    assert.deepEqual(g.controlled,multiplayer==='versus'?[1,3]:[0,multiplayer==='duos'?2:null])
  }
  const offline=createGame({humans:1})
  assert.equal(offline.seats,undefined)
  assert.equal(seatOf(offline,offline.players[0]),0)
  assert.equal(seatOf(offline,offline.players[2]),-1)
})

test('four distinct inputs survive a restart, with no switch or missing-input fallback to a teammate',()=>{
  const g=createGame({multiplayer:'duos'})
  beginInbound(g.ref,1,3)
  lineUp(g)
  const inputs:MatchInputs=[
    {...neutral(),x:1,switch:true},{...neutral(),x:-1,switch:true},
    {...neutral(),y:1,switch:true},{...neutral(),y:-1,switch:true},
  ]
  stepGame(g,inputs)
  assert.deepEqual(g.agents.slice(0,4).map(a=>a.current),inputs)
  assert.deepEqual(g.seats?.map(s=>s.player),[0,1,2,3])
  assert.equal(g.ball.holder,3)
  lineUp(g)
  assert.deepEqual(g.agents.slice(0,4).map(a=>a.previous),inputs)
  inputs[1].x=0
  assert.equal(g.inputs[1].x,-1)
  stepGame(g,[inputs[0],inputs[1],undefined,{...neutral(),x:-1}])
  assert.deepEqual(g.agents[2].current,neutral())
  assert.equal(g.agents[3].current.x,-1)
})

test('a disconnected player keeps their position through a timeout substitution and a restart',()=>{
  const g=createGame({multiplayer:'duos'})
  beginInbound(g.ref,1,3)
  lineUp(g)
  const saved=snapshot(g)
  setSeatConnected(g,3,false)
  assert.ok(!human(g,g.players[3]) && human(g,g.players[2]) && teamHuman(g,1))
  assert.ok(command(g,{kind:'timeout',team:1}))
  assert.ok(command(g,{kind:'sub',out:3,into:5}))
  assert.ok(command(g,{kind:'resume'}))
  lineUp(g)
  assert.equal(g.ball.holder,5)
  assert.deepEqual(g.seats?.[3],{player:5,team:1,connected:false})
  assert.deepEqual(saved.seats?.[3],{player:3,team:1,connected:true})
  stepGame(g,[neutral(),neutral(),neutral(),{...neutral(),shoot:true}])
  assert.deepEqual(g.inputs[3],neutral())
  assert.ok(g.agents[5].mind)
  setSeatConnected(g,3,true)
  assert.equal(seatOf(g,g.players[5]),3)
  assert.equal(g.agents[5].mind,undefined)
  stepGame(g,[neutral(),neutral(),neutral(),{...neutral(),x:1}])
  assert.equal(g.agents[5].current.x,1)
  assert.deepEqual(g.agents[2].current,neutral())
})

test('handoff clears a delayed shot, jump and buttons only for the seat changing drivers',()=>{
  const g=createGame({multiplayer:'coop'})
  stepGame(g,[{...neutral(),shoot:true},{...neutral(),x:-1}])
  const [a,b]=g.agents
  Object.assign(a,{charge:1,fire:1,tossUntil:9,passUntil:9,blockUntil:9,redirectUntil:9,headerUntil:9,meterVz:4})
  g.players[0].jumpCharge=12
  setSeatConnected(g,0,false)
  assert.deepEqual(g.controlled,[1,null])
  assert.deepEqual([a.charge,a.fire,a.tossUntil,a.passUntil,a.blockUntil,a.redirectUntil],Array(6).fill(-1))
  assert.deepEqual([a.previous,a.current,g.inputs[0]],[neutral(),neutral(),neutral()])
  assert.deepEqual([a.headerUntil,a.meterVz,g.players[0].jumpCharge],[undefined,undefined,undefined])
  assert.equal(b.current.x,-1)
  setSeatConnected(g,0,true)
  stepGame(g)
  assert.equal(g.ball.holder,0)
  assert.equal(a.fire,-1)
  stepGame(g,[{...neutral(),shoot:true},neutral()])
  setSeatConnected(g,0,true)
  assert.equal(a.charge,g.tick)
})

test('P2 cannot advance an away free throw, disconnected P4 is ignored and P3 can advance for their team',()=>{
  const g=createGame({multiplayer:'duos'})
  g.ref.phase='stoppage'
  g.ref.freeThrow={team:1,player:3}
  const pass={...neutral(),pass:true}
  setSeatConnected(g,3,false)
  stepGame(g,[neutral(),pass,neutral(),pass])
  assert.equal(g.ref.phase,'stoppage')
  stepGame(g,[neutral(),pass,pass,pass])
  assert.equal(g.ref.phase,'freeThrow')
  assert.equal(g.ball.holder,3)
  assert.equal(g.agents[2].previous.pass,true)
  assert.equal(g.agents[3].previous.pass,false)
})

test('a CPU bench rotation needs a fully absent team and the rejoining player gets the reserve',()=>{
  for(const both of [false,true]){
    const g=createGame({multiplayer:'duos'})
    setSeatConnected(g,3,false)
    if(both)setSeatConnected(g,2,false)
    g.players[3].energy=0
    finishAttempt(g.ref)
    assert.ok(command(g,{kind:'next'}))
    const replacement=g.ref.active[3]
    assert.equal(replacement!==3,both)
    assert.equal(teamHuman(g,1),!both)
    setSeatConnected(g,3,true)
    assert.equal(seatOf(g,g.players[replacement]),3)
  }
})

test('the mandatory quarter return keeps Ben in the controlling seat, even while disconnected',()=>{
  const g=createGame({multiplayer:'duos',benny:true,benBenchSlot:1,lineups:[[0,2],[0,1]]})
  setSeatConnected(g,1,false)
  g.ref.phase='period'
  assert.ok(command(g,{kind:'next'}))
  assert.equal(g.ball.holder,g.ref.config.ben)
  setSeatConnected(g,1,true)
  assert.equal(seatOf(g,g.players[g.ball.holder!]),1)
})

test('versus keeps the disconnected position through a CPU substitution',()=>{
  const g=createGame({multiplayer:'versus',simpleControls:true})
  beginInbound(g.ref,1,3)
  lineUp(g)
  assert.equal(seatOf(g,g.players[3]),1)
  setSeatConnected(g,1,false)
  g.players[3].energy=0
  endPlay(g.ref,1,'OUT')
  assert.ok(command(g,{kind:'next'}))
  const replacement=g.ref.active[3]
  assert.notEqual(replacement,3)
  assert.equal(g.seats![1].player,replacement)
  setSeatConnected(g,1,true)
  assert.equal(seatOf(g,g.players[g.ball.holder!]),1)
  assert.equal(g.controlled[1],g.ball.holder)
})
