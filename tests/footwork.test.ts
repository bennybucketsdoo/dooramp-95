import assert from 'node:assert/strict'
import { test } from 'node:test'
import { footwork } from '../src/art/footwork.ts'
import { ballAt, playerAt } from '../src/fixture.ts'
import { stepGame } from '../src/game/step.ts'
import { createLesson } from '../src/practice/index.ts'
import { neutral, vec } from '../src/shared.ts'
import type { Vec } from '../src/shared.ts'

const identity=(v:Vec)=>v

test('a low feed opens the hip and loads the heel before a timed swing',()=>{
  const p=playerAt(0,0,0),b=ballAt(.1,1.37,1.42)
  assert.equal(footwork(p,1,b,undefined,identity),undefined)
  const load=footwork(p,2,b,undefined,identity,.54)!
  const strike=footwork(p,3,b,undefined,identity,1)!
  assert.ok(load.legs[1].y<-.9 && load.legs[1].z>1)
  assert.ok(strike.legs[1].y>.8 && strike.legs[1].z>0)
  assert.equal(load.legWeight[0],0)
  assert.equal(strike.legWeight[0],0)
  assert.ok(load.hands[0].x< -1 && load.hands[1].x>1)
  assert.deepEqual(load,footwork(p,2,b,undefined,identity,.54))
})

test('the drop leaves the palms before the backswing and a missed tap stays short',()=>{
  const g=createLesson(9),p=g.players[0]
  stepGame(g,[{...neutral(),redirect:true},neutral()])
  const hit=g.contacts.find(c=>c.action==='bobble')
  assert.ok(hit)
  // Coordinates along the receiver's forward axis, in feet.
  const local=(v:Vec)=>vec((v.x-p.p.x)*p.face.y-(v.y-p.p.y)*p.face.x,
    (v.x-p.p.x)*p.face.x+(v.y-p.p.y)*p.face.y,v.z-p.p.z)
  const at=footwork(p,g.tick,g.ball,hit,local,0)!
  assert.equal(at.legWeight[1],0)
  assert.ok(at.hands.every(hand=>Math.abs(hand.z-3.78)<.1))
  for(let t=0;t<30;t++)stepGame(g)
  // An untracked drop can derive its windup from height. A tracked zero
  // explicitly suppresses it until the timing window opens.
  assert.ok(footwork(p,g.tick,g.ball,hit,local)!.legs[1].y>0)
  assert.equal(footwork(p,g.tick,g.ball,hit,local,0)!.legWeight[1],0)
  const miss=footwork(p,g.tick,g.ball,hit,local,.54)!
  assert.ok(miss.hands.every(hand=>Math.abs(hand.x)>1.5))
  assert.ok(miss.legs[1].y< -1)
  const swing=footwork(p,g.tick,g.ball,hit,local,1)!
  assert.ok(swing.legs[1].y>0)
  assert.equal(g.ref.shot,null)
})

test('a foot strike starts at measured contact, extends, then yields to the landing',()=>{
  const p=playerAt(0,0,0),ball=ballAt(-4,-3,1)
  p.pose='kick';p.poseTicks=40
  const contact=vec(.09,1.32,1.48)
  for(const action of ['kick','dropkick'] as const){
    const hit={tick:9,kind:'touch' as const,action,part:'foot' as const,p:contact,before:vec(),after:vec()}
    function pose(age:number){
      p.poseAge=age+1
      return footwork(p,9+age,ball,hit,identity)!
    }
    const at=pose(0),drive=pose(10),fold=pose(23),rest=pose(39)
    assert.ok(Math.abs(at.legs[1].x+.077-contact.x)<1e-6)
    assert.ok(Math.abs(at.legs[1].y+.46-contact.y)<1e-6)
    assert.ok(Math.abs(at.legs[1].z-at.pitch[1]-contact.z+.39)<1e-6)
    assert.ok(drive.legs[1].y>1.9 && drive.legs[1].z>1.7)
    assert.ok(drive.twist<at.twist && fold.legs[1].y<drive.legs[1].y)
    assert.deepEqual(rest.legWeight,[0,0])
    assert.equal(rest.handWeight,0)
    assert.deepEqual(pose(0),at)
  }
})

test('ground Spens gathers the actual scoop between both ankles before a paired release',()=>{
  const g=createLesson(8),p=g.players[0]
  const local=(v:Vec)=>vec(0,v.y-p.p.y,v.z-p.p.z)
  const grip=()=>{
    stepGame(g,[{...neutral(),redirect:true,mod:true},neutral()])
    assert.equal(g.ball.holder,p.id)
    return footwork(p,g.tick,g.ball,undefined,local)!
  }
  const first=grip()
  assert.ok(g.ball.scoop)
  assert.ok(first.legs.every(leg=>leg.z<.3))
  let lifted=first
  for(let t=0;t<50;t++)lifted=grip()
  assert.equal(g.ball.scoop,undefined)
  assert.ok(lifted.legs[1].x<first.legs[1].x)
  assert.ok(lifted.legs.every(leg=>leg.z>.5))
  stepGame(g)
  const hit=g.contacts.find(c=>c.action==='spens')
  assert.ok(hit)
  assert.deepEqual(footwork(p,g.tick,g.ball,hit,local)!.legs,lifted.legs)
  for(let i=0;i<11;i++)stepGame(g)
  const shot=footwork(p,g.tick,g.ball,hit,local)!
  assert.ok(shot.legs.every(v=>v.z>2 && v.y>1.9))
  assert.equal(shot.legs[0].z,shot.legs[1].z)
  assert.equal(shot.legs[0].x,-shot.legs[1].x)
})

test('a whiff sweeps wide and recovers without moving the grounded support foot',()=>{
  const p=playerAt(0,0,0),ball=ballAt(0,0,1)
  p.pose='whiff';p.poseTicks=34
  const pose=(age:number)=>{
    p.poseAge=age
    const s=footwork(p,age,ball,undefined,identity)!
    assert.equal(s.legWeight[0],0)
    return s
  }
  const wind=pose(4),miss=pose(15),recover=pose(29),end=pose(34)
  assert.ok(wind.legs[1].y<0 && miss.legs[1].y>1.8 && miss.legs[1].x>.6)
  assert.ok(recover.legs[1].z<miss.legs[1].z)
  assert.equal(end.legWeight[1],0)
  assert.equal(end.handWeight,0)
})

test('a running kick pins the supporting heel on its footprint even after a turn',()=>{
  const p=playerAt(0,0,0),b=ballAt(.2,1,1.1)
  p.v.y=7
  const pose=()=>footwork(p,3,b,undefined,identity,1)!
  const strike=pose()
  assert.equal(strike.legWeight[0],1)
  assert.deepEqual(strike.legs[0],vec(-.35,0,.22))
  assert.equal(strike.pitch[0],0)
  p.feet.reverse()
  assert.deepEqual(pose().legs[0],strike.legs[0])
  p.compress=4
  assert.equal(pose().legWeight[0],0)
})
