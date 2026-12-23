import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultConfig, stillFeet } from '../src/fixture.ts'
import { command } from '../src/game/flow.ts'
import { createLesson } from '../src/practice/index.ts'
import { COURT, HZ } from '../src/preset.ts'
import {
  beginFreeThrow, beginInbound, callPenalty, createRef,
  nextPeriod, officiate, reconcile, resolvePenalty, tickRef,
} from '../src/rules/index.ts'
import type { Fact, RefState } from '../src/rules/index.ts'
import { vec } from '../src/shared.ts'

function fact(r: RefState, kind: Fact['kind'], extra: Partial<Fact> = {}): Fact {
  return {kind,tick:r.tick+1,p:vec(0,0,3),before:vec(0,0,-2),after:vec(0,0,4),...extra}
}
function live() {
  const r = createRef(defaultConfig)
  beginInbound(r,0)
  officiate(r,fact(r,'launch',{player:0,feet:stillFeet(0,-4)}))
  officiate(r,fact(r,'release',{player:0,part:'hands',action:'mat'}))
  officiate(r,fact(r,'bounce',{surface:'mat'}))
  officiate(r,fact(r,'touch',{player:0,part:'knee',action:'pop'}))
  tickRef(r,r.tick)
  assert.equal(r.status,'live')
  return r
}
function verify(r: RefState) {
  assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
}
function screen(r: RefState) {
  return fact(r,'collision',{sub:.3125,player:0,other:2,part:'torso',action:'screen',moved:true})
}

test('A pending whistle can be reviewed without accepting or waiving it', () => {
  const r = live()
  r.personal[2] = 2
  const c = screen(r)
  officiate(r,c)
  const clock = r.clock
  assert.equal(r.penalty?.kind,'screen')
  assert.equal(r.review?.fact?.sub,.3125)
  c.forced = true
  assert.equal(r.personal[2],2)
  assert.equal(r.stats[0].fouls,0)
  assert.equal(r.freeThrow,null)
  tickRef(r,r.tick+HZ*2)
  assert.ok(resolvePenalty(r,true))
  assert.equal(r.review?.tick,c.tick)
  assert.equal(r.review?.callTick,c.tick)
  assert.equal(r.review?.penalty?.player,0)
  assert.equal(r.review?.fact?.forced,undefined)
  assert.equal(r.clock,clock)
  assert.equal(r.personal[2],3)
  assert.deepEqual(r.freeThrow,{team:1,player:2})
  assert.ok(beginFreeThrow(r,2))
  assert.equal(r.review,null)
  verify(r)
})

test('Play-on cancels the pending call and closes that review without free throw credit', () => {
  const r = live()
  officiate(r,screen(r))
  assert.ok(resolvePenalty(r,false))
  assert.equal(r.phase,'play')
  assert.equal(r.review,null)
  assert.equal(r.stats[0].fouls,0)
  assert.equal(r.personal[2],0)
  assert.equal(resolvePenalty(r,true),false)
  verify(r)
})

test('a forced screen is legal at the initial contact', () => {
  const r=live()
  officiate(r,{...screen(r),forced:true})
  assert.equal(r.phase,'play')
  assert.equal(r.penalty,null)
  assert.equal(r.review,null)
  assert.equal(r.stats[0].fouls,0)
  verify(r)
})

test('An accepted whistle at zero remains reviewable until the new quarter or OT actually starts', () => {
  for (const period of [1,4]) {
    const r = live()
    r.period = period
    r.clock = 1
    const c = screen(r)
    officiate(r,c)
    assert.equal(r.clock,0)
    tickRef(r,r.tick+90)
    assert.equal(r.phase,'stoppage')
    // A direct inbound request must not overwrite the horn with an inbound at 0:00.
    beginInbound(r)
    assert.equal(r.phase,'period')
    assert.equal(r.review?.tick,c.tick)
    beginInbound(r)
    assert.equal(r.phase,'period')
    nextPeriod(r)
    assert.equal(r.period,period+1)
    assert.equal(r.phase,period===1 ? 'inbound' : 'opening')
    assert.ok(r.clock>0)
    assert.equal(r.review,null)
    verify(r)
  }
})

test('A buzzer forwarding call is final and retains the measured launch', () => {
  const r = live()
  r.period = 4
  officiate(r,fact(r,'catch',{player:0,feet:stillFeet(0,1),rising:true}))
  const c = fact(r,'launch',{player:0,feet:stillFeet(0,1.015)})
  officiate(r,c)
  officiate(r,fact(r,'release',{player:0,part:'hands',action:'shot',after:vec(0,17,2)}))
  const original = r.shot!
  tickRef(r,r.tick)
  r.clock = 1
  const crossing = fact(r,'goal',{p:vec(0,COURT.goalY+COURT.ball,2),before:vec(0,17,1),after:vec(0,17,1)})
  officiate(r,crossing)
  tickRef(r,r.tick)
  assert.equal(r.phase,'period')
  assert.equal(r.review?.tick,c.tick)
  assert.equal(r.review?.callTick,crossing.tick)
  assert.equal(r.review?.fact?.kind,'goal')
  for (const feet of [original.launch!,r.launch[0]!,c.feet!]) for (const f of feet) f.y = -4
  assert.equal(r.review?.disallowed?.launch?.[0].y,1.015)
  assert.equal(r.clock,0)
  assert.equal(r.winner,null)
  assert.equal(r.phase,'period')
  assert.deepEqual(r.score,[0,0])
  assert.equal(r.stats[0].turnovers,1)
  assert.equal(r.stats[0].attempts[0],1)
  assert.equal(r.stats[0].made[0],0)
  verify(r)
})

