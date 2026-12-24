import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { COURT } from '../src/preset.ts'
import { openingFixture, playerAt, ballAt } from '../src/fixture.ts'
import { snapshot } from '../src/game/model.ts'
import { featured } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { createLesson } from '../src/practice/index.ts'
import { Pixels } from '../src/art/pixels.ts'
import { drawPlayer } from '../src/art/players.ts'
import { rig } from '../src/art/rig.ts'
import { projectWorld, renderPixels, renderScene } from '../src/art/scene.ts'
import { fromScreen } from '../src/art/projection.ts'
import { bodyPoint, goalBars, domeBars, PHYSICS } from '../src/physics/index.ts'
import { neutral } from '../src/shared.ts'
import type { Pose, Vec } from '../src/shared.ts'

const options={training:true,replay:false,showMarkers:true,debug:false}
const hash=(g:Pixels)=>crc32(new Uint8Array(g.a.buffer))

test('broadcast projection agrees with floor axes and keeps the marked opening clear of HUD',()=>{
  const p=projectWorld({x:0,y:0,z:0})
  for(const bar of goalBars)for(const v of [bar.a,bar.b]){
    const a=projectWorld(v)
    assert.ok(a.x>p.x&&a.y<p.y&&a.y>=48&&a.x<=600)
  }
  for(const bar of domeBars) for(const v of [bar.a,bar.b]) {
    const a=projectWorld(v)
    assert.ok(a.x<635&&a.y>5)
  }
  const left=projectWorld({x:-COURT.cos*PHYSICS.awayLimit,y:-COURT.sin*PHYSICS.awayLimit,z:0})
  assert.ok(left.x>=20,'a save at the yard limit must remain in frame')
  for(let i=0;i<32;i++){
    const x=COURT.ring*Math.cos(i*Math.PI/16),y=COURT.ring*Math.sin(i*Math.PI/16)
    const pt=projectWorld({x,y,z:0}),back=fromScreen(pt.x,pt.y)
    assert.ok(Math.hypot(back.x-x,back.y-y)<1e-6)
    assert.ok(pt.x>48&&pt.y<424)
  }
})

test('the lowered dome clears the overlays and the lawn projection stays reversible across the gap',()=>{
  const tip=projectWorld(goalBars[1].b)
  assert.equal(Math.round(tip.y),125)
  for(const bar of [...domeBars,...goalBars])for(const v of [bar.a,bar.b]){
    const {x,y}=projectWorld(v)
    assert.ok(x>410+5 || y>45+5,'score and status panels')
    assert.ok(x>362+7,'opening banner')
  }
  for(let x=-7;x<=7;x+=.25)for(let y=COURT.ring-1;y<=COURT.domeY+COURT.domeRadius;y+=.25){
    const p=projectWorld({x,y,z:0}),back=fromScreen(p.x,p.y)
    assert.ok(Math.hypot(back.x-x,back.y-y)<1e-6)
  }
})

test('isolated replay frames are pixel-identical after rendering another point, team and yard',()=>{
  const g=new Pixels(),{frames}=featured()
  const s=frames.find(f=>f.contacts.some(c=>c.action==='header'))!
  const initial=structuredClone(s)
  renderPixels(g,s,options)
  const first=hash(g)
  assert.ok(g.a.every(v=>(v>>>24)===255))
  renderPixels(g,{...openingFixture(),court:'sewer'},options)
  assert.notEqual(hash(g),first)
  renderPixels(g,s,{...options,replay:true})
  assert.equal(hash(g),first)
  assert.deepEqual(s,initial)
})

test('eight facings and contact silhouettes have distinct painted pixels',()=>{
  const g=new Pixels(),s=openingFixture(),ball=ballAt(0,0,0)
  const p=playerAt(0,0,0)
  const paint=()=>{
    g.a.fill(0)
    drawPlayer(g,p,s.teams[0],34,ball)
    return hash(g)
  }
  const directions=Array.from({length:8},(_,i)=>{
    p.face={x:Math.cos(i*Math.PI/4),y:Math.sin(i*Math.PI/4)}
    return paint()
  })
  assert.equal(new Set(directions).size,directions.length)
  const poses:Pose[]=['idle','knee','kick','header','bobble','spens','clamp','block','miss','land','celebrate']
  p.face={x:0,y:1}
  const actions=poses.map(pose=>{p.pose=pose;return paint()})
  assert.equal(new Set(actions).size,poses.length)
})

