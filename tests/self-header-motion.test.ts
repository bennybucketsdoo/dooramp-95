import assert from 'node:assert/strict'
import {test} from 'node:test'
import {projectWorld} from '../src/art/projection.ts'
import {rig} from '../src/art/rig.ts'
import {Replay} from '../src/game/replay.ts'
import {meterSample} from '../src/game/meter.ts'
import {stepGame} from '../src/game/step.ts'
import {windup} from '../src/game/windup.ts'
import {bodyPoint} from '../src/physics/index.ts'
import {createSimpleLesson,simpleLessons} from '../src/practice/simple.ts'
import {HZ} from '../src/preset.ts'
import {neutral,type Snapshot} from '../src/shared.ts'
import {Controls,defaultKeys,mouseCode} from '../src/ui/input.ts'

function atApex(key:string){
  const g=createSimpleLesson(simpleLessons.findIndex(d=>d.kind==='header'))
  const p=g.players[0],controls=new Controls(defaultKeys)
  const advance=()=>stepGame(g,[controls.sample(g),neutral()])
  controls.press(key)
  for(let i=0;i<HZ && p.v.z>0;i++)advance()
  const meter=meterSample(g,p)
  assert.ok(meter && Math.abs(meter.vz)<=meter.window)
  assert.equal(g.ball.holder,p.id)
  const b=g.ball.p
  const forward=(b.x-p.p.x)*p.face.x+(b.y-p.p.y)*p.face.y
  controls.release(key)
  return {g,p,advance,meter,forward}
}

test('a live Q gather cradles the ball in both hands in front of the face, separate from the rack',()=>{
  const {g,p,meter,forward}=atApex('KeyQ')
  assert.equal(meter.points,2)
  assert.ok(forward>0 && forward<2)
  assert.ok(Math.abs(g.ball.p.z-bodyPoint(p,'head').z)<.65)
  const pose=rig(p,g.tick,g.ball,undefined,false,windup(g,p))
  const origin=projectWorld(p.p),ball=projectWorld(g.ball.p)
  for(const arm of pose.arms){
    const palm=pose.project(arm.palm)
    assert.ok(Math.hypot(origin.x+palm.x-ball.x,origin.y+palm.y-ball.y)<12,'each palm cups the ball')
  }
  const rack=atApex(mouseCode(0))
  assert.equal(rack.meter.points,1)
  assert.ok(rack.forward<0,'the close hand shot still winds up behind the head')
})

test('the forehead redirects the ball on the same bounce and a real dome crossing earns two',()=>{
  const {g,p,advance}=atApex('KeyQ')
  const start=g.tick,launch=p.launchTick
  for(let i=0;i<HZ/6 && !g.ref.shot;i++){
    advance()
    assert.equal(p.grounded,false)
    assert.equal(p.launchTick,launch)
    assert.ok(g.ball.p.z-bodyPoint(p,'head').z<1,'the ball stays close to the forehead through contact')
  }
  const hit=g.contacts.find(c=>c.kind==='touch' && c.part==='head' && c.action==='header')
  assert.ok(hit && hit.player===p.id && hit.tick>start)
  assert.ok(hit.after.y>0)
  assert.equal(g.ref.shot?.value,2)
  assert.deepEqual(g.ref.score,[0,0])
  for(let i=0;i<HZ && g.ref.phase==='play';i++)advance()
  assert.ok(g.contacts.some(c=>c.kind==='goal'))
  assert.deepEqual(g.ref.score,[2,0])
  assert.equal(g.ref.review?.shot?.action,'header')
  assert.equal(g.ref.stats[p.id].made[1],1)
})

test('the recorded header shows the forward nod, open hands and staggered feet after contact',()=>{
  const {g,p,advance}=atApex('KeyQ')
  const tape=new Replay()
  for(let i=0;i<26;i++){
    advance()
    tape.record(g)
  }
  const strike=tape.frames.find(f=>f.contacts.some(c=>c.tick===f.tick && c.part==='head' && c.selfHeader))
  assert.ok(strike)
  const follow=tape.frames.find(f=>f.tick>=strike.tick+14)
  assert.ok(follow)
  function replayPose(s:Snapshot){
    const contact=s.contacts.filter(c=>c.player===p.id && c.part).at(-1)
    assert.equal(contact?.action,'header')
    return rig(s.players[p.id],s.tick,s.ball,contact)
  }
  const first=replayPose(strike),last=replayPose(follow)
  assert.ok(last.head.y>first.head.y+.45)
  assert.ok(last.arms.every(arm=>arm.palm.z<last.head.z-.5))
  assert.ok(last.legs[1].ankle.y-last.legs[0].ankle.y>1)
  assert.equal(follow.ball.headerLift,undefined)
})