test('Review accepts a real takeoff at tick zero and falls back to release when only feet were supplied', () => {
  for (const launchRecorded of [true,false]) for (const outside of [true,false]) {
    const r = createRef(defaultConfig)
    beginInbound(r,0)
    const feet = stillFeet(0,outside ? -8 : 1)
    if (launchRecorded) officiate(r,fact(r,'launch',{player:1,tick:0,feet}))
    officiate(r,fact(r,'launch',{player:0,feet:stillFeet(0,-4)}))
    officiate(r,fact(r,'release',{player:0,part:'hands',action:'mat'}))
    officiate(r,fact(r,'bounce',{surface:'mat'}))
    officiate(r,fact(r,'touch',{player:0,part:'knee',action:'pop'}))
    const shot = fact(r,'touch',{player:1,action:'header',part:'head',launch:feet,after:vec(0,17,1)})
    officiate(r,shot)
    const crossing = fact(r,'goal',{before:vec(0,17,1),after:vec(0,17,1)})
    officiate(r,crossing)
    const review = r.review!
    assert.equal(review.tick,launchRecorded ? 0 : shot.tick)
    assert.equal(review.callTick,crossing.tick)
    assert.equal(review.shot==null,outside)
    assert.equal(review.disallowed!=null,outside)
    assert.deepEqual((review.shot ?? review.disallowed)?.launch,feet)
    assert.equal(r.score[0],outside ? 0 : 3)
    verify(r)
  }
})

test('A waved-off goal retains its measured launch and costs one turnover', () => {
  const r = live()
  officiate(r,fact(r,'catch',{player:0,feet:stillFeet(0,1),rising:true}))
  const takeoff = fact(r,'launch',{player:0,feet:stillFeet(0,1.06)})
  officiate(r,takeoff)
  officiate(r,fact(r,'release',{player:0,part:'hands',action:'shot',after:vec(0,17,1)}))
  const original = r.shot!
  officiate(r,fact(r,'goal',{before:vec(0,17,1),after:vec(0,17,1)}))
  assert.equal(r.review?.tick,takeoff.tick)
  assert.equal(r.review?.rule,'2.3')
  assert.equal(r.review?.shot,null)
  assert.equal(r.review?.disallowed?.forwarded,true)
  assert.equal(r.review?.disallowed?.line,1)
  original.launch![0].y = 0
  assert.deepEqual(r.review?.disallowed?.launch,takeoff.feet)
  assert.equal(r.stats[0].turnovers,1)
  assert.equal(r.stats[0].attempts[0],1)
  assert.equal(r.stats[0].made[0],0)
  assert.equal(r.score[0],0)
  verify(r)
})

test('Accepting a penalty at the horn preserves review and the chance to sub before advancing', () => {
  for (const period of [1,4]) {
    const g = createLesson(2)
    g.practice = null
    const r = g.ref
    r.period = period
    r.clock = 1
    const c = screen(r)
    g.tick = c.tick
    officiate(r,c)
    tickRef(r,g.tick)
    assert.equal(r.penalty?.player,0)
    assert.equal(r.personal[2],0)
    assert.ok(command(g,{kind:'next'}))
    assert.equal(r.personal[2],1)
    assert.equal(r.phase,'period')
    assert.equal(r.period,period)
    assert.equal(g.stopped,0)
    assert.equal(r.review?.callTick,c.tick)
    assert.ok(command(g,{kind:'sub',out:1,into:4}))
    assert.deepEqual(r.timeouts,[1,1])
    assert.ok(command(g,{kind:'next'}))
    assert.ok(g.players[4].active && !g.players[1].active)
    assert.equal(r.period,period+1)
    assert.equal(r.phase,period===4 ? 'opening' : 'inbound')
    assert.equal(g.ball.holder,r.holder)
    assert.equal(command(g,{kind:'next'}),false)
    verify(r)
  }
})

test('declining a screen honors a complete crossing in the whistle tick exactly once', () => {
  const r=live()
  r.period=4
  officiate(r,fact(r,'catch',{player:0}))
  officiate(r,fact(r,'release',{player:0,part:'hands',action:'shot',after:vec(0,17,1)}))
  tickRef(r,r.tick)
  r.clock=1
  r.tick++
  callPenalty(r,{kind:'screen',player:0,victim:2},{...screen(r),tick:r.tick})
  const crossing=fact(r,'goal',{tick:r.tick,sub:.9,before:vec(0,17,1),after:vec(0,17,1)})
  officiate(r,crossing)
  assert.equal(r.score[0],0)
  assert.ok(resolvePenalty(r,false))
  assert.equal(r.penalty,null)
  assert.equal(r.stats[0].turnovers,0)
  assert.equal(r.stats[0].fouls,0)
  assert.equal(r.stats[0].points,1)
  assert.equal(r.winner,0)
  assert.equal(r.phase,'final')
  officiate(r,crossing)
  assert.equal(resolvePenalty(r,false),false)
  assert.equal(r.events.filter(e=>e.kind==='score').length,1)
  assert.equal(r.events.filter(e=>e.kind==='final').length,1)
  verify(r)
})

test('Unrelated post-horn contact cannot interrupt a shot already in flight', () => {
  const r = live()
  officiate(r,fact(r,'catch',{player:0}))
  officiate(r,fact(r,'release',{player:0,part:'hands',action:'shot',after:vec(0,17,1)}))
  r.clock = 1
  tickRef(r,r.tick)
  assert.equal(r.clock,0)
  officiate(r,screen(r))
  assert.equal(r.penalty,null)
  officiate(r,fact(r,'goal',{before:vec(0,17,1),after:vec(0,17,1)}))
  tickRef(r,r.tick)
  assert.equal(r.score[0],1)
  assert.equal(r.phase,'period')
  verify(r)
})