test('the clean receiver signals with one arm and withdraws it before a header',()=>{
  const s=featured().frames.find(f=>f.ready)!
  const p=s.players[s.target!],a=projectWorld(p.p)
  const r=rig(p,s.tick,s.ball,undefined,true)
  assert.equal(r.arms.filter(arm=>arm.palm.z>r.head.z).length,1)
  const close={...s.ball,p:bodyPoint(p,'head')}
  assert.deepEqual(rig(p,s.tick,close,undefined,true).arms,rig(p,s.tick,close).arms)
  const g=new Pixels(),clean={...options,training:false,showMarkers:false}
  renderPixels(g,s,clean)
  const before=g.a.slice()
  renderPixels(g,{...s,ready:false},clean)
  let changed=0
  for(let i=0;i<before.length;i++)if(g.a[i]!==before[i]){
    assert.ok(Math.abs(i%g.w-a.x)<55&&Math.abs(Math.floor(i/g.w)-a.y)<130)
    changed++
  }
  assert.ok(changed>40)
})

test('edge recovery shows recorded mat or yard soles only in training and replay',()=>{
  const game=createLesson(5)
  for(let i=0;i<120&&!game.contacts.some(c=>c.action==='save');i++)
    stepGame(game,[{...neutral(),redirect:true},neutral()])
  const s=structuredClone(snapshot(game))
  const save=s.contacts.find(c=>c.action==='save')
  assert.ok(save?.launch&&save.launch.every(f=>f.surface==='mat'))
  const g=new Pixels()
  const paint=(training:boolean,replay:boolean)=>{
    renderPixels(g,s,{...options,training,replay})
    return hash(g)
  }
  const match=paint(false,false),mat=paint(false,true)
  assert.notEqual(mat,match)
  assert.equal(paint(true,false),mat)
  for(const foot of save.launch)foot.surface='ground'
  assert.notEqual(paint(false,true),mat)
  assert.equal(paint(false,false),match)
  s.tick+=90
  assert.equal(paint(false,true),paint(false,false))
})

test('the free-throw flick stays on the shoe from compression to release',()=>{
  const g=createLesson(6),p=g.players[0]
  let released=false
  for(let i=0;i<120;i++){
    stepGame(g,[{...neutral(),redirect:i<66,mod:true},neutral()])
    const hit=g.contacts.find(c=>c.player===p.id&&c.part==='foot')
    const r=rig(p,g.tick,g.ball,hit)
    const feet=projectWorld(p.p),ball=projectWorld(g.ball.p)
    const offset=(at:Vec)=>{
      const q=r.project(at)
      return {x:feet.x+q.x-ball.x,y:feet.y+q.y-ball.y}
    }
    const toe=offset(r.legs[1].toe)
    assert.ok(Math.abs(toe.x)<6&&toe.y>5&&toe.y<12)
    assert.ok(r.arms.every(a=>offset(a.palm).y< -24))
    if(hit){
      for(let j=0;j<11;j++)stepGame(g)
      const follow=rig(p,g.tick,g.ball,hit)
      assert.ok(follow.legs[1].toe.z>2&&follow.legs[0].toe.z<1)
      released=true
      break
    }
  }
  assert.ok(released)
})

test('a Spens grip survives landing and both shoes extend together after release',()=>{
  const g=createLesson(3),p=g.players[0]
  let landed=false
  for(let i=0;i<150;i++){
    stepGame(g,[{...neutral(),redirect:true,mod:true},neutral()])
    if(g.ball.holder!==p.id||p.pose!=='clamp')continue
    const r=rig(p,g.tick,g.ball)
    assert.ok(r.legs.every(l=>Math.abs(l.knee.z+p.p.z-g.ball.p.z)<.2&&l.toe.y<.6))
    if(p.grounded)landed=true
    if(landed&&p.p.z>1)break
  }
  assert.ok(landed)
  stepGame(g)
  const hit=g.contacts.find(c=>c.action==='spens')
  assert.ok(hit)
  assert.ok(rig(p,g.tick,g.ball,hit).legs.every(l=>l.toe.y<.6))
  for(let j=0;j<11;j++)stepGame(g)
  assert.ok(rig(p,g.tick,g.ball,hit).legs.every(l=>l.toe.y>2&&l.toe.z>2))
})

test('Web canvas bridge writes one full native bitmap and reuses storage',()=>{
  let writes=0,allocations=0
  const data=new Uint8ClampedArray(640*480*4)
  const ctx={
    createImageData(w:number,h:number){allocations++;assert.deepEqual([w,h],[640,480]);return {data}},
    putImageData(obj:{data:Uint8ClampedArray},x:number,y:number){
      writes++;assert.equal(obj.data,data);assert.equal(x+y,0)
    },
  } as unknown as CanvasRenderingContext2D
  const s=openingFixture()
  renderScene(ctx,s,options)
  s.tick=50
  renderScene(ctx,s,options)
  assert.equal(writes,2);assert.equal(allocations,1)
})
