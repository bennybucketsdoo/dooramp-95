import { HZ, PRESET } from '../preset.ts'
import { defaultConfig } from '../fixture.ts'
import { neutral } from '../shared.ts'
import type { Hustle, Input, Pair, Snapshot, Stamina, V2, Windup } from '../shared.ts'
import { beginInbound } from '../rules/index.ts'
import { createGame, lineUp } from './flow.ts'
import { snapshot } from './model.ts'
import type { Game } from './model.ts'
import { stepGame } from './step.ts'
import { effort } from './effort.ts'
import { windup } from './windup.ts'

// Advance once per simulation step, including ticks between recorded frames.
// Keep cuts readable without delaying a catch, action, aim or restart.
function turn(g:Game,previous?:readonly V2[]){
  return g.players.map(p=>{
    const old=previous?.[p.id],{face,pose}=p
    if(old && p.active && g.ball.holder!==p.id && (pose==='run'||pose==='idle'||
      pose==='dive'||pose==='pump'||pose==='land'||pose==='rise'||pose==='fall')){
      const cross=old.x*face.y-old.y*face.x,dot=old.x*face.x+old.y*face.y
      const angle=Math.atan2(cross,dot)
      const limit=(p.grounded?24:19)/HZ
      if(Math.abs(angle)>limit){
        const step=limit*(Math.abs(cross)<1e-8?(p.id%2?-1:1):Math.sign(angle))
        const c=Math.cos(step),s=Math.sin(step)
        return {x:c*old.x-s*old.y,y:s*old.x+c*old.y}
      }
    }
    return {...face}
  })
}

/** Stored visual frames are independent from the live world and referee. */
const still=()=>({tick:-1,facing:[] as V2[],windups:[] as (Windup|undefined)[],hustle:[] as (Hustle|undefined)[]})
export class Replay {
  frames:Snapshot[]=[]
  last:Snapshot[]=[]
  motion=still()
  reset(){ this.frames=[];this.last=[];this.motion=still() }
  present(s:Snapshot):Snapshot {
    if(this.motion.tick===s.tick){
      s.renderFacing=this.motion.facing
      s.windup=this.motion.windups
      s.hustle=this.motion.hustle
    }
    return s
  }
  // Full-game playback needs the same poses without a second instant-replay buffer.
  animate(g:Game){
    if(g.ref.phase==='stoppage' && g.stopped>0) return
    const m=this.motion
    if(m.tick!==g.tick){
      const continuous=m.tick===g.tick-1 && g.start!==g.tick
      m.facing=turn(g,continuous?m.facing:undefined)
      m.windups=g.players.map(p=>windup(g,p))
      m.hustle=g.players.map(p=>effort(g,p,m.windups[p.id],continuous?m.hustle[p.id]:undefined))
      m.tick=g.tick
    }
  }
  record(g:Game) {
    if(g.ref.phase==='stoppage' && g.stopped>0) return
    this.animate(g)
    const decision=g.ref.phase==='final' || g.ref.phase==='period' || g.ref.phase==='stoppage'
    if(this.frames.at(-1)?.tick===g.tick || (g.tick%2 && !g.contacts.length && !decision)) return
    this.frames.push(this.present(snapshot(g)))
    const start=g.tick-PRESET.replaySeconds*HZ
    while(this.frames[0]?.tick<start) this.frames.shift()
    if(decision && g.stopped===0) this.last=this.frames.filter(f=>f.tick>=g.start)
  }
  available(){
    return this.last.length>8 && (this.frames.at(-1)?.tick??0)-(this.last.at(-1)?.tick??0)<HZ*2 ? this.last : this.frames
  }
}
export function nearest(frames:Snapshot[],tick:number) {
  let lo=0,hi=frames.length-1
  while(lo<hi){const m=(lo+hi)>>1;if(frames[m].tick<tick)lo=m+1;else hi=m}
  if(lo && tick-frames[lo-1].tick<frames[lo].tick-tick) lo--
  return lo
}
/** Use the actual decision and this possession's recorded frames. A later
 * whistle or an awarded goal must never replay a stale score. */
export function highlight(g:Game,tape:Replay){
  const r=g.ref,shot=r.review?.shot
  if(g.practice!=null || !shot || r.review?.callTick!==g.tick)return
  const event=r.events.slice(-6).find(e=>e.tick===g.tick && e.kind==='score' && e.player===shot.player)
  if(!event || event.rule==='9.1' || event.rule==='8.6')return
  const league=r.config.mode==='league'
  const lead=r.score[shot.team]-r.score[1-shot.team]
  const late=league && r.period>=4 && r.clock<=5*HZ && lead>0 && lead<=shot.value
  const winner=r.winner===shot.team || (late && r.clock===0)
  const buzzer=league && r.clock===0
  if(!shot.rack && shot.value<3 && !winner && !late && !buzzer)return
  const first=Math.max(shot.tick-68,g.tick-164,g.start)
  const frames=tape.last.filter(s=>s.tick>=first)
  if(frames.length<3 || frames.at(-1)?.tick!==g.tick || frames[0].tick>shot.tick)return
  const finish=shot.rack==='alley'?'ALLEY-OOP RACK':shot.rack?'RACK':shot.action==='shot'?'HAND SHOT':shot.action.toUpperCase()
  const title=shot.instant?'INSTANT WIN':winner?'GAME WINNER':buzzer?'AT THE HORN':late?'TAKES THE LEAD':finish
  return {frames,title,player:shot.player,value:shot.value,assist:shot.assist}
}
export type Highlight=NonNullable<ReturnType<typeof highlight>>

// These recordings store inputs, not video. Recreate the original four starters'
// skills alongside the input track so edits to live rosters cannot retime a clip.
type RecordedSkills=readonly [speed:number,jump:number,shooting:number,popUps:number,
  defense:number,control:number,stamina:Stamina]
export function recordedStarters(g:Game,skills:readonly [RecordedSkills,RecordedSkills,RecordedSkills,RecordedSkills]){
  skills.forEach(([speed,jump,shooting,popUps,defense,control,stamina],id)=>{
    Object.assign(g.players[id],{speed,jump,shooting,popUps,defense,control,stamina})
  })
}

/** The two feature plays differ only in the direction held for the redirect. */
export function featuredGame(seed=2013) {
  const g=createGame({humans:2,config:{...defaultConfig,difficulty:'rookie'},seed})
  recordedStarters(g,[
    [10,7,10,9,7,10,3],[9,8,7,8,7,9,2],
    [7,10,10,8,10,9,3],[6,8,4,5,6,5,1],
  ])
  beginInbound(g.ref,0,0)
  lineUp(g)
  return g
}
export function featuredKeys(t:number,bar:boolean): Pair<Input> {
  const a=neutral(),b=neutral()
  a.pump=t<12
  a.toss=t>=46 && t<96
  a.redirect=(t>=106 && t<264) || (t>=283 && t<343)
  a.pass=t>=273 && t<280
  if(a.redirect && t>=283 && bar) a.x=-1
  return [a,b]
}
export function featured(bar=false) {
  const g=featuredGame(), replay=new Replay()
  replay.record(g)
  for(let t=1;t<=500;t++){
    stepGame(g,featuredKeys(t,bar))
    replay.record(g)
    if(g.ref.phase==='stoppage') break
  }
  return {game:g,frames:replay.frames}
}
