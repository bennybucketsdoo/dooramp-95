import assert from 'node:assert/strict'
import { test } from 'node:test'
import { App } from '../src/app.ts'
import { closeCall, closeCallKeys } from '../src/game/closecall.ts'
import { command } from '../src/game/flow.ts'
import { featuredGame, nearest } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { reconcile } from '../src/rules/index.ts'
import { front } from '../src/rules/state.ts'
import { choices } from '../src/ui/overlay.ts'

test('C opens courts only in Team Select and the booth leaves the recorded match intact',t=>{
  Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:()=>({})}})
  t.after(()=>{Reflect.deleteProperty(globalThis,'document')})
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement),v=app.v
  app.root('matchup')
  app.key('KeyC',undefined,'c')
  assert.equal(v.layer.page,'courts')
  const {game,frames}=closeCall()
  v.game=game
  v.tape.frames=frames
  app.root('game')
  app.key('KeyC',undefined,'c')
  assert.equal(v.layer.page,'game')
  app.nav('back')
  assert.ok(choices(v).some(([action])=>action==='replay'))
  for(const page of ['pause','throws','result'] as const){
    app.root(page)
    assert.ok(!choices(v).some(([action])=>action==='review'))
  }
  app.root('chooser')
  app.showFeature(2)
  assert.ok(v.clip?.repeat)
  app.key('KeyC',undefined,'c')
  assert.equal(v.layer.page,'replay')
  app.nav('back')
  assert.equal(v.layer.page,'chooser')
  assert.equal(v.game,game)
  assert.equal(v.tape.frames,frames)
})

test('Booth replay captures the original line, deciding takeoff, release and complete crossing', () => {
  const {game,frames}=closeCall()
  const r=game.ref, review=r.review, shot=review?.disallowed
  assert.equal(game.practice,null)
  assert.deepEqual(game.freeze,[])
  assert.equal(r.phase,'stoppage')
  assert.deepEqual(r.score,[0,0])
  assert.ok(review && shot && shot.launch && shot.line!=null)
  assert.equal(review.rule,'2.3')
  assert.equal(shot.forwarded,true)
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
  assert.ok(over>0 && over<.03)
  assert.ok(release.contacts.some(c=>c.tick===shot.tick && c.action==='shot' && c.kind==='release'))
  assert.ok(call.contacts.some(c=>c.tick===review.callTick && c.kind==='goal'))
  assert.deepEqual(call.score,[0,0])
  assert.notDeepEqual(call.players[shot.player].launch,shot.launch)

  // Repeat the full play with only the recorded buttons, bypassing the booth.
  const repeat=featuredGame()
  for (let t=1;t<=game.tick;t++) stepGame(repeat,closeCallKeys(t))
  assert.deepEqual(repeat.ref.review,review)
  assert.deepEqual(repeat.ref.events,r.events)
})

test('The booth records a single no-score decision and preserves the original frames', () => {
  const {game,frames}=closeCall()
  const r=game.ref, original=frames.at(-1)!
  assert.equal(r.review?.rule,'2.3')
  assert.deepEqual(r.score,[0,0])
  assert.deepEqual(original.score,[0,0])
  assert.equal(r.clock,original.clock)
  assert.equal(r.possession,1)
  assert.equal(r.stats[0].turnovers,1)
  assert.deepEqual(r.stats[0].made,[0,0,0])
  assert.deepEqual(r.stats[0].attempts,[1,0,0])
  assert.equal(r.events.filter(e=>e.kind==='score'||e.kind==='review').length,0)
  assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  assert.ok(command(game,{kind:'next'}))
  assert.equal(r.phase,'inbound')
  assert.equal(game.ball.holder,game.controlled[1])
})
