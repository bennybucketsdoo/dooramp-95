import { HZ, PHYSICS, PRESET, overall } from '../preset.ts'
import { benReturn, closeTimeout, nextQuarterBen, requestTimeout, substitute } from '../rules/book.ts'
import { other } from '../shared.ts'
import type { Player, TeamId } from '../shared.ts'
import { teamHuman, type Game } from './model.ts'

export const fatigue=(player:Player)=>Math.max(0,1-player.energy/PHYSICS.fatigueThreshold)

/** Change this match's copy only, including the rating used by CPU rotations. */
export function limitMobility(p:Player){
  p.speed=Math.max(0,p.speed-1)
  p.jump=Math.max(0,p.jump-1)
  p.ovr=overall([p.name,p.number,p.speed,p.jump,p.shooting,p.popUps,p.defense,p.control,
    p.stamina,p.signature,p.skin,p.hair])
}

/** Live action costs energy. Waiting at a whistle or in a menu costs nothing. */
export function exertion(g:Game){
  if(g.practice!=null || g.ref.phase!=='play')return
  for(const p of g.players){
    if(!p.active){
      p.energy=Math.min(100,p.energy+(1.31+.07*(p.stamina-2))/HZ)
      continue
    }
    const input=g.agents[p.id].current
    const run=Math.min(1,Math.hypot(p.v.x,p.v.y)/PHYSICS.matSpeed)
    const contest=g.ref.possession!==p.team && (input.toss || input.shoot)
    const load=.30+.23*run+(contest ? .12 : 0)+(input.pump ? .10 : 0)
    // Level 2 keeps the baseline drain. Each level changes it by 15.2%.
    const rate=1+(2-p.stamina)*.152
    p.energy=Math.max(0,p.energy-load*rate/HZ)
  }
}
export function rest(g:Game,points:number){
  for(const p of g.players)p.energy=Math.min(100,p.energy+points)
}

/** Rate both sides of a swap the same way. Once reasonably fresh, an
 * extra point of energy matters much less than skill or fit. */
export function benchValue(g:Game,p:Player){
  const plan=g.tactics[p.team]
  const fit=plan==='alley'?p.speed+p.control:plan==='attack'?p.shooting+p.jump:plan==='passing'?2*p.control:
    plan==='pressure'?p.defense+p.speed:(p.popUps+p.defense+p.shooting+p.control)*.5
  return .45*p.ovr+fit*2+2*p.stamina+.12*p.energy-.82*Math.max(0,75-p.energy)
}

/** Use the official lineup, which can include a mandatory Ben return before
 * the players are placed. Never send someone in just to have Ben replace them. */
function rotation(g:Game,team:TeamId,ownTimeout:boolean){
  const r=g.ref
  const interval=r.phase==='period'
  const ben=interval?nextQuarterBen(r):r.benRequired?r.config.ben:null
  const reserved=interval?(r.benchBenNext?r.active[r.benSlot]:benReturn(r)?.out):undefined
  const closing=interval?r.period>=3:r.config.mode==='classic'?
    Math.max(...r.score)>=PRESET.classicTarget-2:r.period>=4 && r.clock<=30*HZ
  const ranked=g.players.filter(p=>p.team===team && !r.injured?.includes(p.id) && p.id!==ben && p.id!==reserved &&
    p.id!==r.shooter && p.id!==r.freeThrow?.player).map(p=>{
    // roster() assigns the four chosen starters the first four IDs.
    const starter=p.id<4
    const rating=benchValue(g,p)+(starter && (closing||interval&&r.period>=2)?4:0)
    return {id:p.id,starter,energy:p.energy,rating}
  }).sort((a,b)=>b.rating-a.rating)
  const floor=ranked.filter(p=>r.active.includes(p.id)).reverse()
  const bench=ranked.filter(p=>!r.active.includes(p.id))
  const changes=[]
  for(const out of floor){
    // One player stays for continuity unless both are exhausted or the
    // closing unit needs to bring two rested starters back together.
    if(changes.length && out.energy>30 && !closing)break
    const i=bench.findIndex(into=>{
      const gain=into.rating-out.rating
      if(out.energy<=(ownTimeout?45:53) && into.energy>=out.energy+24 &&
         (out.energy<=30 || gain>=0))return true
      if(into.energy<70)return false
      // Give a comparable reserve a spell in Q2 even with short quarters.
      // After halftime, favor the strongest pair including rested starters.
      if(interval && r.period===1 && out.starter && !into.starter && gain>=-8)return true
      if(interval || closing)return gain>=(ownTimeout?7:2)
      return !ownTimeout && into.starter && !out.starter && gain>=10
    })
    if(i>=0){
      const [into]=bench.splice(i,1)
      changes.push({out:out.id,into:into.id})
    }
  }
  return changes
}

/** The caller places the team after a restart. During a human timeout its
 * swap callback also transfers live positions, button state and ball locks. */
export function rotateBench(g:Game,swap=(out:number,into:number)=>substitute(g.ref,out,into)){
  const r=g.ref
  if((teamHuman(g,0) && teamHuman(g,1)) || g.practice!=null || r.penalty)return
  const needTimeout=r.phase==='inbound' && r.timeout===null
  const interval=r.phase==='period' && !r.freeThrow
  const foulShot=r.phase==='freeThrow' && !r.attempt?.released
  if(!needTimeout && !interval && !foulShot && typeof r.timeout!=='number')return
  if(needTimeout && (teamHuman(g,r.possession) || !r.timeouts[r.possession]))return
  for(const team of [r.possession,other(r.possession)]){
    if(teamHuman(g,team))continue
    const ownTimeout=needTimeout && team===r.possession
    const changes=rotation(g,team,ownTimeout)
    if(ownTimeout && (!changes.length || !requestTimeout(r,team)))return
    for(const {out,into} of changes)swap(out,into)
  }
  if(needTimeout){
    closeTimeout(r)
    rest(g,5)
  }
}
