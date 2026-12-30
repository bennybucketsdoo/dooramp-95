import { COURT } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Player, RuleEvent, Snapshot, Team, V2 } from '../shared.ts'
import type { Celebration, StageMove } from './celebrations.ts'
import { salutes } from './celebrations.ts'
import { teamCelebration, groupMove } from './teamCelebrations.ts'
import { personality } from './personality.ts'
import type { Reaction } from './personality.ts'
import { clamp, mix } from './pixels.ts'
import { CX, fromScreen, projectWorld, SIDE } from './projection.ts'

export type Act={kind:StageMove;t:number;side?:number}
export type Performer={player:Player;act?:Act}
export const danceLength=152
export const showLength=188
export const boothLength=192
export const victoryLength=210
export const victoryDelay=(move:Celebration,i:number)=>move==='boulder'||move==='ears'||groupMove(move)?0:i*3
export const shadowVictory=(team:Team)=>team.logo==='kruck'
const start=(s:Snapshot)=>s.exhibition?14:23
const duration=(s:Snapshot)=>s.exhibition?96:danceLength
const partnerDelay=(s:Snapshot)=>s.exhibition?4:9
export function saluteCrossed(from:number,to:number,length=danceLength){
  return salutes.some(t=>from<t*length&&t*length<=to)
}

// Evaluate the actual score window when advancing live or replay ticks.
// Never schedule future sounds that could outlive a pause or a skipped play.
export function scoreSalute(s:Snapshot,from:number,to:number){
  const event=scored(s)
  if(!event||event.team==null||!mice(s.teams[event.team]))return false
  const frank=s.players.find(p=>p.name==='Frank Patrone'&&p.active&&p.team===event.team)
  if(!frank||s.ball.holder===frank.id)return false
  const delay=s.winner===frank.team||event.player===frank.id?0:partnerDelay(s)
  const at=event.tick+start(s)+delay
  return saluteCrossed(from-at,to-at,duration(s))
}
const smooth=(t:number)=>clamp(t)**2*(3-2*clamp(t))
const mice=(team:Team)=>team.logo==='mice'||team.logo==='mice25'

// A name follows a player through substitutions, either Mice roster and
// custom team names. The optional inbound rule is independent of this choice.
export function signatureMove(p:Player,team:Team,roll:number,big=false,win=false):Celebration {
  if(p.name==='Tyler Herd')return 'doublePoint'
  if(p.name==='Daniel McCullough')return 'babyOil'
  const routine=teamCelebration(team)
  if(win&&routine)return routine
  const style=personality(p)
  if(team.logo==='vatos')return 'vatos'
  if(mice(team)&&p.name==='Frank Patrone')return 'fnphtw'
  if(team.logo==='bobblers'&&(win||big||roll<.76))return 'boulder'
  if(mice(team)){
    if(p.name==='Ben Martinsen')return win||big||roll<.80?'doublePump':'ears'
    if(win||big||roll<.74)return 'ears'
  }
  // Players around the league occasionally borrow Ben's jump.
  if(roll>(style==='goofball'?.68:style==='cool'||style==='veteran'?.94:.86))return 'doublePump'
  if(style==='cool')return big?'point':'cool'
  if(style==='veteran')return big?'pump':roll<.52?'cool':'point'
  if(style==='hype')return big||roll<.52?'spread':'pump'
  if(style==='competitor')return big||roll<.6?'pump':'point'
  return roll<.39?'point':big||roll<.59?'spread':'pump'
}

