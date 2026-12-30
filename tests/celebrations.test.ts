import assert from 'node:assert/strict'
import { teamCelebrations } from '../src/art/teamCelebrations.ts'
import { test } from 'node:test'
import { celebration } from '../src/art/celebrations.ts'
import type { StageMove } from '../src/art/celebrations.ts'

test('the Bobblers strain twice, lift the same wide boulder and roll it along the ground',()=>{
  const poses=[.21,.255,.31,.51,.745,.88].map(t=>celebration('boulder',t))
  const [dig,strain,brace,hold,roll,push]=poses
  assert.ok(dig.drop>1.2 && brace.drop>strain.drop+.1)
  assert.ok(hold.drop<.12 && hold.lean<0)
  for(const pose of poses){
    assert.deepEqual(pose.legs,dig.legs)
    assert.ok(pose.hands[1].x-pose.hands[0].x>=1.6)
  }
  for(const i of [0,1]){
    assert.ok(dig.hands[i].z<.75 && hold.hands[i].z>3)
    assert.ok(roll.hands[i].z<.75 && roll.hands[i].y>dig.hands[i].y)
    assert.ok(push.hands[i].y>roll.hands[i].y+.9)
  }
})

test('Mouse Ears keeps both palms beside the temples throughout the bounce',()=>{
  const poses=Array.from({length:71},(_,i)=>celebration('ears',.16+i/100))
  for(const p of poses){
    const z=2.62-p.drop+Math.sqrt(1.63**2-p.lean**2)+.79
    assert.equal(p.open,1)
    for(const [i,v] of p.hands.entries()){
      const signedDistance=(2*i-1)*(v.x-.95*p.tilt)
      assert.ok(signedDistance>.48 && signedDistance<.58)
      assert.ok(v.z>z && v.z<z+.31)
    }
    assert.deepEqual(p.legs,poses[0].legs)
  }
  assert.ok(poses[18].drop>poses[0].drop+.25)
  assert.ok(poses[18].tilt*poses[53].tilt<0)
})

test('the Double Pump lifts both knees twice in one jump with the hands together',()=>{
  const move=(t:number)=>celebration('doublePump',t)
  const [first,mid,second]=[.3625,.505,.6475].map(move)
  assert.ok(move(.135).drop>.5 && move(.87).drop>.5)
  assert.ok(mid.lift>1.3 && mid.lift>first.lift && mid.lift>second.lift)
  for(const pose of [first,mid,second]){
    const span=pose.legs[1].x-pose.legs[0].x
    assert.ok(span>=1.9&&span<=2.3)
    assert.ok(pose.legs.every(ankle=>ankle.z<=1.4))
    assert.ok(pose.hands.every(h=>Math.abs(h.x)<.11 && h.z<2.5))
  }
  for(const i of [0,1]){
    assert.ok(first.legs[i].z+first.lift>mid.legs[i].z+mid.lift+.48)
    assert.ok(second.legs[i].z+second.lift>mid.legs[i].z+mid.lift+.48)
    assert.deepEqual(move(.22).legs[i],move(.79).legs[i])
  }
  for(let tick=29;tick<98;tick++){
    const t=tick/125,dt=1/125
    assert.ok(move(t-dt).lift+move(t+dt).lift<2*move(t).lift)
  }
})

test('teammates meet open hands at the same height through the high-five contact',()=>{
  for(const t of [.46,.50,.54]){
    const a=celebration('five',t),b=celebration('five',t,-1)
    assert.equal(a.open*b.open,1)
    const [right,left]=[a.hands[1],b.hands[0]]
    assert.ok(right.z>5.4 && right.x>1.8)
    assert.deepEqual(right,{...left,x:-left.x})
  }
})

test('the outstretched arms close into a double flex',()=>{
  const wide=celebration('spread',.3),flex=celebration('spread',.78)
  assert.equal(wide.open,1)
  assert.equal(flex.open,0)
  for(const i of [0,1]){
    assert.ok(Math.abs(wide.hands[i].x)>2.2)
    assert.ok(Math.abs(flex.hands[i].x)<1.1&&flex.hands[i].z>5.2)
  }
})

test('every full celebration can be posed within the existing arm and leg lengths',()=>{
  const moves:StageMove[]=[...teamCelebrations.map(([kind])=>kind),'boulder','ears','doublePump','pump','spread','point','doublePoint','cool','five','vatos','fnphtw','chairToss','duck','babyOil']
  for(const kind of moves){
    assert.equal(celebration(kind,0).weight,0)
    assert.equal(celebration(kind,1).weight,0)
    for(const side of [-1,1])for(let tick=0;tick<=125;tick++){
      const p=celebration(kind,tick/125,side)
      const hip=2.62-p.drop,chest=hip+Math.sqrt(1.63**2-p.lean**2)
      for(const [i,h] of p.hands.entries()){
        const s=2*i-1,a=p.legs[i]
        const arm=Math.hypot(h.x-.35*p.tilt-.565*s,h.y-p.shift-p.lean-s*p.twist,
          h.z-chest+.05-s*p.tilt)
        const leg=Math.hypot(a.x-.241*s,a.y-p.shift+.7*s*p.twist,a.z-hip)
        assert.ok(arm<=2*.94 && leg<=2*1.24,kind+' at tick '+tick)
        assert.ok(a.z>=.22 && p.lift>=0)
        if(!p.lift)assert.equal(a.z,.22)
      }
    }
  }
})
