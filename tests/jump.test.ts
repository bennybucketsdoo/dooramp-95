import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jumpPose } from '../src/art/jump.ts'
import { playerAt } from '../src/fixture.ts'
import { stepPlayers } from '../src/physics/index.ts'
import { COURT, HZ } from '../src/preset.ts'
import type { Player } from '../src/shared.ts'

function pose(p:Player,tick:number){
  const result=jumpPose(p,tick)
  assert.ok(result)
  return result
}

test('compression loads the arms and straightens the legs without sliding the soles',()=>{
  const p=playerAt(0,0,0),frames:ReturnType<typeof pose>[]=[]
  assert.equal(jumpPose(p,0),undefined)
  for(let t=1;t<=COURT.compressionTicks;t++){
    stepPlayers([p],[{x:0,y:0,pump:t===1}],t)
    const frame=pose(p,t)
    if(frames.length)assert.deepEqual(frame.legs,frames[0].legs)
    assert.deepEqual(frame.pitch,[0,0])
    frames.push(frame)
  }
  const low=frames[COURT.compressionTicks/2-1],release=frames.at(-1)!
  assert.equal(p.launchTick,COURT.compressionTicks)
  assert.ok(frames[0].weight<.2&&low.weight===1&&release.weight===1)
  assert.ok(low.hip.z<release.hip.z-.5&&low.lean>release.lean)
  assert.ok(low.arms.every(a=>a.y<0)&&release.arms.every(a=>a.y>1))
  assert.ok(Math.abs(frames.at(-2)!.arms[0].z-release.arms[0].z)<.25)
})

test('pumped, ordinary and stolen bounces tuck at their own apex and brace before contact',()=>{
  function bounce(kind:'pumped'|'ordinary'|'stolen'){
    const p=playerAt(0,0,0)
    let tuck=0,apex=0
    for(let t=1;t<=2*HZ;t++){
      if(kind==='stolen'&&t===COURT.compressionTicks/2)p.stolen=true
      const before=jumpPose(p,t-1)
      stepPlayers([p],[{x:0,y:0,pump:t===1&&kind==='pumped'}],t)
      const now=pose(p,t)
      if(p.p.z>apex){
        apex=p.p.z
        tuck=now.legs[1].z
      }
      if(t===p.landTick&&p.launchTick>0){
        assert.ok(before)
        assert.deepEqual(before.legs,now.legs)
        assert.deepEqual(now.pitch,[0,0])
        assert.ok(Math.abs(before.hip.z-now.hip.z)<.02)
        assert.ok(tuck>now.legs[1].z+.3)
        for(let i=1;i<=COURT.compressionTicks/2;i++)stepPlayers([p],[],t+i)
        const low=pose(p,t+COURT.compressionTicks/2)
        assert.ok(low.hip.z<now.hip.z)
        return {tuck,depth:low.hip.z}
      }
    }
    assert.fail('Missing touchdown')
  }
  const high=bounce('pumped'),regular=bounce('ordinary'),short=bounce('stolen')
  assert.ok(high.tuck>regular.tuck&&regular.tuck>short.tuck)
  assert.ok(high.depth<regular.depth&&regular.depth<short.depth)
})

test('a lateral jump banks into travel, trails both ankles and replays without pose history',()=>{
  const apex=COURT.compressionTicks+Math.round(HZ*COURT.launch/COURT.gravity)
  function jump(x:number){
    const p=playerAt(0,0,0)
    for(let t=1;t<=apex;t++)
      stepPlayers([p],[{x,y:0,face:{x:0,y:1}}],t)
    return p
  }
  const right=jump(1),left=jump(-1)
  const copy=structuredClone(right),r=pose(right,apex),l=pose(left,apex)
  assert.ok(r.tilt<0&&l.tilt>0)
  assert.ok(r.legs.every((foot,i)=>foot.x<l.legs[i].x))
  assert.deepEqual(pose(right,apex),r)
  assert.deepEqual(right,copy)
})

test('a yard jump blends in, absorbs the impact, then gives way to walking',()=>{
  const p=playerAt(0,COURT.springs+1,0)
  stepPlayers([p],[{x:0,y:0,pump:true}],1)
  assert.equal(pose(p,1).weight,0)
  for(let t=2;!p.grounded&&t<HZ;t++)stepPlayers([p],[],t)
  assert.ok(p.grounded&&!p.compress)
  const touch=pose(p,p.landTick)
  const absorb=pose(p,p.landTick+Math.round(.08*HZ))
  const settle=pose(p,p.landTick+Math.round(.21*HZ))
  assert.equal(touch.weight,1)
  assert.ok(absorb.hip.z<touch.hip.z-.2&&settle.hip.z>absorb.hip.z)
  assert.ok(settle.weight>0&&settle.weight<.2)
  assert.equal(jumpPose(p,p.landTick+HZ/4),undefined)
})
