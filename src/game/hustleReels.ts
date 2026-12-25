import type { Snapshot } from '../shared.ts'
import { neutral } from '../shared.ts'
import { COURT as C } from '../preset.ts'
import { feetAt } from '../physics/index.ts'
import { createLesson } from '../practice/index.ts'
import { beginInbound } from '../rules/index.ts'
import { createGame, defaultSetup, lineUp, place } from './flow.ts'
import { Replay, featuredKeys, nearest, recordedStarters } from './replay.ts'
import { stepGame } from './step.ts'

// All clips come from real inputs. Keep just the short windows
// around each play. No render or seek ever advances a live game.
const games={
  cutters:{home:13,away:14,seed:2008,court:'cutters'},
  alley:{home:7,away:8,seed:2017,court:'alley'},
  sewer:{home:3,away:4,seed:2835,court:'sewer'},
  vatos:{home:9,away:10,seed:2019,court:'vatos'},
} as const
interface Play {
  title:string; player:number; tick:number; lead:number
  source:keyof typeof games|'save'|'fake'|'huntsman'
}
export const hustlePlays:Play[]=[
  {title:'TWO-HAND BLOCK',player:2,tick:664,lead:32,source:'cutters'},
  {title:'ONE-HAND SWAT',player:3,tick:642,lead:28,source:'alley'},
  {title:'EDGE SAVE',player:0,tick:180,lead:22,source:'save'},
  {title:'LOOSE-BALL SLIDE',player:2,tick:700,lead:26,source:'alley'},
  // Start just before the header. The block tips it into Bowers' path.
  {title:'INTERCEPTION',player:2,tick:1125,lead:39,source:'sewer'},
  {title:'LOW SCOOP',player:1,tick:715,lead:27,source:'vatos'},
  {title:'SHOULDER CHECK',player:2,tick:804,lead:26,source:'alley'},
  {title:'BITES ON THE FAKE',player:2,tick:346,lead:22,source:'fake'},
  {title:'THE HUNTSMAN',player:0,tick:187,lead:29,source:'huntsman'},
]
const length=64,slow=4,loop=(length+8)*slow
const clips=hustlePlays.map(():Snapshot[]=>[])
function huntsmanFeed(){
  // Rotate the practice feed to show the lateral reach from the front.
  const g=createLesson(5,{...defaultSetup,home:2,lineups:[[1,0],[0,1]],court:'river'})
  const eli=g.players[0]
  place(eli,C.cos*5.6,C.sin*5.6)
  // Begin on the descent so both feet land before the low ball arrives.
  eli.grounded=false
  eli.p.z=1.25
  eli.v.z=-4.7
  eli.feet=feetAt(eli)
  g.ball.p.x=C.cos*(C.ring+.14)
  g.ball.p.y=C.sin*(C.ring+.14)
  g.ball.p.z=2.4
  g.ball.v.x=C.cos*.5
  g.ball.v.y=C.sin*.5
  return g
}
function recordPlays(source:Play['source']){
  const g=source==='huntsman'?huntsmanFeed():source==='save'?createLesson(5):
    // Both recordings in the alley predate Finn taking the first spot.
    source==='fake'||source==='alley'?createGame({...games.alley,humans:source==='fake'?2:0,lineups:[[1,0],[0,1]],fixedPlans:true}):
    createGame({...games[source],humans:0,fixedPlans:true})
  // These clips are anchored to contact frames from the original passes.
  // Reproduce those inputs even when live CPU accuracy changes.
  g.setup.recordedFeed=true
  if(source==='alley'||source==='fake')recordedStarters(g,[
    [6,7,5,5,7,5,1],[7,9,8,7,9,8,2],
    [9,9,10,9,8,9,3],[8,9,8,7,7,8,3],
  ])
  if(source==='sewer')recordedStarters(g,[
    [9,9,9,8,10,8,3],[6,7,5,5,8,4,1],
    [8,10,9,9,8,9,3],[8,9,7,9,7,8,2],
  ])
  if(source==='vatos')recordedStarters(g,[
    [9,7,8,8,7,7,2],[7,7,8,9,7,8,2],
    [9,10,10,10,10,10,3],[10,9,10,10,9,10,2],
  ])
  if(source==='fake'){beginInbound(g.ref,0,0);lineUp(g)}
  const windows=hustlePlays.flatMap((p,i)=>p.source===source?[{start:p.tick-p.lead,clip:clips[i]}]:[])
  const end=Math.max(...windows.map(w=>w.start+length))
  const tape=new Replay()
  while(g.tick<=end){
    tape.record(g)
    const s=tape.frames.at(-1)
    if(s?.tick===g.tick)for(const w of windows)
      if(g.tick>=w.start&&g.tick<=w.start+length)w.clip.push(s)
    if(source==='fake'){
      const t=g.tick,[a,b]=featuredKeys(t,false)
      if(t>=264){a.redirect=false;a.shoot=t>=336&&t<350;a.pass=t===350}
      if(t>=100&&t<180)b.y=-1
      stepGame(g,[a,b])
    }else stepGame(g,source==='save'?[{...neutral(),redirect:true},neutral()]:undefined)
  }
}

export function hustleReel(index:number,elapsed:number){
  const play=hustlePlays[index],frames=clips[index]
  if(!frames.length)recordPlays(play.source)
  const start=play.tick-play.lead,progress=Math.min(1,(elapsed%loop)/slow/length)
  const current=nearest(frames,start+length*progress)
  const anchor=frames[nearest(frames,play.tick)]
  return {play,frames,anchor,current,progress,frame:frames[current]}
}

// Step exactly one recorded frame, including odd-tick contacts.
export function stepHustle(index:number,elapsed:number,delta:number){
  const {play,frames,current}=hustleReel(index,elapsed)
  const next=frames[Math.max(0,Math.min(frames.length-1,current+delta))]
  return (next.tick-play.tick+play.lead)*slow
}
