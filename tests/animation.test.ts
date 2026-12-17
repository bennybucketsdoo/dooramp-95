import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { Pixels } from '../src/art/pixels.ts'
import { projectWorld, renderPixels } from '../src/art/scene.ts'
import { SZ } from '../src/art/projection.ts'
import { rig } from '../src/art/rig.ts'
import { ballAt, playerAt } from '../src/fixture.ts'
import { frame } from '../src/game/model.ts'
import { featuredGame, Replay } from '../src/game/replay.ts'
import { bodyPoint, stepPlayers } from '../src/physics/index.ts'
import { COURT } from '../src/preset.ts'
import type { Snapshot } from '../src/shared.ts'

function image(s:Snapshot){
  const g=new Pixels()
  renderPixels(g,s,{training:false,debug:false,replay:true,showMarkers:false})
  return crc32(new Uint8Array(g.a.buffer))
}

test('a reversal turns across live ticks and survives seeking without changing aim',()=>{
  const g=featuredGame(),tape=new Replay(),p=g.players[2]
  p.pose='run';p.face={x:0,y:1}
  tape.record(g)
  p.face={x:0,y:-1}
  let y=1
  for(let i=1;i<=16;i++){
    g.tick++
    tape.record(g)
    const visual=tape.present(frame(g)).renderFacing![p.id]
    assert.ok(visual.y<y)
    assert.ok(Math.abs(Math.hypot(visual.x,visual.y)-1)<1e-8)
    assert.deepEqual(p.face,{x:0,y:-1})
    if(i%2===0)assert.deepEqual(tape.frames.at(-1)?.renderFacing?.[p.id],visual)
    y=visual.y
  }
  assert.equal(y,-1)
  const cut=tape.frames.find(s=>s.tick===8)!
  const pixels=image(cut)
  assert.notEqual(image({...cut,renderFacing:undefined}),pixels)
  image(tape.frames.at(-1)!)
  tape.reset()
  assert.equal(image(cut),pixels)
  p.face={x:1,y:0};g.tick++
  tape.record(g)
  assert.deepEqual(tape.present(frame(g)).renderFacing?.[p.id],p.face)
})

test('actions, ball control, restarts and discontinuities take precedence over a turn',()=>{
  for(const reason of ['action','hold','restart','skip']){
    const g=featuredGame(),tape=new Replay(),p=g.players[2]
    p.pose='idle';p.face={x:0,y:1}
    tape.record(g)
    g.tick=reason==='skip'?7:1
    p.face={x:1,y:0}
    if(reason==='action')p.pose='block'
    if(reason==='hold')g.ball.holder=p.id
    if(reason==='restart')g.start=g.tick
    tape.record(g)
    assert.deepEqual(tape.present(frame(g)).renderFacing?.[p.id],p.face,reason)
  }
})

test('the ankles stay on both physical footprints as the shoulders turn on a loaded mat',()=>{
  const p=playerAt(0,0,0),ball=ballAt(4,3,2)
  p.grounded=false;p.v.z=-COURT.pump
  for(let tick=0;tick<=COURT.compressionTicks;tick++){
    const a=.08*tick
    stepPlayers([p],[{x:0,y:0,face:{x:Math.sin(a),y:Math.cos(a)},pump:true}],tick)
    const r=rig(p,tick,ball),o=projectWorld(p.p)
    for(const i of [0,1]){
      const ankle=r.project(r.legs[i].ankle)
      const sole=projectWorld({...(p.grounded?p.feet:p.launch)[i],z:p.p.z})
      assert.ok(Math.abs(o.x+ankle.x-sole.x)<1e-6)
      assert.ok(Math.abs(o.y+ankle.y+.22*SZ-sole.y)<1e-6)
    }
  }
  assert.equal(p.launchTick,COURT.compressionTicks)
})

test('a half turn on planted feet keeps the knees and shoes on their own sides at lift-off',()=>{
  const p=playerAt(0,0,0),ball=ballAt(4,3,2)
  p.grounded=false;p.v.z=-COURT.launch
  for(let tick=0;tick<=COURT.compressionTicks+7;tick++){
    const a=Math.PI*Math.min(1,tick/COURT.compressionTicks)
    stepPlayers([p],[{x:0,y:0,face:{x:Math.sin(a),y:Math.cos(a)}}],tick)
    const [left,right]=rig(p,tick,ball).legs
    assert.ok(left.knee.x<right.knee.x && left.ankle.x<=right.ankle.x,`turn at tick ${tick}`)
    assert.ok(Math.hypot(right.ankle.x-left.ankle.x,right.ankle.y-left.ankle.y)>.6)
  }
})

test('hands bracket the held ball throughout a pumped jump and landing',()=>{
  const p=playerAt(0,0,0),ball=ballAt(0,0,0,p.id)
  p.pose='hold'
  for(let tick=1;tick<130;tick++){
    const a=tick*.041
    stepPlayers([p],[{x:0,y:0,pump:tick<10,face:{x:Math.sin(a),y:Math.cos(a)}}],tick)
    ball.p=bodyPoint(p,'hands')
    const r=rig(p,tick,ball),o=projectWorld(p.p),target=projectWorld(ball.p)
    const [l,h]=r.arms.map(arm=>r.project(arm.palm))
    assert.ok(Math.abs(o.x+(l.x+h.x)*.5-target.x)<1.1)
    assert.ok(Math.abs(o.y+(l.y+h.y)*.5-target.y)<1.6)
  }
  assert.ok(p.landTick>100)
})
