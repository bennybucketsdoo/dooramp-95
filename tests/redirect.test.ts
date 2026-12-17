import assert from 'node:assert/strict'
import { test } from 'node:test'
import { redirect } from '../src/art/redirect.ts'
import type { RedirectKind } from '../src/art/redirect.ts'
import { ballAt, playerAt } from '../src/fixture.ts'
import { vec } from '../src/shared.ts'
import type { Contact, Vec } from '../src/shared.ts'

const local=(v:Vec)=>v
const cases=[
  ['header','head',vec(.07,1.3,5.61),37],
  ['tip','hands',vec(.04,1.85,5.88),27],
  ['knee','knee',vec(-.05,.67,2.52),33],
  ['rear','rear',vec(-.17,-1.15,2.77),40],
] as const

function fixture(kind:RedirectKind) {
  const [,part,point,duration]=cases.find(row=>row[0]===kind)!
  const p=playerAt(0,0,0),ball=ballAt(point.x,point.y,point.z)
  p.grounded=false
  p.p.z=1.6
  p.pose='rise'
  const hit:Contact={tick:100,player:p.id,kind:'touch',part,
    action:kind==='knee'?'pop':kind,p:{...point},before:vec(0,-9,-3),after:vec(0,22,1)}
  function wind(amount:number){
    p.pose='rise'
    const r=redirect(p,99,ball,undefined,local,{kind,amount})
    assert.ok(r)
    return r
  }
  function strike(age:number){
    p.pose=kind==='tip'?'shoot':kind
    p.poseAge=age+1
    p.poseTicks=duration
    const r=redirect(p,hit.tick+age,ball,hit,local)
    assert.ok(r)
    return r
  }
  return {p,point,ball,hit,duration,wind,strike}
}

test('queued redirects meet the contact pose and release all weights by recovery',()=>{
  for(const [kind] of cases){
    const {wind,strike,duration,ball}=fixture(kind)
    const ready=wind(1),impact=strike(0),follow=strike(10)
    assert.ok(Math.abs(ready.lean-impact.lean)<1e-8,kind)
    assert.deepEqual(ready.hands,impact.hands)
    assert.equal(impact.style,0)
    assert.notDeepEqual(follow.hands,impact.hands)
    const end=strike(duration-1)
    assert.equal(end.handWeight,0)
    assert.deepEqual(end.legWeight,[0,0])
    assert.ok(!end.headWeight&&!end.kneeWeight&&!end.style&&!end.lean&&!end.shift)
    ball.p=vec(8,11,4)
    assert.deepEqual(strike(10),follow,'rewinding uses the original touch')
  }
})

test('a header coils, meets the forehead and follows through with hands clear',()=>{
  const {wind,strike,point,hit}=fixture('header')
  assert.ok(wind(.55).lean<0)
  const at=strike(0)
  assert.ok(at.head && at.headWeight===1 && at.head.y>0)
  assert.ok(Math.hypot(point.y-at.head.y,point.z-at.head.z)<.69)
  assert.ok(at.hands.every(p=>p.y<0 && p.z<4))
  const drive=strike(10)
  assert.ok(drive.lean>at.lean)
  hit.action='pop'
  assert.ok(strike(10).lean<drive.lean)
})

test('a hand tip extends only one hand and a normal shot keeps its own animation',()=>{
  const {p,ball,hit,point,strike}=fixture('tip')
  const [guide,palm]=strike(0).hands
  assert.ok(guide.z<4 && guide.y<0)
  assert.ok(Math.hypot(palm.x-point.x,palm.y-point.y,palm.z-point.z)<.35)
  assert.ok(strike(8).hands[1].z<palm.z)
  assert.equal(redirect(p,100,ball,{...hit,kind:'release',action:'shot'},local),undefined)
})

test('a knee pop preserves the standing leg and a rear redirect tracks hip height',()=>{
  const knee=fixture('knee')
  knee.p.grounded=true
  const at=knee.strike(0)
  assert.equal(at.legWeight[0],0)
  assert.equal(at.legWeight[1],1)
  assert.ok(at.knee && at.knee.z<knee.point.z && at.knee.z>knee.point.z-.5)
  assert.ok(knee.strike(9).knee!.z>at.knee.z)
  const rear=fixture('rear')
  rear.p.grounded=true
  const low=rear.strike(0)
  rear.hit.p.z+=.54
  const high=rear.strike(0)
  assert.ok(low.drop>high.drop && low.shift<-.5 && low.lean>.75)
  assert.ok(low.hands.every(v=>v.y>1.5))
  assert.deepEqual(low.legWeight,[0,0])
})

test('a queued header survives a bump but yields to a block or possession',()=>{
  const {p,ball}=fixture('header')
  const cue={kind:'header',amount:.5} as const
  assert.equal(redirect(p,42,ball,undefined,local),undefined)
  assert.equal(redirect(p,42,{...ball,holder:0},undefined,local,cue),undefined)
  p.pose='bump'
  assert.ok(redirect(p,42,ball,undefined,local,cue)?.head)
  p.pose='block'
  assert.equal(redirect(p,42,ball,undefined,local,cue),undefined)
})
