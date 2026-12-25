import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultConfig } from '../src/fixture.ts'
import { setGamePlan } from '../src/game/coach.ts'
import { command, createGame } from '../src/game/flow.ts'
import { stepGame } from '../src/game/step.ts'
import { HZ } from '../src/preset.ts'
import { endPlay, finishAttempt } from '../src/rules/index.ts'

test('CPU opening plans use both lineups and leave requested orders and match seed intact',()=>{
  const g=createGame({humans:0,home:14,away:16,seed:47,tactics:['balanced','balanced']})
  assert.deepEqual(g.tactics,['alley','pressure'])
  assert.deepEqual(g.setup.tactics,['balanced','balanced'])
  assert.equal(g.rng,47)
  assert.deepEqual(createGame({humans:0,home:2,away:1}).tactics,['passing','attack'])
  assert.deepEqual(createGame({humans:2,home:14,away:16}).tactics,['balanced','balanced'])
  assert.deepEqual(createGame({humans:0,fixedPlans:true,home:14,away:16}).tactics,['balanced','balanced'])
})

test('the CPU waits through a whistle, then changes a turnover-prone plan at a restart',()=>{
  const g=createGame({away:2}),r=g.ref
  assert.equal(g.tactics[1],'passing')
  finishAttempt(r)
  r.stats[2].turnovers=1
  r.stats[3].turnovers=1
  g.tick=45*HZ
  assert.ok(command(g,{kind:'next'}))
  assert.equal(g.tactics[1],'passing')
  r.clock-=45*HZ
  g.tick+=45*HZ
  endPlay(r,0,'OUT')
  assert.ok(command(g,{kind:'next'}))
  assert.equal(g.tactics[1],'attack')
  assert.equal(g.coaches[1].changed,g.tick)
  stepGame(g)
  for(const id of r.active.slice(2))assert.equal(g.agents[id].mind?.order,'attack')
})

test('closing plan protects a lead or pursues a tying shot, with manual overrides respected',()=>{
  const g=createGame({humans:1,home:14,away:16,road:true,tactics:['alley','balanced']}),r=g.ref
  finishAttempt(r)
  r.period=4
  r.clock=12*HZ
  g.tick=100*HZ
  r.score=[8,7]
  assert.ok(command(g,{kind:'next'}))
  assert.deepEqual(g.tactics,['alley','attack'])
  r.score=[10,7]
  stepGame(g)
  assert.equal(g.tactics[1],'attack')
  endPlay(r,1,'OUT')
  assert.ok(command(g,{kind:'next'}))
  assert.equal(g.tactics[1],'passing')
  setGamePlan(g,1,'alley')
  r.score=[10,11]
  endPlay(r,0,'OUT')
  assert.ok(command(g,{kind:'next'}))
  assert.deepEqual(g.tactics,['alley','alley'])
  setGamePlan(g,1,'balanced')
  assert.deepEqual(g.tactics,['alley','pressure'])
  assert.deepEqual(g.setup.tactics,['alley','balanced'])
})

test('Classic game point and local versus respect who owns each team',()=>{
  for(const humans of [0,1,2] as const){
    const g=createGame({humans,home:14,away:16,config:{...defaultConfig,mode:'classic'}})
    finishAttempt(g.ref)
    g.ref.score=[6,5]
    assert.ok(command(g,{kind:'next'}))
    assert.deepEqual(g.tactics,[humans===0?'pressure':'balanced',humans===2?'balanced':'attack'])
  }
})
