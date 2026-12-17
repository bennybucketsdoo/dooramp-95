import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { Pixels } from '../src/art/pixels.ts'
import { drawPlayer, playerDepth } from '../src/art/players.ts'
import { fromScreen, projectWorld } from '../src/art/projection.ts'
import { rig } from '../src/art/rig.ts'
import { ballAt, playerAt, teams } from '../src/fixture.ts'
import { COURT, HZ } from '../src/preset.ts'
import { vec } from '../src/shared.ts'
import type { Contact, Player, Vec } from '../src/shared.ts'

test('crossing arms resolve per pixel, independent of player order or the previous frame',()=>{
  const a=playerAt(0,0,0),b=playerAt(2,0,0),ball=ballAt(8,0,0)
  a.pose=b.pose='block'
  a.face={x:COURT.cos,y:COURT.sin}
  b.face={x:-COURT.cos,y:-COURT.sin}
  Object.assign(b.p,fromScreen(296,302))
  const g=new Pixels()
  const paint=(queue:Player[],share=true)=>{
    g.a.fill(0)
    const layer=share?playerDepth(g,queue):undefined
    for(const p of queue)drawPlayer(g,p,teams[p.team],100,ball,undefined,false,undefined,undefined,layer)
    return crc32(new Uint8Array(g.a.buffer))
  }
  const forward=paint([a,b]),reverse=paint([b,a])
  assert.equal(forward,reverse)
  // Neither complete sprite should obscure the other player's near arm.
  assert.notEqual(forward,paint([a,b],false))
  assert.notEqual(forward,paint([b,a],false))
  b.p.z=.8
  assert.notEqual(forward,paint([a,b]))
  b.p.z=0
  assert.equal(forward,paint([a,b]))
  b.p.x=8
  assert.equal(playerDepth(g,[a,b]),undefined)
})

function distance(root:Vec,ball:Vec,joint:Vec) {
  const a=projectWorld(root),b=projectWorld(ball)
  return Math.hypot(a.x+joint.x-b.x,a.y+joint.y-b.y)
}

test('early swept headers and drop-kicks keep contact through the rest of the tick',()=>{
  for(const header of [true,false]){
    const p=playerAt(0,0,0)
    p.pose=header?'header':'kick'
    p.face={x:.6,y:-.8}
    p.poseAge=1;p.poseTicks=header?37:40
    const d=header?.72:1.05
    const hit:Contact={kind:'touch',player:p.id,part:header?'head':'foot',action:header?'header':'dropkick',
      tick:100,sub:.05,p:vec(.6*d,-.8*d,header?6:1.36),before:vec(2,-15,0),after:vec(-3,27,5)}
    const {x,y,z}=hit.p,t=.95/HZ
    const ball=ballAt(x-3*t,y+27*t,z+5*t)
    const original=structuredClone({p,hit,ball})
    const pose=(tick:number)=>{
      const r=rig(p,tick,ball,hit)
      return r.project(header?r.head:r.legs[1].toe)
    }
    const at=pose(100)
    assert.ok(distance(p.p,ball.p,at)<(header?12.5:9))
    assert.deepEqual({p,hit,ball},original)
    pose(109)
    // A later change to the outgoing ball cannot move a recorded contact.
    ball.p=vec(11,10,1)
    assert.deepEqual(pose(100),at)
    const settled=pose(105)
    hit.sub=1
    assert.deepEqual(pose(105),settled)
  }
})

test('a long interception brings the shoulders forward without stretching either arm',()=>{
  const p=playerAt(0,0,0)
  p.pose='catch';p.poseAge=1;p.poseTicks=24
  p.face={x:.6,y:-.8}
  const ball=ballAt(2.61*.6,-2.61*.8,3.58,p.id)
  const hit:Contact={kind:'catch',action:'steal',part:'hands',player:p.id,tick:100,
    p:ball.p,before:vec(2,-15,0),after:vec()}
  const r=rig(p,100,ball,hit)
  assert.ok(r.arms.some(a=>distance(p.p,ball.p,r.project(a.palm))<9))
  for(const {palm,shoulder} of r.arms)
    assert.ok(Math.hypot(palm.x-shoulder.x,palm.y-shoulder.y,palm.z-shoulder.z)<=1.881)
})
