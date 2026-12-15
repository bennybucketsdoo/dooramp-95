import assert from 'node:assert/strict'
import { test } from 'node:test'
import { closeCall, closeCallKeys } from '../src/game/closecall.ts'
import { command } from '../src/game/flow.ts'
import { featuredGame, nearest } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { PRESET } from '../src/preset.ts'
import { canChallenge, reconcile } from '../src/rules/index.ts'
import { front } from '../src/rules/state.ts'

test('Booth replay captures the original line, disputed takeoff, release and complete crossing', () => {
  const {game,frames}=closeCall()
  const r=game.ref, review=r.review, shot=review?.shot
  assert.equal(game.practice,null)
  assert.deepEqual(game.freeze,[])
  assert.equal(r.phase,'stoppage')
  assert.deepEqual(r.score,[1,0])
  assert.ok(review && shot && shot.launch && shot.line!=null)
  assert.equal(review.result,'pending')
  assert.equal(shot.forwarded,false)
  assert.equal(review.tick,shot.launchTick)
  const first=frames.find(f=>f.lines[shot.player]!=null)
  assert.ok(first && first.tick<shot.launchTick)
  const landing=first.contacts.find(c=>c.tick===first.tick && c.kind==='land' && c.player===shot.player)
  assert.ok(landing?.feet)
  assert.equal(front(landing.feet),shot.line)
  const takeoff=frames[nearest(frames,review.tick)]
  const release=frames[nearest(frames,shot.tick)]
  const call=frames[nearest(frames,review.callTick)]
  assert.equal(takeoff.tick,review.tick)
  assert.ok(takeoff.contacts.some(c=>c.tick===takeoff.tick && c.kind==='launch' && c.player===shot.player))
  assert.deepEqual(takeoff.players[shot.player].launch,shot.launch)
  assert.equal(takeoff.lines[shot.player],shot.line)
  const over=front(shot.launch)-shot.line
  assert.ok(over>0 && over<=PRESET.liveLineTolerance)
  assert.ok(release.contacts.some(c=>c.tick===shot.tick && c.action==='shot' && c.kind==='release'))
  assert.ok(call.contacts.some(c=>c.tick===review.callTick && c.kind==='goal'))
  assert.deepEqual(call.score,[1,0])
  assert.notDeepEqual(call.players[shot.player].launch,shot.launch)

  // Repeat the full play with only the recorded buttons, bypassing the booth.
  const repeat=featuredGame()
  for (let t=1;t<=game.tick;t++) stepGame(repeat,closeCallKeys(t))
  assert.deepEqual(repeat.ref.review,review)
  assert.deepEqual(repeat.ref.events,r.events)
})

test('A booth challenge corrects the score, possession and box score once and preserves the original frames', () => {
  const {game,frames}=closeCall()
  const r=game.ref, original=frames.at(-1)!
  assert.ok(canChallenge(r,1))
  assert.ok(command(game,{kind:'challenge',team:1}))
  assert.equal(r.review?.result,'overturned')
  assert.equal(r.review?.rule,'2.3')
  assert.deepEqual(r.score,[0,0])
  assert.deepEqual(original.score,[1,0])
  assert.equal(r.clock,original.clock)
  assert.equal(r.possession,1)
  assert.equal(r.stats[0].turnovers,1)
  assert.deepEqual(r.stats[0].made,[0,0,0])
  assert.deepEqual(r.stats[0].attempts,[1,0,0])
  assert.deepEqual(r.wrong,[0,0])
  assert.equal(command(game,{kind:'challenge',team:1}),false)
  assert.equal(r.events.filter(e=>e.kind==='review').length,1)
  assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  assert.ok(command(game,{kind:'next'}))
  assert.equal(r.phase,'inbound')
  assert.equal(game.ball.holder,game.controlled[1])
  assert.equal(canChallenge(r,1),false)
})