// Pixel reach through a full cycle in a front-facing victory line.
// Keep each athlete's hands and shoes clear, even with eight teammates.
const reach:Record<Celebration,[number,number]>={
  summit:[32,32],crown:[32,32],bdt:[32,32],freak:[32,32],reap:[33,33],sleigh:[32,32],
  chomp:[32,32],harvest:[32,32],hop:[33,33],scoot:[33,33],gallop:[32,32],claws:[33,33],
  ears:[33,33],cool:[27,26],boulder:[19,58],pump:[34,27],
  point:[51,22],spread:[53,53],doublePump:[31,31],five:[45,30],
  vatos:[51,32],fnphtw:[44,32],doublePoint:[34,34],babyOil:[65,37],
}
export const lineupWidth=588
export function victoryPoses(roster:Player[],team:Team){
  const moves=roster.map(p=>signatureMove(p,team,((p.number*31+7)%100)/100,true,true))
  const span=(kind:Celebration)=>reach[kind][0]+reach[kind][1]+1
  let occupied=moves.reduce((n,kind)=>n+span(kind),0)
  // Prefer a narrower fist pump to shrinking the sprites on a full bench.
  for(const wide of ['spread','point'] as const){
    for(let i=0;i<moves.length&&occupied+2*moves.length>lineupWidth;i++){
      if(moves[i]!==wide||roster[i].name==='Ben Martinsen')continue
      moves[i]='pump'
      occupied-=span(wide)-span('pump')
    }
  }
  const gap=Math.min(36,(lineupWidth-occupied)/moves.length)
  let x=(lineupWidth-occupied-gap*(moves.length-1))/2
  return moves.map(kind=>{
    const place={kind,x:Math.round(x+reach[kind][0])}
    x+=span(kind)+gap
    return place
  })
}

// A visual choice never consumes a simulation random number.
function roll(p:Player,event:RuleEvent){
  let n=Math.imul(event.tick+1,0x45d9f3b)^Math.imul(p.number+1,0x27d4eb2d)
  n=Math.imul(n^(n>>>16),0x45d9f3b)
  return ((n^(n>>>16))>>>0)/4294967296
}

export function scored(s:Snapshot){
  if(s.phase!=='stoppage'&&s.phase!=='period'&&s.phase!=='final')return
  for(let i=s.events.length-1;i>=0;i--){
    const e=s.events[i]
    if(e.kind==='restart'||e.stat==='void'||e.kind==='opening')return
    if(e.kind==='score'&&e.team!=null&&e.tick<=s.tick)return e
  }
}

const facing=(angle:number)=>({
  x:COURT.sin*Math.cos(angle)+COURT.cos*Math.sin(angle),
  y:-COURT.cos*Math.cos(angle)+COURT.sin*Math.sin(angle),
})
export function celebrationFace(kind:Celebration,side=1){
  return facing(kind==='boulder'?side*1.02:kind==='point'?-side*.43:
    kind==='chomp'?side*.54:kind==='scoot'?side*.55:kind==='gallop'?side*.32:0)
}
function turn(dir:V2,toward:V2,amount:number){
  const a=Math.atan2(dir.y,dir.x),delta=Math.atan2(toward.y,toward.x)-a
  const angle=a+Math.atan2(Math.sin(delta),Math.cos(delta))*amount
  return {x:Math.cos(angle),y:Math.sin(angle)}
}

// Most finishes leave the shooter facing the dome, with their back to
// the camera. Turn toward the sideline during the appeal or wince and
// settle back before the next play.
export function reactionFace(face:V2,r:Reaction,tick:number){
  if(!r.stopped || r.kind==='tired')return face
  const age=tick-r.tick
  const weight=smooth((age-4)/22)*(1-smooth((age-94)/26))
  if(!weight)return face
  const side=face.x*COURT.cos+face.y*COURT.sin<0?-1:1
  return turn(face,facing(side*.31),weight)
}

