import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { drawCrowd } from '../src/art/crowd.ts'
import { Pixels } from '../src/art/pixels.ts'
import { renderStands } from '../src/art/scene.ts'
import { courtIds, courts, teamCourt } from '../src/courts.ts'
import { crowdState, venueCheer } from '../src/game/atmosphere.ts'
import { closeCall } from '../src/game/closecall.ts'
import { command, createGame } from '../src/game/flow.ts'
import { frame } from '../src/game/model.ts'
import { stepGame } from '../src/game/step.ts'
import { HZ, PRESET } from '../src/preset.ts'
import type { RuleEvent, Snapshot, TeamId } from '../src/shared.ts'
import { gameClock } from '../src/ui/hud.ts'
import { cameras, crowdCrop, crowdFrame, moments } from '../src/ui/crowdCam.ts'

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

test('a disallowed shot gets a whistle reaction without a scoring cheer',()=>{
  const {game}=closeCall()
  for(let i=0;i<34;i++)stepGame(game)
  const s=frame(game),state=crowdState(s)
  assert.equal(state.kind,'call')
  assert.equal(state.team,1)
  assert.equal(venueCheer(s),0)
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

function standPixels(shot:Snapshot){
  const g=new Pixels()
  const ctx={
    createImageData:()=>({data:new Uint8ClampedArray(g.a.buffer)}),
    putImageData(){},
  } as unknown as CanvasRenderingContext2D
  renderStands(ctx,shot)
  return g
}

test('Crowd Cam has one shot per court, five moments, stable rosters and repeatable pixels',()=>{
  assert.deepEqual(cameras.map(([id])=>id).sort(),[...courtIds].sort())
  for(const [row,[court]] of cameras.entries()){
    const cam=(tab:number,elapsed=110)=>crowdFrame({page:'crowd',row,tab,elapsed,note:''})
    const s=cam(0)
    assert.equal(s.court,court)
    if(court==='winterdome')assert.equal(courts[court].club,null)
    else assert.equal(teamCourt(s.teams[0]),court)
    const momentsSeen=moments.map((_,tab)=>{
      const snap=cam(tab)
      assert.equal(snap.teams,s.teams)
      return crowdState(snap).kind
    })
    assert.deepEqual(momentsSeen,['score','score','block','call','idle'])
    assert.ok(crowdState(cam(4,230)).tension>crowdState(cam(4,32)).tension)
    assert.equal(crowdState(cam(1)).team,1)
    assert.equal(crowdState(cam(3)).team,0)
    const image=(shot:Snapshot)=>{
      const g=standPixels(shot),{x,y:top,w:width}=crowdCrop(row,0)
      let hash=0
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

for(const court of ['school','hills'] as const)test(`Crowd Cam shows ${courts[court].name} fans reacting to both sides in close-up`,()=>{
  const row=cameras.findIndex(([id])=>id===court)
  const fans=(s:Snapshot)=>{
    const g=new Pixels()
    drawCrowd(g,s,venueCheer(s))
    return g.a
  }
  for(const tab of [0,1]){
    const {x,y,w,h}=crowdCrop(row,tab)
    for(const elapsed of [80,120]){
      const s=crowdFrame({page:'crowd',row,tab,elapsed,note:''}),idle={...s,events:[]}
      const live=standPixels(s),still=standPixels(idle)
      const a=fans(s),b=fans(idle)
      // Ignore the camera graphics and count only visible spectator motion.
      // The swings and birds already move even when no fans are in the shot.
      let changed=0,total=0
      for(let j=y+Math.ceil(h*.12);j<y+h*.75;j++)for(let i=x+Math.ceil(w*.1);i<x+w*.9;i++){
        const k=j*live.w+i
        if(a[k]!==b[k]&&live.a[k]!==still.a[k])changed++
        total++
      }
      assert.ok(changed>total*.01,`${moments[tab]} at ${elapsed} changed only ${changed} of ${total} visible pixels`)
    }
  }
})
