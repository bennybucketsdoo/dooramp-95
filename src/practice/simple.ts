import { createGame, defaultSetup, lineUp, place, stopped } from '../game/flow.ts'
import type { Game, Setup } from '../game/model.ts'
import { timedRelease } from '../game/shooting.ts'
import { meterSample } from '../game/meter.ts'
import { ballAt } from '../fixture.ts'
import { stepGame } from '../game/step.ts'
import { bodyPoint } from '../physics/index.ts'
import { COURT, HZ } from '../preset.ts'
import { beginFreeThrow, beginInbound, callPenalty, resolvePenalty } from '../rules/index.ts'
import { neutral } from '../shared.ts'
import type { Input } from '../shared.ts'
import type { Lesson, LessonResult } from './index.ts'

type Drill = Lesson & {
  kind:'pop'|'pass'|'one'|'header'|'spens'|'kick'|'defense'|'steal'|'block'|'free'|'alley'|'solo'
  points?:1|2|3
}
export const simpleLessons:Drill[]=[
  {kind:'pop',name:'POP UP',keys:'TAP E',goal:'Tap once. Watch the ball bounce up to your knee.'},
  {kind:'pass',name:'PASS AND CATCH',keys:'TAP K',goal:'Pass to the open teammate and watch the catch.'},
  {kind:'one',name:'ONE POINTER',keys:'HOLD L',goal:'Hold to shoot. Release in green at the top of the bounce.',points:1},
  {kind:'header',name:'SELF HEADER',keys:'HOLD Q',goal:'Head your own live ball for two from near the front.',points:2},
  {kind:'spens',name:'SPENS',keys:'HOLD Q',goal:'Before the pop, hold the ball between your legs for two.',points:2},
  {kind:'kick',name:'GROUND KICK',keys:'HOLD L',goal:'Kick a loose ball off the mat. Release in the narrow green zone.',points:3},
  {kind:'defense',name:'AUTO DEFENSE',keys:'MOVE',goal:'Move to start. Watch your marker as the pass arrives.'},
  {kind:'steal',name:'STEAL',keys:'TAP K',goal:'Reach for the exposed ball before the shooter gathers.'},
  {kind:'block',name:'BLOCK',keys:'TAP K',goal:'The ball is on its way. Reach up to block the shot.'},
  {kind:'free',name:'FREE THROW',keys:'HOLD L',goal:'Time your release, then watch both feet land behind.',points:1},
  {kind:'alley',name:'ALLEY OOP',keys:'HOLD L',goal:'Hold to rack the net as the high pass arrives.',points:1},
  {kind:'solo',name:'RACK THE NET',keys:'HOLD L',goal:'Wide open at the front, release in green for a rack.',points:1},
]

// Tokens refer to control actions. The caller supplies the current device's
// labels, including the one context button shared by passing and defense.
export function practiceText(text:string,button:(key:string)=>string){
  return text.replace(/\b(E|Q|K|L)\b/g,button)
}

function prepare(g:Game,kind:Drill['kind']){
  const r=g.ref
  if(kind==='free'){
    for(let n=0;n<3;n++){
      beginInbound(r,0)
      callPenalty(r,{kind:'foul',player:2,victim:0})
      resolvePenalty(r,true)
    }
    beginFreeThrow(r,0)
    lineUp(g)
    return
  }
  const defend=kind==='defense'||kind==='steal'||kind==='block'
  const holder=defend?2:0
  beginInbound(r,defend?1:0,holder)
  lineUp(g)
  g.freeze=defend?[1,3]:kind==='alley'?[1,2,3]:[2,3]
  if(kind==='pop')return

  // Place a ball on the mat or begin with a live possession. Every launch,
  // contact, steal, catch and point thereafter goes through ordinary play.
  r.phase='play'
  r.firstJump=r.inbound=false
  r.restartPlayer=null
  if(kind!=='kick' && kind!=='spens'){
    r.status='live'
    r.mat=true
  }
  const [a,b,c,d]=g.players
  if(kind==='defense'){
    // One defender on each wing. Start with the ball in flight and let
    // the ordinary catch hand control to the defender covering the receiver.
    place(a,3,0)
    place(b,-3,0)
    place(c,3,-2.6)
    place(d,-3,-2.6)
    g.freeze=[]
  }else if(defend){
    place(a,0,0)
    place(b,-4,1.4)
    place(c,0,-2.1)
    place(d,4,-1.5)
  }else{
    place(a,kind==='alley'?-2:0,kind==='header'||kind==='solo'?3.5:-2)
    place(b,kind==='alley'?1:3.8,kind==='alley'?3.5:.3)
    place(c,-4,3)
    place(d,4,3)
  }
  g.ball.p=bodyPoint(g.players[holder],'hands')
  if(kind==='kick'){
    r.holder=r.lastTouch=r.lastHand=null
    r.hands.fill(false)
    r.mat=true
    g.ball=ballAt(a.p.x,a.p.y+.74,COURT.ball)
    return
  }
  if(kind==='spens')return

  // Give the defender the same reach every retry. Run the other seat by its
  // normal controls until the ball is exposed or the real shot leaves it.
  const lead=(input:Partial<Input>)=>stepGame(g,defend
    ?[neutral(),{...neutral(),...input}]:[{...neutral(),...input},neutral()])
  for(let i=0;i<HZ && g.players[holder].grounded;i++)lead({shoot:kind==='block'})
  if(kind==='block'){
    for(let i=0;i<HZ && c.v.z>.2;i++)lead({shoot:true})
    lead({})
  }
  if(kind==='defense')lead({pass:true})
  if(kind==='alley'){
    g.freeze=[2,3]
    lead({pass:true})
  }
}

