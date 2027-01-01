import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { drawBench } from '../src/art/bench.ts'
import { drawCrowd, reaction } from '../src/art/crowd.ts'
import { animateGraveyard } from '../src/art/graveyard.ts'
import { Pixels } from '../src/art/pixels.ts'
import { animateRiver } from '../src/art/river.ts'
import { animateWinterdome } from '../src/art/winterdome.ts'
import { animateTitans } from '../src/art/titans.ts'
import { crowdState, venueCheer } from '../src/game/atmosphere.ts'
import { hustlePlays, hustleReel } from '../src/game/hustleReels.ts'
import { HZ } from '../src/preset.ts'
import { vec } from '../src/shared.ts'
import type { RuleEvent, Snapshot } from '../src/shared.ts'
import { cameras, crowdFrame } from '../src/ui/crowdCam.ts'

const home=(row=0,elapsed=136)=>crowdFrame({page:'crowd',row,tab:0,elapsed,note:''})
const attempt:RuleEvent={kind:'stat',stat:'attempt',tick:106,value:3,team:0,text:'ATTEMPT'}
function live(row=0):Snapshot{
  const s=home(row)
  return {...s,phase:'play',score:[42,42],events:[attempt],contacts:[],
    ball:{...s.ball,holder:null,p:vec(0,7,6),v:vec(0,22,2)}}
}

test('spectators track a shot through its windup, flight, crossbar and recovery',()=>{
  const s=live()
  const idle:Snapshot={...s,events:[]}
  const load=crowdState({...idle,windup:[{kind:'charge',amount:.9}]})
  assert.equal(load.action?.kind,'load')
  assert.equal(crowdState(idle).action,undefined,'a high pass is not a shot')
  assert.equal(venueCheer(s),0)
  const flight=crowdState(s)
  assert.equal(flight.action?.kind,'flight')
  assert.ok(reaction(flight,0,1).watch>reaction(load,0,1).watch)
  assert.ok(reaction(flight,1,1).watch>0)
  s.contacts.push({kind:'bounce',surface:'bar',tick:115,p:vec(),before:vec(),after:vec()})
  const bar=crowdState(s)
  assert.equal(bar.action?.kind,'bar')
  assert.ok(reaction(bar,0,1).gasp>0&&reaction(bar,1,1).gasp>0)
  s.events.push({kind:'stat',stat:'rebounds',team:1,tick:116,value:1,text:'REBOUND'})
  const recovery=crowdState(s)
  assert.equal(recovery.action?.kind,'rebound')
  assert.ok(reaction(recovery,1,1).applause>0)
  assert.equal(reaction(recovery,0,1).applause,0)
  assert.equal(crowdState({...s,tick:114}).action?.kind,'flight')
  s.events.splice(1,0,{kind:'stat',stat:'blocks',team:0,tick:115,value:1,text:'BLOCK'})
  assert.equal(crowdState({...s,tick:241}).kind,'idle')
  s.events.push({kind:'restart',tick:132,text:'INBOUND'})
  assert.equal(crowdState(s).action,undefined)
})

test('a real edge save earns applause only after the recorded touch',()=>{
  const reel=hustlePlays.findIndex(p=>p.source==='save')
  const {frames,anchor}=hustleReel(reel,0)
  const wind=frames.find(s=>s.tick<anchor.tick&&s.hustle?.[0]?.amount)
  assert.ok(wind)
  const before=crowdState(wind)
  assert.equal(before.action?.kind,'reach')
  assert.equal(reaction(before,0,0).applause,0)
  const after=crowdState(frames.at(-1)!)
  assert.equal(after.action?.kind,'save')
  assert.ok(reaction(after,0,0).applause>0)
  assert.equal(reaction(after,1,0).applause,0)
  assert.deepEqual(crowdState(wind),before)
})

