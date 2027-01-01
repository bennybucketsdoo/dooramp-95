import {test} from 'node:test'
import assert from 'node:assert/strict'
import {crc32} from 'node:zlib'
import {benchState,drawBench} from '../src/art/bench.ts'
import {c,Pixels} from '../src/art/pixels.ts'
import {courtIds} from '../src/courts.ts'
import {createGame} from '../src/game/flow.ts'
import {snapshot} from '../src/game/model.ts'
import {HZ} from '../src/preset.ts'
import type {Snapshot} from '../src/shared.ts'

function paint(s:Snapshot){
  const pixels=new Pixels()
  drawBench(pixels,s,s.court??'mice')
  return pixels
}
const hash=(s:Snapshot)=>crc32(new Uint8Array(paint(s).a.buffer))

test('the two benches follow substitutions and long rosters share the visible chairs',()=>{
  const s=snapshot(createGame({home:14,away:8}))
  const first=benchState(s,0).seats
  assert.equal(first.length,3)
  assert.ok(first.every(p=>!p.active&&p.team===0))
  s.period=2
  const second=benchState(s,0).seats
  assert.equal(new Set([...first,...second]).size,6)
  const away=benchState(s,1).seats
  assert.ok(away.every(p=>!p.active&&p.team===1))
  const before=hash(s)
  s.players[2].active=false
  away[0].active=true
  const changed=benchState(s,1).seats
  assert.ok(changed.includes(s.players[2])&&!changed.includes(away[0]))
  assert.notEqual(hash(s),before)
})

test('reserves stand for a close finish, cheer for their own side and honor a reviewed result',()=>{
  const s=snapshot(createGame())
  s.phase='play';s.period=4;s.score=[58,60];s.clock=18*HZ;s.tick=2300
  assert.equal(benchState(s,0).stand,0)
  s.clock=12*HZ
  assert.equal(benchState(s,1).stand,1)
  s.score=[55,60]
  assert.equal(benchState(s,0).stand,0)
  s.events=[{kind:'score',tick:s.tick-42,team:0,text:'Goal',value:3}]
  assert.equal(benchState(s,0).big,true)
  assert.equal(benchState(s,1).since,Infinity)
  s.events[0].value=1
  assert.equal(benchState(s,0).big,false)
  s.clock=0
  assert.equal(benchState(s,0).big,true)
  s.events.push({kind:'review',tick:s.tick,stat:'void',text:'Overturned'})
  assert.equal(benchState(s,0).since,Infinity)
  s.mode='classic';s.score=[6,6]
  assert.equal(benchState(s,0).stand,1)
  s.phase='final';s.winner=0;s.score=[3,4]
  assert.equal(benchState(s,0).won,true,'rear instant winner')
  assert.equal(benchState(s,1).won,false)
})

test('bench reactions rewind without changing a player, following future scores or leaving stale cheers',()=>{
  const s=snapshot(createGame({home:8,away:5}));s.tick=1700
  const original=hash(s)
  s.events=[{kind:'score',tick:s.tick+2,value:3,team:0,text:'Goal'}]
  assert.equal(hash(s),original)
  s.events[0].tick=s.tick-180
  assert.equal(hash(s),original)
  s.events[0].tick=s.tick-40
  const frame=structuredClone(s),goal=hash(s)
  assert.notEqual(goal,original)
  assert.notEqual(hash({...s,tick:s.tick+13}),goal)
  assert.equal(hash(s),goal)
  assert.deepEqual(s,frame)
  const g=paint(s)
  for(const team of s.teams) assert.ok(g.a.includes(c(team.color)))
})

test('seated and celebrating reserves clear the playable mat, goal, Summit fan and bottom prompts on all venues',()=>{
  const s=snapshot(createGame({home:0,away:8}))
  for(const court of courtIds){
    s.court=court
    for(const team of [0,1] as const){
      s.events=[{kind:'score',tick:0,team,value:3,text:'Goal'}]
      for(s.tick=0;s.tick<160;s.tick+=29){
        const g=paint(s)
        for(let y=0;y<g.h;y++){
          const stadium=court==='winterdome'
          const x0=y<(stadium?257:202)||y>=404?640:stadium?418:460
          assert.equal(g.a.subarray(y*g.w,y*g.w+x0).some(Boolean),false,court)
          if(y<260&&court==='titans')assert.equal(g.a.subarray(y*g.w+544,(y+1)*g.w).some(Boolean),false)
        }
      }
    }
  }
})
