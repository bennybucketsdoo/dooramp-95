import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { Pixels } from '../src/art/pixels.ts'
import { renderPixels } from '../src/art/scene.ts'
import { courtIds, teamCourt } from '../src/courts.ts'
import { crowdState, venueCheer } from '../src/game/atmosphere.ts'
import { closeCall } from '../src/game/closecall.ts'
import { command, createGame } from '../src/game/flow.ts'
import { frame } from '../src/game/model.ts'
import { stepGame } from '../src/game/step.ts'
import { HZ, PRESET } from '../src/preset.ts'
import type { RuleEvent, Snapshot, TeamId } from '../src/shared.ts'
import { gameClock } from '../src/ui/hud.ts'
import { cameras, crowdFrame, moments } from '../src/ui/crowdCam.ts'

test('the scoreboard shows tenths in the last ten seconds without an early zero',()=>{
  assert.equal(gameClock(90*HZ),'1:30')
  assert.equal(gameClock(10*HZ),'0:10')
  assert.equal(gameClock(9*HZ+1),'9.1')
  assert.equal(gameClock(1),'0.1')
  assert.equal(gameClock(0),'0.0')
})

const live=():Snapshot=>({...frame(createGame()),tick:300,phase:'play',period:4,clock:60*HZ,events:[]})
const goal=(value=1,team:TeamId=0):RuleEvent=>({kind:'score',tick:270,text:'GOAL',team,value})

test('crowd intensity tracks the scoring side, shot value and the clock at the horn',()=>{
  const s=live()
  const level=(value:number,team:TeamId=0)=>venueCheer({...s,events:[goal(value,team)]})
  for(const n of [1,2,3])assert.ok(level(n)>level(n,1)&&level(n,1)>0)
  assert.ok(level(1)<level(2)&&level(2)<level(3))
  const three=level(3)
  s.clock=0
  assert.equal(level(1),three)
  s.mode='classic'
  assert.ok(level(1)<three)
  s.phase='final';s.winner=1
  assert.equal(crowdState(s).kind,'win')
  assert.equal(crowdState(s).team,1)
})

test('an actual challenge supersedes the scoring crowd and clears at the next inbound',()=>{
  const {game}=closeCall()
  for(let i=0;i<34;i++)stepGame(game)
  const original=frame(game)
  assert.ok(venueCheer(original)>0)
  assert.ok(command(game,{kind:'challenge',team:1}))
  const corrected=frame(game)
  const state=crowdState(corrected)
  assert.equal(state.kind,'review')
  assert.ok(state.overturned)
  assert.equal(state.team,1)
  assert.equal(venueCheer(corrected),0)
  assert.ok(venueCheer(original)>0)
  assert.ok(command(game,{kind:'next'}))
  assert.equal(crowdState(frame(game)).kind,'idle')
})

test('defensive credit and disputed decisions follow the official journal',()=>{
  const s=live()
  s.events=[{kind:'stat',stat:'blocks',tick:273,text:'BLOCK',value:1,player:2}]
  assert.equal(crowdState(s).kind,'block')
  assert.equal(crowdState(s).team,1)
  s.events.push({kind:'stat',stat:'steals',tick:276,text:'STEAL',value:1,team:0})
  assert.equal(crowdState(s).kind,'steal')
  s.events.push({kind:'penalty',tick:281,text:'PUSH',team:0,restart:1})
  assert.equal(crowdState(s).kind,'call')
  assert.equal(crowdState(s).team,1)
  s.events.push({kind:'review',tick:290,text:'CALL STANDS',team:0})
  assert.equal(crowdState(s).team,1)
  assert.equal(crowdState(s).overturned,false)
  s.events[3]={kind:'review',tick:290,text:'NO PENALTY',team:0,restart:1}
  s.events.push({...goal(),tick:310})
  assert.equal(crowdState(s).team,0)
  assert.ok(crowdState(s).overturned)
  s.events=[{kind:'call',tick:295,text:'INBOUND',rule:'7',restart:0}]
  assert.equal(crowdState(s).kind,'idle')
})

test('pressure rises only in a close fourth quarter, overtime or Classic finish',()=>{
  const s=live()
  const pressure=(patch:Partial<Snapshot>)=>crowdState({...s,clock:3*HZ,...patch}).tension
  assert.equal(pressure({period:3}),0)
  assert.equal(pressure({clock:16*HZ}),0)
  assert.equal(pressure({score:[7,11]}),0)
  assert.ok(pressure({clock:14*HZ})>0)
  assert.ok(pressure({clock:14*HZ})<pressure({period:5,score:[21,24]}))
  assert.equal(pressure({mode:'classic'}),0)
  assert.ok(pressure({mode:'classic',score:[PRESET.classicTarget-1,PRESET.classicTarget-2]})>0)
  for(const phase of ['opening','stoppage','period','final'] as const)assert.equal(pressure({phase}),0)
})

test('Crowd Cam has one shot per court, five moments, stable rosters and repeatable pixels',()=>{
  assert.deepEqual(cameras.map(([id])=>id).sort(),[...courtIds].sort())
  const g=new Pixels()
  for(const [row,[court,,cx,cy,width]] of cameras.entries()){
    const cam=(tab:number,elapsed=110)=>crowdFrame({page:'crowd',row,tab,elapsed,note:''})
    const s=cam(0)
    assert.equal(s.court,court)
    if(court!=='original')assert.equal(teamCourt(s.teams[0]),court)
    const momentsSeen=moments.map((_,tab)=>{
      const snap=cam(tab)
      assert.equal(snap.teams,s.teams)
      return crowdState(snap).kind
    })
    assert.deepEqual(momentsSeen,['score','score','block','review','idle'])
    assert.ok(crowdState(cam(4,230)).tension>crowdState(cam(4,32)).tension)
    assert.equal(crowdState(cam(1)).team,1)
    assert.equal(crowdState(cam(3)).team,0)
    const image=(shot:Snapshot)=>{
      renderPixels(g,shot,{debug:false,replay:true,training:false,showMarkers:false})
      let hash=0
      const x=Math.round(Math.max(0,Math.min(640-width,cx-width/2)))
      const top=Math.round(Math.max(0,cy-width*3/8))
      for(let y=top+Math.round(width*.08);y<top+width*.57;y++)
        hash=crc32(new Uint8Array(g.a.buffer,(y*g.w+x)*4,width*4),hash)
      return hash
    }
    const home=image(s)
    assert.notEqual(image({...s,events:[]}),home,court+' reaction should be in frame')
    assert.notEqual(image(cam(1)),home,court+' distinguishes the visitors')
    assert.equal(image(cam(0,398)),home,court+' loops exactly')
  }
})
