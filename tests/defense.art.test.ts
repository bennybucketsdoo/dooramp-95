import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defense } from '../src/art/defense.ts'
import { projectWorld } from '../src/art/projection.ts'
import { rig } from '../src/art/rig.ts'
import { ballAt, playerAt } from '../src/fixture.ts'
import { vec } from '../src/shared.ts'
import type { Contact, Vec } from '../src/shared.ts'

const local=(v:Vec)=>v
function play(){
  const p=playerAt(0,0,0),ball=ballAt(0,1.36,5.96)
  p.pose='block';p.poseAge=12;p.poseTicks=32
  ball.v=vec(0,-25,1)
  const hit:Contact={tick:100,player:0,part:'hands',kind:'touch',action:'block',
    p:ball.p,before:ball.v,after:vec(0,-7,-6)}
  return {p,ball,hit}
}

test('a square contest raises two open palms, then both wrists drive down through the ball',()=>{
  const {p,ball,hit}=play()
  const setup=defense(p,99,ball,undefined,local,{kind:'block',age:11,amount:1})!
  const contact=defense(p,100,ball,hit,local)!
  assert.deepEqual(setup.hands,contact.hands)
  assert.deepEqual(contact.open,[1,1])
  for(const hand of contact.hands){
    assert.ok(Math.abs(hand.x)<.3&&Math.abs(hand.y-ball.p.y)<.25)
    assert.ok(hand.z>ball.p.z-.4&&hand.z<ball.p.z)
  }
  const follow=defense(p,110,ball,hit,local)!
  assert.ok(follow.hands.every(hand=>hand.z<3.7))
  assert.deepEqual(follow.curl,[1,1])
  assert.deepEqual(follow.legWeight,[0,0])
  assert.ok(defense(p,124,ball,hit,local)!.handWeight<.03)
})

test('a crossing swat uses the incoming angle and keeps its lead arm through a turn',()=>{
  for(const side of [-1,1]){
    const {p,ball,hit}=play()
    p.pose='bump';p.grounded=false;p.p.z=1
    hit.feet=p.feet;hit.before=vec(-side*19,-5,4)
    const index=side===1?1:0
    const meet=defense(p,100,ball,hit,local)!
    assert.equal(meet.open![index],1)
    assert.equal(meet.open![1-index],0)
    assert.ok(meet.hands[index].z-meet.hands[1-index].z>1.8)
    assert.ok(meet.legWeight!.every(n=>n===1))
    p.face={x:0,y:-1}
    p.p.x=side*1.4
    const follow=defense(p,110,ball,hit,local)!
    assert.equal(follow.curl![index],1)
    assert.ok(follow.hands[index].x*side<0)
    assert.equal(follow.curl![1-index],0)
  }
})

test('an airborne block reaches the top of the contact volume without stretching the arm',()=>{
  const {p,ball,hit}=play()
  p.face={x:.8,y:.6}
  p.grounded=false;p.p.z=1;p.launchTick=87;p.v.z=7
  hit.p=ball.p=vec(p.face.x*1.1,p.face.y*1.1,p.p.z+7.5)
  hit.before=vec(-2,11,0)
  const at=rig(p,100,ball,hit)
  const {shoulder,palm,side}=at.arms.find(arm=>arm.open===1)!
  assert.ok(Math.hypot(palm.x-shoulder.x,palm.y-shoulder.y,palm.z-shoulder.z)<1.881)
  const origin=projectWorld(p.p),center=projectWorld(hit.p)
  const tip=at.project(vec(palm.x+.03*side,palm.y+.05,palm.z+.32))
  assert.ok(Math.hypot(origin.x+tip.x-center.x,origin.y+tip.y-center.y)<8)
})

test('a fingertip glance stays extended and neither torso contact nor possession adds a block',()=>{
  const {p,ball,hit}=play()
  p.pose='rise'
  hit.action='deflect'
  const tip=defense(p,109,ball,hit,local)!
  assert.equal(tip.hands.filter(h=>h.z>5.5).length,1)
  assert.deepEqual(tip.curl,[0,0])
  assert.equal(defense(p,99,ball,hit,local),undefined)
  assert.equal(defense(p,103,ball,{...hit,part:'torso'},local),undefined)
  assert.equal(defense(p,103,ball,{...hit,player:1},local),undefined)
  assert.equal(defense(p,126,ball,hit,local),undefined)
  ball.holder=p.id
  assert.equal(defense(p,103,ball,hit,local),undefined)
})

test('a steal reaches lower on a low pass, sweeps on a miss and releases the wrists to the catch',()=>{
  const {p,ball}=play()
  p.pose='steal'
  const reach=(age:number)=>defense(p,age,ball,undefined,local,{kind:'steal',age,amount:1})
  const high=reach(13)!
  ball.p.z=2.2
  const low=reach(13)!
  assert.ok(low.drop>high.drop+.4)
  const i=low.hands[0].y>0?0:1
  assert.ok(low.hands[i].z<high.hands[i].z-2)
  assert.ok(low.hands[1-i].y<0)
  p.pose='miss'
  assert.ok(reach(34)!.hands[i].x*low.hands[i].x<0)
  assert.equal(reach(48)!.handWeight,0)
  assert.equal(defense(p,34,ball,undefined,local),undefined)
  ball.holder=0
  assert.equal(reach(15),undefined)
})

test('an unsuccessful block and a fake recover on the recorded clock without moving a sole',()=>{
  const {p,ball}=play()
  const original=structuredClone({p,ball})
  const pose=(kind:'fake'|'block',age:number)=>defense(p,age,ball,undefined,local,
    {kind,age,amount:kind==='fake'?1:0})!
  assert.ok(pose('block',12).hands.every(h=>h.z>5.8))
  assert.ok(pose('block',26).hands.every(h=>h.z<4.9))
  assert.equal(pose('block',32).handWeight,0)
  assert.equal(pose('fake',0).handWeight,0)
  const jump=pose('fake',9)
  assert.equal(jump.hands.filter(h=>h.z>5.8).length,1)
  assert.equal(jump.legs,undefined)
  assert.ok(pose('fake',16).lean>jump.lean+.3)
  assert.equal(pose('fake',24).handWeight,0)
  assert.deepEqual(pose('fake',9),jump)
  assert.deepEqual({p,ball},original)
})