// The whistle freezes the referee and the ball. Only the presentation copy
// comes down to the mat, turns to the crowd or takes a step to meet a hand.
export function afterPlay(s:Snapshot){
  if(s.phase!=='stoppage'&&s.phase!=='period'&&s.phase!=='final')return
  const event=scored(s)
  const age=event?s.tick-event.tick:s.stopped??0
  if(!age)return
  const takeoff=start(s)
  const land=clamp(age/takeoff),blend=smooth(land)
  const actors=new Map<number,Performer>()
  for(const p of s.players){
    if(!p.active||p.id===s.ball.holder)continue
    const player={...p,p:{...p.p,z:p.p.z*(1-land*land)}}
    if(land===1){
      player.v=vec();player.grounded=true;player.compress=0
      player.pose='idle';player.poseAge=0;player.poseTicks=0
    }
    actors.set(p.id,{player})
  }
  if(!event)return actors
  const teammates=s.players.filter(p=>p.active&&p.team===event.team)
  if(!teammates.length)return actors
  const lead=teammates.find(p=>p.id===event.player)??teammates[0]
  const team=s.teams[lead.team],win=s.winner===lead.team,big=win||event.value===3||s.clock===0&&s.mode==='league'
  if(win&&shadowVictory(team))return actors
  const other=teammates.find(p=>p!==lead)
  const a=projectWorld({...lead.p,z:0}),b=other?projectWorld({...other.p,z:0}):a
  const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2}
  // Only pair teammates if each can get there in a short step.
  const solo=(p:Player)=>p.name==='Tyler Herd'||p.name==='Daniel McCullough'
  const routine=teamCelebration(team)
  const five=!!other&&!(win&&routine)&&!solo(lead)&&!(win&&solo(other))&&!mice(team)&&team.logo!=='bobblers'&&team.logo!=='vatos'&&Math.abs(a.x-b.x)<135&&
    Math.abs(a.y-b.y)<49&&center.x>69&&center.x<567&&(big||roll(lead,event)<(routine?.18:.45))
  // Use the scorer's roll for both partners. Keep the close high five on
  // regular plays, but always play the club's routine on a win.
  const together=routine&&!five&&(big||roll(lead,event)<.68)
  for(const p of teammates){
    const player=actors.get(p.id)?.player
    if(!player)continue
    const move=five?'five':together&&!solo(p)?routine:signatureMove(p,team,roll(p,event),big,win)
    const kind=move==='babyOil'&&p!==lead&&!win?'pump':move
    const left=(a.x<=b.x)===(p===lead)
    const outward=kind==='vatos'||kind==='fnphtw'
    const side=kind==='babyOil'?(projectWorld(p.p).x>CX?1:-1):
      five||together?(left?-1:1):outward&&other?(left?1:-1):center.x>340?-1:1
    if(kind==='babyOil'){
      // Step back onto the fabric after a shot near the rim. Only the
      // actor moves, keeping the restart and recorded shot untouched.
      const radius=Math.hypot(p.p.x,p.p.y)
      const step=mix(1,Math.min(1,(COURT.black-1.5)/Math.max(1,radius)),blend)
      player.p.x*=step
      player.p.y*=step
    }
    if(five){
      const at=fromScreen(center.x+side*1.87*SIDE,center.y)
      player.p.x=mix(p.p.x,at.x,blend)
      player.p.y=mix(p.p.y,at.y,blend)
    }
    player.face=turn(s.renderFacing?.[p.id]??p.face,celebrationFace(kind,side),blend)
    const delay=five||together||win||p===lead?0:partnerDelay(s)
    const t=clamp((age-takeoff-delay)/duration(s))
    actors.set(p.id,{player,act:{kind,t,side}})
  }
  return actors
}

/** Extend only a viewer's copy. The recorded call, decisive frame,
 * automatic highlight and game clock all end at their original tick. */
export function withReactions(frames:Snapshot[]){
  const last=frames.at(-1)
  if(!last||!scored(last)||last.stopped)return frames
  if(last.winner!=null&&shadowVictory(last.teams[last.winner]))return frames
  const out=frames.slice()
  for(let age=2;age<=showLength;age+=2){
    const tick=last.tick+age
    out.push({...last,tick,stopped:age,windup:undefined,hustle:undefined,
      contacts:last.contacts.filter(c=>tick-c.tick<=120)})
  }
  return out
}
