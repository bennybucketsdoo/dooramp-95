import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projectWorld } from '../src/art/projection.ts'
import { rig } from '../src/art/rig.ts'
import { buildReaches } from '../src/game/contacts.ts'
import { defaultSetup, place } from '../src/game/flow.ts'
import { hustleReel } from '../src/game/hustleReels.ts'
import { stepGame } from '../src/game/step.ts'
import { createLesson } from '../src/practice/index.ts'
import { COURT } from '../src/preset.ts'
import { vec } from '../src/shared.ts'
import type { Snapshot } from '../src/shared.ts'

function feed(home=2) {
  const g=createLesson(5,{...defaultSetup,home,lineups:[[1,0],[0,1]]})
  g.ball.p.z=.92
  return g
}

test('both Eli rosters automatically return a loose edge ball with a legal foot save',()=>{
  for(const home of [2,6]){
    const g=feed(home),p=g.players[0],start={...g.ball.p}
    assert.equal(p.name,'Eli Huntsman')
    stepGame(g)
    const touch=g.contacts.find(c=>c.huntsman)
    assert.ok(touch)
    assert.equal(touch.action,'save')
    assert.equal(touch.part,'foot')
    assert.ok(touch.feet?.some(f=>f.surface==='mat'))
    assert.ok(Math.hypot(touch.p.x-start.x,touch.p.y-start.y,touch.p.z-start.z)<.06)
    assert.equal(g.ball.holder,null)
    assert.equal(g.note,'THE HUNTSMAN')
    for(let i=0;i<12;i++)stepGame(g)
    assert.ok(g.recent.some(c=>c.kind==='return'))
    assert.equal(g.recent.filter(c=>c.action==='save').length,1)
    assert.equal(g.ref.status,'live')
    assert.equal(g.ref.penalty,null)
  }
})

test('a special cannot claim another player, a shot, a pass, a dead ball or a manual catch',()=>{
  const other=feed(0)
  stepGame(other)
  assert.ok(!other.contacts.some(c=>c.action==='save'))
  for(const mode of ['inside','far','rising','inbound','dead','outside','pass','shot','catch','lock','airborne']){
    const g=feed()
    if(mode==='inside')g.ball.p.x=COURT.ring-.1
    if(mode==='far')g.ball.p.x=COURT.ring+1.6
    if(mode==='airborne')g.players[0].grounded=false
    if(mode==='rising')g.ball.v.z=2
    if(mode==='inbound')g.ref.inbound=true
    if(mode==='dead')g.ref.status='dead'
    if(mode==='outside')place(g.players[0],8.5,.2)
    if(mode==='pass')g.pass={from:2,to:3,arrive:g.tick+12,tick:g.tick,aim:vec(),redirect:false}
    if(mode==='shot')Object.assign(g.ref,{shot:{player:2,team:1,tick:g.tick}})
    if(mode==='catch')g.agents[0].current.toss=true
    if(mode==='lock')g.ball.locks=[g.tick+5]
    assert.ok(!buildReaches(g).some(r=>r.player===0&&r.action==='save'),mode)
  }
})

test('a close miss still has to intersect the extended shoe',()=>{
  const g=feed()
  g.ball.p.x=g.players[0].p.x+2.3
  assert.ok(buildReaches(g).some(r=>r.action==='save'))
  for(let i=0;i<22;i++)stepGame(g)
  assert.ok(!g.recent.some(c=>c.action==='save'))
  assert.ok(g.recent.some(c=>c.surface==='ground'))
})

test('The Huntsman reel plants a shallow lateral split, contacts the ball and recovers',()=>{
  const {anchor,frames,play}=hustleReel(8,0)
  assert.equal(play.title,'THE HUNTSMAN')
  const touch=anchor.contacts.find(c=>c.huntsman)
  assert.ok(touch&&touch.feet?.every(f=>f.surface==='mat'))
  const pose=(s:Snapshot)=>rig({...s.players[0],face:s.renderFacing![0]},s.tick,s.ball,
    s.contacts.find(c=>c.huntsman),false,s.windup?.[0],{hustle:s.hustle?.[0]})
  const body=pose(anchor),[a,b]=body.legs
  assert.ok(body.hip.z>1.15&&body.hip.z<1.5)
  for(const f of frames.filter(f=>f.tick>=touch.tick-1&&f.tick<=touch.tick+5)){
    const {arms}=pose(f)
    assert.ok(f.players[0].grounded)
    assert.ok(arms[0].palm.x<0&&arms[1].palm.x>0)
    for(const {palm,shoulder,plant} of arms){
      assert.ok(plant>.97&&palm.z>.09&&palm.z<.18)
      assert.ok(palm.y>1&&Math.abs(palm.x)<.9)
      assert.ok(Math.hypot(shoulder.x-palm.x,shoulder.y-palm.y,shoulder.z-palm.z)<=1.881)
    }
  }
  assert.ok(a.ankle.x< -1.6&&b.ankle.x>1.6)
  assert.ok(Math.abs(a.ankle.y-b.ankle.y)<.2)
  const origin=projectWorld(anchor.players[0].p),ball=projectWorld(anchor.ball.p)
  const toe=body.project(a.toe)
  assert.ok(Math.hypot(origin.x+toe.x-ball.x,origin.y+toe.y-ball.y)<10)
  const before=pose(frames.find(s=>s.tick===touch.tick-1)!)
  assert.ok(Math.abs(before.legs[0].ankle.z-a.ankle.z)<.2)
  const recovered=pose(frames.at(-1)!)
  assert.ok(recovered.hip.z>2.2&&recovered.arms.every(a=>a.palm.z>1&&a.plant===0))
})
