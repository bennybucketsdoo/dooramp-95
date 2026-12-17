import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dive } from '../src/art/dives.ts'
import { projectWorld } from '../src/art/projection.ts'
import { rig } from '../src/art/rig.ts'
import { ballAt, playerAt } from '../src/fixture.ts'
import { Replay } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { createLesson } from '../src/practice/index.ts'
import { neutral, vec } from '../src/shared.ts'
import type { Contact, Vec } from '../src/shared.ts'

const local=(v:Vec)=>v
const retrieve=(age:number,amount=1)=>({kind:'retrieve' as const,amount,age})

test('an edge save meets the recorded ball with a knee, instep or forehead',()=>{
  for(const part of ['knee','foot','head']){
    const g=createLesson(5),tape=new Replay()
    // Vary the feed height for a header and let it fall before kicking.
    // All three touches pass through the ordinary simulation and referee.
    const high=part==='head'
    if(high)g.ball.p.z=6.7
    let hit:Contact|undefined
    for(let i=0;i<80&&!hit;i++){
      const input={...neutral(),redirect:part!=='foot'||i>=28}
      if(high)Object.assign(input,{x:1,y:-1,pump:i===0,mod:i<17})
      stepGame(g,[input,neutral()])
      tape.record(g)
      hit=g.contacts.find(c=>c.action==='save')
    }
    assert.ok(hit)
    assert.equal(hit.part,part)
    const s=tape.frames.at(-1)!,p=s.players[0]
    assert.equal(s.tick,hit.tick)
    const frozen=structuredClone(s)
    const pose=rig(p,s.tick,s.ball,hit)
    const at=projectWorld(hit.p),origin=projectWorld(p.p)
    const dist=(v:Vec)=>{
      const q=pose.project(v)
      return Math.hypot(origin.x+q.x-at.x,origin.y+q.y-at.y)
    }
    const contact=part==='head'?pose.head:part==='knee'?pose.legs[1].knee:pose.legs[1].toe
    assert.ok(dist(contact)<10,part+' too far from the ball')
    assert.ok(pose.arms.every(a=>dist(a.palm)>12))
    assert.deepEqual(s,frozen)
  }
})

test('a missed loose-ball slide extends low, braces and tucks a foot to stand again',()=>{
  const p=playerAt(0,0,0),ball=ballAt(.18,2.51,.58)
  p.pose='run';p.v=vec(0,7)
  const move=(age:number,amount=1)=>dive(p,100+age,ball,undefined,local,retrieve(age,amount))
  const load=move(0,.45)!,extend=move(0)!,brace=move(10)!,rise=move(20)!
  assert.ok(extend.drop>1.7&&load.drop<extend.drop*.5)
  assert.ok(extend.hands[1].y>2&&extend.hands[1].z<.7)
  assert.ok(extend.legs![0].y< -2)
  assert.ok(brace.hands.every(h=>h.z<.4))
  assert.ok(rise.legs![1].y>.45&&rise.hands[0].z>.8)
  assert.ok(rise.lean<brace.lean&&rise.drop<brace.drop)
  assert.ok(move(29)!.handWeight<.01)
  assert.equal(move(30),undefined)
})

test('another player picking up the ball leaves a slide recovering on the mat',()=>{
  const p=playerAt(0,0,0),ball=ballAt(0,1.8,3.8)
  p.pose='land';ball.holder=1
  const move=(age:number)=>rig(p,100+age,ball,undefined,false,undefined,{hustle:retrieve(age)})
  assert.equal(dive(p,100,ball,undefined,local,retrieve(0)),undefined)
  const low=move(4)
  assert.ok(low.hip.z<.85)
  assert.ok(low.arms.every(a=>a.palm.z<.4))
  assert.ok(low.legs.every(l=>l.knee.z>0&&l.toe.z>0))
  ball.p=vec(4,4,5)
  assert.deepEqual(move(4).arms,low.arms)
  assert.ok(move(21).hip.z>low.hip.z+.8)
  assert.deepEqual(move(30).hip,rig(p,130,ball).hip)
})

test('the save follows the touched ball for one impulse, leaving the rebound independent',()=>{
  const p=playerAt(0,0,0),ball=ballAt(.14,1.65,2.02)
  p.pose='dive';p.poseTicks=42;p.grounded=false;p.p.z=1.2
  const hit:Contact={player:0,tick:100,kind:'touch',action:'save',part:'knee',
    p:{...ball.p},before:vec(0,2,-9),after:vec(0,-11,14)}
  const move=(age:number)=>dive(p,100+age,ball,hit,local)
  const meet=move(0)!,sweep=move(10)!
  assert.ok(sweep.knee!.z>meet.knee!.z+.55)
  assert.ok(sweep.legs![0].y<meet.legs![0].y)
  ball.p=vec(-6,-5,8)
  assert.deepEqual(move(10),sweep)
  assert.ok(move(40)!.kneeWeight!<.01)
  assert.equal(move(41),undefined)
})

test('a dive cannot replace a secured ball, a shot, a normal redirect or a catch',()=>{
  const p=playerAt(0,0,0),ball=ballAt(0,1.52,1.28)
  const hit:Contact={player:0,tick:10,kind:'touch',action:'kick',part:'foot',
    p:ball.p,before:vec(0,4,-6),after:vec(0,11,8)}
  for(const pose of ['shoot','pass','catch','clamp','spens','kick','knee','header'] as const){
    p.pose=pose
    assert.equal(dive(p,10,ball,hit,local,retrieve(0)),undefined)
  }
  p.pose='kick';hit.action='save'
  assert.equal(dive(p,9,ball,hit,local),undefined)
  assert.equal(dive(p,10,ball,{...hit,player:1},local),undefined)
  ball.holder=0
  assert.equal(dive(p,10,ball,hit,local),undefined)
  p.pose='run'
  assert.equal(dive(p,10,ball,undefined,local,retrieve(5)),undefined)
})
