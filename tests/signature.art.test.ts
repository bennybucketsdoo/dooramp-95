import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { compressMat, paintEquipment } from '../src/art/equipment.ts'
import { Pixels } from '../src/art/pixels.ts'
import { drawPlayer } from '../src/art/players.ts'
import { fromScreen, projectWorld } from '../src/art/projection.ts'
import { rig } from '../src/art/rig.ts'
import { ballAt, playerAt, teams } from '../src/fixture.ts'
import { bodyPoint, stepPlayers } from '../src/physics/index.ts'
import { COURT } from '../src/preset.ts'
import { vec } from '../src/shared.ts'
import type { Contact, Signature, Vec } from '../src/shared.ts'

const signatures:Signature[]=['windmill','scissor','arch','snap','glide']
const hash=(g:Pixels)=>crc32(new Uint8Array(g.a.buffer))
const plays=[
  ['shoot','hands','shot',34],['pass','hands','pass',29],
  ['header','head','header',37],['kick','foot','kick',40],
] as const

test('signature follow-throughs differ after a shared physical contact in all four plays',()=>{
  const g=new Pixels()
  for(const [pose,part,action,duration] of plays){
    const p=playerAt(0,0,0)
    p.p.z=1.8;p.grounded=false;p.pose=pose;p.poseTicks=duration
    const ball=ballAt(0,0,0)
    ball.p=bodyPoint(p,part)
    const hit:Contact={tick:100,player:p.id,kind:part==='hands'?'release':'touch',
      part,action,p:ball.p,before:vec(),after:vec(0,24,4)}
    const origin=projectWorld(p.p),center=projectWorld(ball.p)
    const frames=signatures.map(signature=>{
      p.signature=signature;p.poseAge=1
      const at=rig(p,100,ball,hit)
      const distance=(v:Vec)=>{
        const q=at.project(v)
        return Math.hypot(origin.x+q.x-center.x,origin.y+q.y-center.y)
      }
      if(part==='hands')assert.ok(at.arms.every(a=>distance(a.palm)<9))
      if(part==='head')assert.ok(distance(at.head)<9)
      if(part==='foot')assert.ok(distance(at.legs[1].toe)<12)
      return [0,12,20,duration].map(age=>{
        p.poseAge=age+1
        g.a.fill(0)
        drawPlayer(g,p,teams[0],hit.tick+age,ball,hit)
        return hash(g)
      })
    })
    assert.equal(new Set(frames.map(f=>f[0])).size,1,pose+' contact')
    assert.equal(new Set(frames.map(f=>f[1])).size,signatures.length,pose+' extension')
    assert.equal(new Set(frames.map(f=>f[2])).size,signatures.length,pose+' recovery')
    assert.equal(new Set(frames.map(f=>f[3])).size,1,pose+' settled')
  }
})

test('a held celebration moves on the replay clock without displacing grounded shoes',()=>{
  const p=playerAt(0,0,0),ball=ballAt(0,3,0),g=new Pixels()
  p.pose='celebrate';p.poseTicks=110
  const frames=signatures.map(signature=>{
    p.signature=signature
    const frame=(tick:number)=>{
      g.a.fill(0)
      drawPlayer(g,p,teams[0],tick,ball)
      return hash(g)
    }
    const first=frame(160)
    assert.notEqual(frame(178),first)
    assert.equal(frame(160),first)
    assert.deepEqual(rig(p,160,ball).legs.map(l=>l.ankle),rig(p,178,ball).legs.map(l=>l.ankle))
    return first
  })
  assert.equal(new Set(frames).size,signatures.length)
})

test('the loaded mat rebounds at takeoff, leaves the rim fixed and ignores a yard launch',()=>{
  const base=new Pixels()
  paintEquipment(base)
  const p=playerAt(0,0,5.7)
  const paint=(tick:number)=>{
    const g=base.copy()
    compressMat(g,base,p,tick)
    for(let i=0;i<g.a.length;i++)if(g.a[i]!==base.a[i]){
      const u=fromScreen(i%g.w,Math.floor(i/g.w))
      assert.ok(Math.hypot(u.x,u.y)<COURT.springs)
    }
    return hash(g)
  }
  const end=COURT.compressionTicks
  for(let i=1;i<=end/2;i++)stepPlayers([p],[{x:1,y:0,pump:i===1}],i)
  const load=paint(end/2)
  assert.notEqual(load,hash(base))
  for(let i=end/2+1;i<=end+4;i++)stepPlayers([p],[{x:1,y:0}],i)
  assert.equal(p.launchTick,end)
  const release=paint(end+4)
  assert.notEqual(release,hash(base))
  assert.notEqual(release,load)
  p.p.x+=3
  assert.equal(paint(end+4),release)
  assert.equal(paint(end+30),hash(base))
  const yard=playerAt(0,8,0)
  stepPlayers([yard],[{x:-1,y:0,pump:true}],1)
  assert.equal(yard.launchTick,1)
  const untouched=base.copy()
  compressMat(untouched,base,yard,5)
  assert.equal(hash(untouched),hash(base))
})