test('a tie or new lead starts a second wave on the scoring side and a review clears it',()=>{
  const s=home(),lead=crowdState(s)
  assert.equal(lead.swing,'lead')
  const early=crowdState(home(0,97))
  assert.ok(reaction(early,0,0).wave>reaction(early,0,4).wave)
  assert.ok(reaction(lead,0,0).wave<reaction(lead,0,4).wave)
  assert.equal(reaction(lead,1,4).wave,0)
  assert.equal(crowdState({...s,score:[3,0]}).swing,undefined)
  assert.equal(crowdState({...s,score:[48,42]}).swing,undefined)
  assert.equal(crowdState({...s,score:[42,42]}).swing,'tie')
  s.events.push({kind:'review',stat:'void',team:0,tick:120,text:'OVERTURNED'})
  assert.equal(reaction(crowdState(s),0,4).wave,0)
})

test('each venue reacts to live play and restores the same frame after a score or rewind',()=>{
  const g=new Pixels()
  const paint=(s:Snapshot,bench=false)=>{
    g.a.fill(0)
    const state=crowdState(s),volume=venueCheer(s,state)
    if(bench)drawBench(g,s,s.court!)
    else if(s.court==='winterdome')animateWinterdome(g,s.tick,volume,state)
    else if(s.court==='titans')animateTitans(g,s.tick,volume,state)
    else if(s.court==='river')animateRiver(g,s.tick,volume,state)
    else if(s.court==='graveyard')animateGraveyard(g,s.tick,volume,state)
    else drawCrowd(g,s,volume,state)
    return crc32(new Uint8Array(g.a.buffer))
  }
  for(const [row,[court]] of cameras.entries()){
    const s=live(row),copy=structuredClone(s)
    for(const bench of [false,true]){
      const shot=paint(s,bench)
      assert.notEqual(shot,paint({...s,events:[]},bench),court)
      assert.notEqual(shot,paint(home(row),bench),court)
      assert.equal(paint(s,bench),shot,court)
    }
    assert.deepEqual(s,copy)
  }
})

test('close fourth quarters and overtime bring alternating claps, then both sides follow the shot',()=>{
  const s:Snapshot={...live(),events:[],clock:52*HZ,score:[42,45],tick:23}
  const clap=(patch:Partial<Snapshot>,team:0|1=0)=>reaction(crowdState({...s,...patch}),team,0).applause
  assert.ok(clap({})>0 && clap({tick:65})>0)
  assert.equal(clap({tick:44}),0)
  assert.equal(clap({},1),0)
  assert.equal(clap({tick:131},1),clap({}))
  assert.equal(clap({tick:131}),0)
  assert.ok(clap({period:5})>0)
  assert.ok(clap({clock:4*HZ,score:[45,45]})>clap({}))
  assert.equal(clap({period:3}),0)
  assert.equal(clap({phase:'stoppage'}),0)
  assert.equal(clap({mode:'classic'}),0)
  assert.equal(clap({score:[41,45]}),0)
  const shot={...s,events:[{...attempt,tick:1}]}
  for(const team of [0,1] as const){
    const intent=reaction(crowdState(shot),team,0)
    assert.equal(intent.applause,0)
    assert.ok(intent.watch>reaction(crowdState({...shot,period:3}),team,0).watch)
  }
})

test('a close late basket or stop brings a louder response without exceeding a three',()=>{
  const s={...live(),phase:'stoppage' as const}
  for(const event of [
    {kind:'score',value:1},{kind:'stat',stat:'blocks',value:1},{kind:'stat',stat:'steals',value:1},
  ] as const){
    const snap:Snapshot={...s,events:[{...event,tick:s.tick-52,text:'PLAY',team:0}]}
    const late=crowdState(snap),early=crowdState({...snap,period:2})
    assert.ok(late.level>early.level && late.level<=1)
    assert.equal(reaction(late,0,1).burst,true)
    assert.equal(reaction(late,1,1).cheer,0)
    assert.equal(crowdState({...snap,score:[47,42]}).level,early.level)
  }
})
