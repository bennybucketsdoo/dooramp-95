import assert from 'node:assert/strict'
import { test } from 'node:test'
import { impact } from '../src/art/impact.ts'
import { rig } from '../src/art/rig.ts'
import { ballAt, playerAt } from '../src/fixture.ts'
import { stepBall, stepPlayers } from '../src/physics/index.ts'
import { timeToLand } from '../src/physics/motion.ts'
import { COURT, HZ } from '../src/preset.ts'
import { vec } from '../src/shared.ts'
import type { Contact, Player, Vec } from '../src/shared.ts'

const ball=ballAt(0,0,3)
const local=(p:Player)=>(v:Vec)=>vec(v.x-p.p.x,v.y-p.p.y,v.z-p.p.z)
const pose=(p:Player,tick:number,c?:Contact)=>impact(p,tick,ball,undefined,local(p),c)

function check(speed:number,height=0){
  const a=playerAt(0,-.6,height?0:8),b=playerAt(2,.6,height?0:8)
  a.v.x=speed
  if(height)for(const p of [a,b]){
    p.grounded=false;p.launchTick=9;p.p.z=height;p.v.z=-6
  }
  const c=stepPlayers([a,b],[],50).find(c=>c.kind==='collision')
  assert.ok(c)
  return {a,b,c}
}

test('a shoulder check sends the players in opposite directions and a hard hit takes longer to recover',()=>{
  const soft=check(4),hard=check(13)
  const first=pose(soft.a,55,soft.c)!,second=pose(soft.b,55,soft.c)!
  assert.ok(first.tilt<0&&second.tilt>0)
  assert.ok(first.hands[0].z>first.hands[1].z)
  assert.ok(second.hands[1].z>second.hands[0].z)
  const at=(t:number)=>pose(hard.b,50+t,hard.c)
  assert.equal(at(-1),undefined)
  assert.equal(at(0),undefined)
  assert.ok(at(8)!.drop>second.drop+.4)
  assert.equal(at(8)!.legWeight,undefined)
  assert.equal(pose(soft.b,71,soft.c),undefined)
  assert.ok(at(24)!.tilt<0&&at(24)!.handWeight>.3)
  assert.ok(at(35)!.handWeight<.01)
  assert.equal(at(36),undefined)
})

test('an airborne collision trails a knee but releases both ankles before touchdown and sinks at landing',()=>{
  const {b,c}=check(13,1.4)
  const events=[c]
  for(let t=51;t<95;t++){
    events.push(...stepPlayers([b],[],t))
    const gesture=pose(b,t,c)
    if(t===57)assert.ok((gesture?.legWeight?.[0]??0)>0)
    if(timeToLand(b)*HZ<=7)assert.deepEqual(gesture?.legWeight??[0,0],[0,0])
    if(b.grounded)assert.equal(gesture?.legWeight,undefined)
    if(b.landTick>50&&t===b.landTick+8){
      assert.ok(gesture&&gesture.drop>.20)
      assert.ok(gesture.hands[1].x-gesture.hands[0].x>3)
      break
    }
  }
  assert.ok(events.some(c=>c.kind==='land'))
  const land=b.landTick
  assert.equal(pose(b,land+27,c),undefined)
})

test('a shove at touchdown keeps both shoes planted and releases before the next launch',()=>{
  const {b,c}=check(13,.16)
  let lowest=Infinity
  for(let t=51;t<=75;t++){
    stepPlayers([b],[],t)
    const braced=rig(b,t,ball,undefined,false,undefined,{collision:c})
    const normal=rig(b,t,ball)
    lowest=Math.min(lowest,braced.hip.z)
    for(const i of [0,1])assert.deepEqual(braced.legs[i].ankle,normal.legs[i].ankle)
    if(b.launchTick===t){
      assert.deepEqual(braced.hip,normal.hip)
      assert.equal(pose(b,t,c),undefined)
      break
    }
  }
  assert.ok(b.launchTick>50&&lowest>=1.47&&lowest<1.8)
})

test('losing the mat bounce drives a delayed arm sweep, with no leg override for either player',()=>{
  const a=playerAt(0,-1,0),b=playerAt(2,1,0)
  let c:Contact|undefined,low=0
  for(let t=1;t<=46;t++){
    const events=stepPlayers([a,b],[undefined,undefined,{x:0,y:0,hold:t<=7}],t)
    c??=events.find(e=>e.kind==='collision'&&e.action==='pump')
    if(!c)continue
    const gesture=pose(a,t,c)
    assert.equal(gesture?.legWeight,undefined)
    assert.equal(pose(b,t,c),undefined)
    if(t===c.tick+5){
      assert.ok(a.stolen&&gesture&&gesture.drop>.35)
      low=gesture.hands[0].z
    }
    if(t===c.tick+20){
      assert.ok(!a.grounded&&gesture&&gesture.hands[0].z>low+1)
    }
  }
  assert.ok(c&&low>0)
  assert.equal(pose(a,46,c),undefined)
})

test('one sole over the springs spreads the arms through recovery while a centered landing stays neutral',()=>{
  const edge=playerAt(0,COURT.black-.12,0),center=playerAt(1,0,0)
  for(const p of [edge,center]){p.grounded=false;p.v.z=-10}
  for(let t=100;t<=127;t++){
    stepPlayers([edge,center],[],t)
    assert.equal(pose(center,t),undefined)
    const gesture=pose(edge,t)
    assert.equal(gesture?.legWeight,undefined)
    if(t===108){
      assert.deepEqual(edge.feet.map(f=>f.surface),['mat','springs'])
      assert.ok(gesture&&gesture.hands[1].x-gesture.hands[0].x>4)
    }
    if(t===127)assert.equal(gesture,undefined)
  }
})

test('a passive hit recoils first and guards later, stays deterministic, and yields to contact actions',()=>{
  const p=playerAt(2,0,0)
  for(const z of [3.89,5.12]){
    const b=ballAt(0,.94,z)
    b.v.y=-36
    const hit=stepBall(b,[p],50,{passive:true})[0]
    assert.equal(hit.action,'deflect')
    assert.equal(hit.part,z>5?'head':'torso')
    const at=(age:number)=>impact(p,50+age,b,hit,local(p))
    const before=structuredClone({p,b,hit})
    const recoil=at(5)!,guard=at(10)!
    assert.ok(recoil.lean<-.25&&guard.handWeight>recoil.handWeight)
    assert.ok(z>5?guard.hands[0].z>4:guard.hands[0].z<4)
    assert.equal(at(28),undefined)
    assert.deepEqual(at(5),recoil)
    assert.deepEqual({p,b,hit},before)
    for(const action of ['shoot','kick','clamp','dive','block','header','catch'] as const){
      p.pose=action
      assert.equal(at(5),undefined)
    }
    p.pose='idle'
    b.holder=p.id
    assert.equal(at(5),undefined)
  }
})
