import { HZ, PHYSICS } from '../preset.ts'
import { closeTimeout, requestTimeout, substitute } from '../rules/book.ts'
import type { Player, TeamId } from '../shared.ts'
import type { Game } from './model.ts'

export const fatigue=(player:Player)=>Math.max(0,1-player.energy/PHYSICS.fatigueThreshold)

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

/** Prioritize freshness, then the skills the coach is asking for. */
function value(g:Game,p:Player){
  const plan=g.tactics[p.team]
  const fit=plan==='alley'?p.speed+p.control:plan==='attack'?p.shooting+p.jump:plan==='passing'?2*p.control:
    plan==='pressure'?p.defense+p.speed:(p.popUps+p.defense+p.shooting+p.control)*.5
  return p.energy+fit*2+2*p.stamina
}

/** Called only between a restart decision and placing the four players.
 * Use the referee's active list as it includes any required quarter starter. */
export function rotateBench(g:Game){
  const r=g.ref
  if(g.setup.humans===2 || g.practice!=null || (r.phase!=='inbound' && r.phase!=='freeThrow'))return
  const active=(p:Player)=>r.active.includes(p.id)
  const eligible=(p:Player)=>p.id!==r.shooter && !(r.benRequired && p.id===r.config.ben)
  const tired=(team:TeamId,limit:number)=>g.players.filter(p=>p.team===team && active(p) && eligible(p) && p.energy<=limit)
    .sort((a,b)=>a.energy-b.energy)
  const fresh=(team:TeamId,out:Player)=>g.players.filter(p=>p.team===team && !active(p) && p.energy>=out.energy+24)
    .sort((a,b)=>value(g,b)-value(g,a))[0]
  let timeout=false
  if(r.phase==='inbound'){
    const team=r.possession
    if(team<g.setup.humans || !r.timeouts[team])return
    const candidate=tired(team,45)[0]
    if(!candidate || !fresh(team,candidate) || !requestTimeout(r,team))return
    timeout=true
  }
  for(const team of [0,1] as const){
    if(team<g.setup.humans)continue
    // Keep one player on the floor for continuity unless both are exhausted.
    // At an opponent's timeout, use a smaller threshold to avoid a wholesale swap.
    const threshold=timeout ? (team===r.possession?45:36) : 53
    let changed=false
    for(const out of tired(team,threshold)){
      if(changed && out.energy>30)break
      const into=fresh(team,out)
      if(into && substitute(r,out.id,into.id))changed=true
    }
  }
  if(timeout){
    closeTimeout(r)
    rest(g,5)
  }
}
