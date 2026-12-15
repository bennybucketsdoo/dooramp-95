import assert from 'node:assert/strict'
import { test } from 'node:test'
import { command, stopped } from '../src/game/flow.ts'
import { stepGame } from '../src/game/step.ts'
import { createLesson } from '../src/practice/index.ts'
import { reconcile } from '../src/rules/index.ts'
import { neutral } from '../src/shared.ts'

test('A midair substitution preserves an active bobble, both before and after release', () => {
  for (const kind of ['injury','referee'] as const) for (const loose of [true,false]) {
    const g = createLesson(1), r = g.ref
    const play = () => stepGame(g,[{...neutral(),toss:true},neutral()])
    const start = g.tick, line = r.lines[0]
    if (loose) for (let i=0;i<60 && g.ball.holder===0;i++) play()
    assert.equal(g.players[0].grounded,false)
    assert.equal(g.ball.holder,loose ? null : 0)
    assert.notEqual(line,null)
    const tick = g.tick, clock = r.clock
    assert.ok(command(g,{kind}))
    assert.ok(command(g,{kind:'sub',out:0,into:4}))
    play()
    assert.equal(g.tick,tick)
    assert.equal(r.clock,clock)
    assert.equal(g.controlled[0],4)
    assert.equal(g.ball.holder,loose ? null : 4)
    assert.equal(g.ball.holder,r.holder)
    assert.equal(r.lines[4],line)
    assert.equal(r.lines[0],null)
    if (loose) assert.equal(r.lastRelease?.player,4)
    const reserve = g.players[4], original = g.players[0]
    assert.equal(reserve.grounded,false)
    assert.deepEqual(reserve.p,original.p)
    assert.deepEqual(reserve.v,original.v)
    assert.deepEqual(reserve.launch,original.launch)
    assert.ok(command(g,{kind:'resume'}))
    for (let i=0;i<150 && !stopped(g);i++) {
      play()
      if (reserve.landTick>start && g.agents[4].got>reserve.landTick) break
    }
    assert.ok(reserve.landTick>start && g.agents[4].got>reserve.landTick)
    assert.equal(r.holder,4)
    assert.equal(g.ball.holder,4)
    assert.equal(r.penalty,null)
    assert.equal(r.lines[4],line)
  }
})

test('An airborne header protects the shooter and keeps assist credit on a substituted passer', () => {
  const g = createLesson(3), r = g.ref
  for (let i=0;i<120 && !r.shot;i++)
    stepGame(g,[{...neutral(),pass:i===0,redirect:true},neutral()])
  assert.equal(r.shot?.player,1)
  assert.equal(g.players[1].grounded,false)
  assert.ok(command(g,{kind:'injury'}))
  assert.equal(command(g,{kind:'sub',out:1,into:4}),false)
  assert.ok(command(g,{kind:'sub',out:0,into:4}))
  assert.ok(command(g,{kind:'resume'}))
  for (let i=0;i<120 && !stopped(g);i++) stepGame(g)
  assert.equal(r.stats[1].points,3)
  assert.equal(r.stats[0].assists,1)
  assert.equal(r.stats[4].assists,0)
  assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
})
