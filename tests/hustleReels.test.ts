import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { hustlePlays, hustleReel, stepHustle } from '../src/game/hustleReels.ts'
import { gatherBall, reception } from '../src/art/reception.ts'
import { projectWorld } from '../src/art/projection.ts'
import { renderPixels } from '../src/art/scene.ts'
import { Pixels } from '../src/art/pixels.ts'
import { minus, norm, plus, rig, times } from '../src/art/rig.ts'
import { ballAt, playerAt } from '../src/fixture.ts'
import { vec } from '../src/shared.ts'
import type { Snapshot } from '../src/shared.ts'

function draw(s:Snapshot){
  const pixels=new Pixels()
  renderPixels(pixels,s,{training:false,debug:false,replay:true,showMarkers:false})
  return crc32(new Uint8Array(pixels.a.buffer))
}

test('the booth can seek every contact, including a catch on an odd tick, and replay identical pixels',()=>{
  assert.equal(hustlePlays.length,9)
  for(const [i,p] of hustlePlays.entries()){
    const {anchor,frames}=hustleReel(i,0)
    assert.equal(anchor.tick,p.tick)
    assert.equal(frames[0].tick,p.tick-p.lead)
    assert.equal(frames.at(-1)!.tick,frames[0].tick+64)
    assert.ok(anchor.players[p.player].active)
    const saved=structuredClone(anchor),hash=draw(anchor)
    let time=0
    for(const frame of frames){
      assert.equal(hustleReel(i,time).frame.tick,frame.tick)
      time=stepHustle(i,time,1)
    }
    assert.equal(hustleReel(i,287).frame,frames.at(-1))
    assert.equal(hustleReel(i,288).frame,frames[0])
    draw(frames.at(-1)!)
    for(const frame of frames.slice().reverse()){
      assert.equal(hustleReel(i,time).frame.tick,frame.tick)
      time=stepHustle(i,time,-1)
    }
    assert.equal(draw(hustleReel(i,p.lead*4).frame),hash)
    assert.deepEqual(anchor,saved)
  }
})

test('the featured blocks and catches prepare before contact and meet the ball with the indicated hand count',()=>{
  for(const i of [0,1,4,5]){
    const {play,anchor:s,frames}=hustleReel(i,0)
    const id=play.player,p={...s.players[id],face:s.renderFacing![id]}
    const hit=s.contacts.find(c=>c.tick===s.tick&&c.player===id&&c.part==='hands')!
    assert.equal(hit.action,i<2?'block':i===4?'steal':'catch')
    const approach=frames.filter(f=>f.tick<s.tick).at(-1)!.hustle![id]!
    assert.equal(approach.kind,i<2?'block':'catch')
    assert.ok(approach.amount>.6)
    const b=gatherBall(s),r=rig(p,s.tick,b,hit,false,s.windup?.[id],{hustle:s.hustle?.[id]})
    const base=projectWorld(p.p),spot=projectWorld(b.p)
    const distance=(joint:typeof p.p)=>{
      const q=r.project(joint)
      return Math.hypot(base.x+q.x-spot.x,base.y+q.y-spot.y)
    }
    const close=r.arms.filter(a=>{
      const finger=plus(a.palm,times(norm(minus(a.palm,a.elbow)),.28*a.open))
      return Math.min(distance(a.palm),distance(finger))<8
    })
    assert.equal(close.length,i===0?2:1)
  }
})

test('the interception clip shows the header and block before the defender secures possession',()=>{
  const {anchor,frames,play}=hustleReel(4,0)
  const contacts=frames.flatMap(s=>s.contacts.filter(c=>c.tick===s.tick&&c.tick<=anchor.tick))
  const touches=contacts.filter(c=>c.kind==='touch'||c.kind==='catch')
  assert.deepEqual(touches.map(c=>c.action),['header','block','steal'])
  assert.equal(touches[2].player,play.player)
  assert.notEqual(frames[0].possession,anchor.possession)
  assert.equal(anchor.possession,anchor.players[play.player].team)
  assert.equal(anchor.ball.holder,play.player)
})

test('a tough gather starts at the swept contact, cushions once and hands off at the normal carry point',()=>{
  for(const i of [4,5]){
    const {anchor:s,frames,play}=hustleReel(i,0)
    const hit=s.contacts.find(c=>c.tick===s.tick&&c.kind==='catch')!
    const ball=structuredClone(s.ball)
    assert.equal(ball.holder,play.player)
    assert.deepEqual(gatherBall(s).p,hit.p)
    const mid=frames.find(f=>f.tick>=s.tick+5)!
    const t=(mid.tick-s.tick)/10,w=t*t*(3-2*t)
    const height=hit.p.z+(mid.ball.p.z-hit.p.z)*w
    assert.ok(gatherBall(mid).p.z>height+.2)
    const end=frames.find(f=>f.tick>=s.tick+10)!
    assert.equal(gatherBall(end),end.ball)
    const released=frames.find(f=>f.tick>s.tick&&f.ball.holder==null)!
    assert.equal(gatherBall(released),released.ball)
    assert.equal(gatherBall({...s,stopped:1}),s.ball)
    assert.deepEqual(s.ball,ball)
  }
})

test('a receiver turns back to hook a crossing ball and reaches high or low according to its path',()=>{
  const p=playerAt(0,0,0)
  const take=(x:number,y:number,z:number)=>reception(p,0,ballAt(x,y,z),undefined,v=>v,
    {kind:'catch',amount:1,age:2})!
  const left=take(-1.6,-.6,4),right=take(1.6,-.6,4)
  assert.ok(left.twist<-.5&&right.twist>.5)
  assert.ok(left.hands[0].y<0&&left.hands[1].y>0)
  assert.ok(right.hands[1].y<0&&right.hands[0].y>0)
  const high=take(.25,1,5.8),low=take(.25,1,1.4)
  assert.ok(low.drop>high.drop+.6)
  assert.ok(high.hands.every(h=>h.z>5.3))
  assert.ok(low.hands[1].z<1.6)
  const scoop=take(.25,1,.35)
  assert.ok(scoop.hands[1].z<.7&&scoop.lean>low.lean+.3&&scoop.drop>low.drop+.25)
  assert.equal(reception(p,0,ballAt(0,1,3.5,1),undefined,()=>vec(),{kind:'catch',amount:1,age:2}),undefined)
})

test('the edge save, missed slide, collision and fake all reflect recorded play',()=>{
  const save=hustleReel(2,0),slide=hustleReel(3,0),check=hustleReel(6,0),fake=hustleReel(7,0)
  assert.ok(save.anchor.contacts.some(c=>c.tick===save.play.tick&&c.action==='save'&&c.part==='knee'))
  assert.equal(slide.anchor.hustle![slide.play.player]?.kind,'retrieve')
  assert.equal(slide.anchor.ball.holder,null)
  assert.ok(check.anchor.contacts.some(c=>c.tick===check.play.tick&&c.kind==='collision'&&c.other===check.play.player))
  const id=fake.play.player
  assert.equal(fake.anchor.hustle![id]?.kind,'fake')
  assert.equal(fake.anchor.windup![fake.anchor.ball.holder!]?.kind,'charge')
  assert.ok(fake.frames.some(s=>s.contacts.some(c=>c.tick===s.tick&&c.action==='pass')))
  assert.ok(fake.frames.every(s=>!s.contacts.some(c=>c.tick===s.tick&&c.action==='block')))
  assert.notEqual(fake.frames.at(-1)!.hustle![id]?.kind,'fake')
})
