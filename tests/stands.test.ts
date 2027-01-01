import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { drawCrowd, reaction } from '../src/art/crowd.ts'
import { drawBench } from '../src/art/bench.ts'
import { animateChristmas } from '../src/art/christmas.ts'
import { patioFence } from '../src/art/patio.ts'
import { summitFan } from '../src/art/summitFan.ts'
import { Pixels } from '../src/art/pixels.ts'
import { CX, CY, SX, SY } from '../src/art/projection.ts'
import { courtIds } from '../src/courts.ts'
import { crowdState, venueCheer } from '../src/game/atmosphere.ts'
import { createGame } from '../src/game/flow.ts'
import { snapshot } from '../src/game/model.ts'
import { COURT } from '../src/preset.ts'
import type { Snapshot } from '../src/shared.ts'

function game(home=0){
  const s=snapshot(createGame({home,away:14}))
  s.court='mice'
  s.phase='play'
  s.tick=1460
  s.events=[{kind:'score',tick:1400,team:0,text:'Goal',value:3}]
  return s
}

function paint(s:Snapshot,bench=false){
  const g=new Pixels()
  if(bench)drawBench(g,s,s.court!)
  else drawCrowd(g,s,venueCheer(s))
  return crc32(new Uint8Array(g.a.buffer))
}

test('supporters react in sequence, gasp at a review and celebrate only the corrected side',()=>{
  const s=game()
  s.tick=1410
  const early=crowdState(s)
  assert.ok(reaction(early,0,0).cheer>reaction(early,0,1).cheer)
  s.tick=1460
  const goal=crowdState(s)
  assert.equal(reaction(goal,0,1).cheer,1)
  assert.equal(reaction(goal,1,1).cheer,0)
  s.events.push({kind:'review',tick:1460,text:'Overturned',stat:'void',team:0})
  s.tick+=38
  for(const team of [0,1] as const)assert.equal(reaction(crowdState(s),team,1).shock,1)
  s.tick+=36
  const result=crowdState(s)
  assert.equal(reaction(result,0,1).cheer,0)
  assert.equal(reaction(result,1,1).cheer,1)
})

test('both Mouse House crowds and benches rewind, ignore future plays and settle after the whistle',()=>{
  for(const home of [0,5])for(const bench of [false,true]){
    const s=game(home),frame=structuredClone(s)
    const cheer=paint(s,bench)
    const idle=paint({...s,events:[]},bench)
    assert.notEqual(cheer,idle)
    assert.notEqual(paint({...s,tick:s.tick+11},bench),cheer)
    for(const age of [-1,179]){
      const events=[{...s.events[0],tick:s.tick-age}]
      assert.equal(paint({...s,events},bench),idle)
    }
    const block={...s.events[0],kind:'stat' as const,stat:'blocks',value:1}
    assert.notEqual(paint({...s,events:[block]},bench),idle)
    assert.notEqual(paint({...s,events:[{...block,team:1}]},bench),paint({...s,events:[block]},bench))
    assert.equal(paint(s,bench),cheer)
    assert.deepEqual(s,frame)
  }
})

test('crowd props and spectators keep clear of the dome, the mat and bottom prompts on every court',()=>{
  const s=game(),g=new Pixels()
  const rx=COURT.ring*SX+2,ry=COURT.ring*SY+1
  const spans=Array.from({length:g.h},(_,y)=>{
    if(y<189)return [380,640]
    if(y>=404)return [0,640]
    const span=rx*Math.sqrt(Math.max(0,1-((y-CY)/ry)**2))
    return [Math.round(CX-span),Math.round(CX+span)+1]
  })
  for(const court of courtIds){
    s.court=court
    for(const team of [0,1] as const){
      s.events[0].team=team
      for(s.tick=1400;s.tick<1578;s.tick+=13){
        g.a.fill(0)
        drawCrowd(g,s,venueCheer(s))
        for(let y=0;y<g.h;y++){
          const [start,end]=spans[y]
          assert.equal(g.a.subarray(y*g.w+start,y*g.w+end).some(Boolean),false,court+' row '+y)
        }
      }
    }
  }
})

test('both full benches clear the fans and the lower tier through a lead change',()=>{
  const s=snapshot(createGame({home:14,away:11}))
  const fans=new Pixels(),seats=new Pixels(),effects=new Pixels()
  // Follow the lower rim with space for the joints and their contact shadows.
  const edge=(x:number)=>x<400?190:x<460?Math.ceil(192+.41*(x-400)):
    x<547?218:x<609?Math.ceil(218-.4*(x-547)):190
  s.phase='stoppage'
  for(const court of courtIds){
    s.court=court
    for(const side of [0,1] as const){
      s.events=[{kind:'score',tick:0,team:side,text:'Goal',value:3}]
      s.score=side===0?[43,42]:[42,43]
      for(s.tick=0;s.tick<178;s.tick+=11){
        const state=crowdState(s),cheer=venueCheer(s,state)
        fans.a.fill(0);seats.a.fill(0);effects.a.fill(0)
        drawCrowd(fans,s,cheer,state)
        drawBench(seats,s,court,state)
        if(court==='titans')summitFan(fans,s.tick,cheer,state)
        if(court==='christmas')animateChristmas(effects,s.tick,cheer)
        if(court==='vatos')patioFence(effects,s.tick,cheer)
        for(let x=380;x<640;x++){
          const floor=court==='winterdome'?257:edge(x)
          for(let y=188;y<404;y++){
            const i=y*640+x
            if(y<floor&&(fans.a[i]||seats.a[i]||effects.a[i]))
              assert.fail(court+' crossed the dome at '+[x,y,s.tick])
            if(fans.a[i]&&seats.a[i])assert.fail(court+' bench covered a fan at '+[x,y,s.tick])
          }
        }
      }
    }
  }
})
