import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ballAt, playerAt } from '../src/fixture.ts'
import { COURT, HZ, PHYSICS } from '../src/preset.ts'
import { vec } from '../src/shared.ts'
import { projectWorld } from '../src/art/projection.ts'
import { rig } from '../src/art/rig.ts'
import { stridePose } from '../src/art/stride.ts'

const run=PHYSICS.yardSpeed

test('idle breath leaves both soles still and seeking a replay recreates the pose',()=>{
  const p=playerAt(0,8.4,0),before=structuredClone(p)
  const idle=stridePose(p,0),inhale=stridePose(p,33)
  assert.deepEqual(idle.legs,inhale.legs)
  assert.ok(inhale.hip.z>idle.hip.z)
  assert.deepEqual(p,before)
  p.v=vec(3,5)
  const first=stridePose(p,125)
  stridePose(p,280)
  assert.deepEqual(stridePose(p,125),first)
})

test('planted shoe stays at the same court pixel during a run and backpedal',()=>{
  const p=playerAt(0,8.4,0),ball=ballAt(0,0,2)
  p.pose='run'
  for(const speed of [run,-run]){
    p.v.y=speed
    const shoe=(t:number)=>{
      p.p.y=speed*t/HZ
      const r=rig(p,116+t,ball),origin=projectWorld(p.p),tip=r.project(r.legs[0].toe)
      return {x:origin.x+tip.x,y:origin.y+tip.y}
    }
    const start=shoe(0)
    for(let t=1;t<=12;t++){
      const planted=shoe(t)
      assert.ok(Math.hypot(start.x-planted.x,start.y-planted.y)<1e-5)
    }
    assert.ok(Math.abs(shoe(36).x-start.x)>5)
  }
})

test('a sprint raises the recovering foot, leans forward and drives the opposite hand',()=>{
  const p=playerAt(0,8.4,0)
  const sample=(speed:number)=>{
    p.v.y=speed
    return Array.from({length:58},(_,t)=>stridePose(p,t))
  }
  const slow=sample(2),fast=sample(run)
  assert.ok(fast[0].lean>slow[0].lean)
  const peak=(poses:typeof slow)=>Math.max(...poses.map(q=>q.legs[0].z))
  assert.ok(peak(fast)>peak(slow)+.4)
  for(const q of fast){
    const lead=q.legs[0].y-q.legs[1].y
    if(Math.abs(lead)>.6)assert.ok(lead*(q.arms[1].y-q.arms[0].y)>0)
  }
})

test('shuffles lower and widen the stance, narrowing the step at the springs',()=>{
  const p=playerAt(0,8.4,0)
  p.v.y=run
  const sprint=stridePose(p,6)
  p.v=vec(run,0)
  const shuffle=stridePose(p,6)
  assert.ok(shuffle.hip.z<sprint.hip.z)
  assert.ok(shuffle.legs[1].x-shuffle.legs[0].x>sprint.legs[1].x-sprint.legs[0].x)
  assert.ok(shuffle.arms[1].x-shuffle.arms[0].x>sprint.arms[1].x-sprint.arms[0].x)
  p.p.x=COURT.springs
  const edge=stridePose(p,6)
  assert.ok(edge.legs[1].x-edge.legs[0].x<1)
})

test('cutting in any direction keeps feet apart, toes clear and limbs in reach',()=>{
  const p=playerAt(0,8.4,0)
  for(const speed of [0,2,5,run,9])for(let d=0;d<16;d++){
    p.v=vec(speed*Math.cos(d*Math.PI/8),speed*Math.sin(d*Math.PI/8))
    for(let t=0;t<58;t++){
      const {legs,pitch,hip,twist,arms}=stridePose(p,t)
      for(let i=0;i<2;i++){
        const s=2*i-1,a=legs[i],b=arms[i]
        assert.ok(a.x*s>.23)
        assert.ok(a.z-pitch[i]>.219)
        assert.ok(Math.hypot(a.x-hip.x-.241*s,a.y-hip.y+.7*s*twist,a.z-hip.z)<2.48)
        assert.ok(Math.hypot(b.x,b.y,b.z)<1.88)
      }
    }
  }
})