export function createSimpleLesson(index:number,setup:Setup=defaultSetup):Game{
  const lesson=simpleLessons[index]
  if(!lesson)throw new Error('Unknown practice lesson')
  const g=createGame({...setup,simpleControls:true,benny:false,humans:2,
    multiplayer:undefined,tactics:['balanced','balanced'],fixedPlans:true,
    config:{...setup.config,ben:null,quarter:Math.max(15,setup.config.quarter)}})
  g.practice=index
  prepare(g,lesson.kind)
  g.setup.humans=1
  g.controlled=[0,null]
  g.inputs=[neutral(),neutral()]
  for(const a of g.agents)a.current=a.previous=neutral()
  g.contacts=[]
  g.recent=[]
  g.note=''
  g.start=g.lastAction=g.lastMotion=g.tick
  return g
}

const playing=(hint:string):LessonResult=>({result:'playing',message:'',hint})
const success=(message:string,hint:string):LessonResult=>({result:'success',message,hint})
const miss=(message:string,hint:string):LessonResult=>({result:'miss',message,hint})

export function inspectSimpleLesson(g:Game):LessonResult{
  const drill=simpleLessons[g.practice!],r=g.ref
  const {kind,points}=drill
  const key=points===2?'Q':'L'
  const actor=kind==='alley'?1:0
  const p=g.players[actor],a=g.agents[actor]
  const age=g.tick-g.start
  const shot=r.review?.shot??r.shot
  const meter=a.lastMeter
  if(r.penalty)return miss(r.penalty.text??'WHISTLE',drill.goal)
  if(kind==='defense' && g.ball.holder===3 && g.controlled[0]===1)
    return success('NEW DEFENDER.','THE MARKER MOVED TO THE DEFENDER NEAREST THE CATCH.')
  if(kind==='steal' && r.stats[0].steals)return success('CLEAN STEAL.','THE BALL WAS EXPOSED AND WITHIN REACH.')
  if(kind==='block' && r.stats[0].blocks)return success('SHOT BLOCKED.','THE SAME BUTTON STEALS BEFORE THE SHOT.')
  if(kind==='pass' && g.ball.holder===1 && g.agents[1].got>g.start)
    return success('PASS COMPLETE.','YOUR TEAMMATE CAUGHT IT AUTOMATICALLY.')
  if(kind==='pop' && r.status==='live' && a.popAt>g.start && g.ball.holder===0 &&
      !p.grounded && p.p.z>=.5 && p.v.z>0)
    return success('LIVE BALL SECURED.','YOU CAUGHT IT AND STARTED BOUNCING AGAIN.')
  if(r.score[0] && shot){
    if(kind==='alley' && shot.player===1 && shot.assist===0 && shot.rack==='alley')
      return success('ALLEY OOP FINISH.','TIME YOUR SHOT AS THE PASS ARRIVES.')
    if(kind==='solo' && shot.player===0 && shot.rack==='solo')
      return success('RACK THE NET.','TURN A WIDE OPEN SHOT INTO A RACK AT THE PEAK.')
    const action=kind==='one'||kind==='free'?'shot':kind
    if(shot.value===points && shot.action===action)
      return success(drill.name+'   +'+points,kind==='free'?'BOTH FEET LANDED BEHIND THE MAT.':'GOOD RELEASE. TRY THE NEXT DRILL.')
    return miss('DIFFERENT FINISH.',drill.goal)
  }
  if(stopped(g) || age>HZ*5){
    if(meter && !timedRelease(meter.vz,meter.window).green)
      return miss(meter.vz>0?'EARLY RELEASE.':'LATE RELEASE.','RELEASE '+key+' WHEN THE MARKER REACHES GREEN.')
    return miss(r.review?.text??'TRY THAT AGAIN.',drill.goal)
  }
  if(kind==='pop'){
    if(r.status==='live')return playing(g.ball.holder===0?'THE BOUNCE RESUMES.':'LIVE! THE CATCH IS AUTOMATIC.')
    if(g.ball.holder==null)return playing('WATCH THE BALL REBOUND OFF THE MAT TO YOUR KNEE.')
    if(a.popping)return playing(r.inbound?'STEP ONTO THE MAT.':p.grounded?'PLANT BOTH FEET FOR THE KNEE POP.':'FINISH THE BOUNCE AND LAND.')
    return playing('TAP E ONCE, EVEN IN MIDAIR.')
  }
  if(kind==='pass')return playing(g.pass?'WATCH YOUR TEAMMATE CATCH.':'PRESS K TO PASS.')
  if(kind==='defense')return playing('WATCH YOUR MARKER MOVE AS THE OTHER TEAM CATCHES.')
  if(kind==='block'||kind==='steal')return playing(drill.goal)
  if(shot)return playing('FOLLOW THE BALL INTO THE DOME.')
  if(a.fire>=0 || meter){
    if(a.rack)return playing(a.rack==='alley'?'ALLEY OOP RACK!':'OVERHAND RACK!')
    if(kind==='kick')return playing('WATCH THE KICK FROM THE MAT.')
    if(kind==='header')return playing('MEET YOUR TOSS WITH YOUR HEAD.')
    return playing('WATCH THE RELEASE.')
  }
  if(kind==='alley' && g.pass)return playing('HOLD L AS THE PASS ARRIVES.')
  const sample=meterSample(g,p)
  if(!sample)return playing(drill.keys)
  const {vz,window}=sample
  if(vz>window)return playing(kind==='kick'?'HOLD L UNTIL THE MARKER REACHES GREEN.':'HOLD '+key+' AS YOU RISE.')
  return playing(vz < -window?'LATE. RELEASE '+key+' IN GREEN.':'RELEASE '+key+' NOW.')
}
