import { shotWindow } from './shooting.ts'
import { COURT, HZ, TIMING } from '../preset.ts'
import { assisted } from './assists.ts'
import { fixedTeam } from './model.ts'
import { specialty } from './specialties.ts'
import type { Game, Pass } from './model.ts'

// The foot swings just ahead of the predicted arrival. A tap opens a short
// contact window. The swept foot still has to intersect the real ball.
export function kickTiming(g:Game,target:Pass,at=g.tick){
  const passer=g.players[target.from]
  const help=assisted(g,fixedTeam(g,passer.team)?g.players[target.to]:passer,'kicking')
  const bonus=target.low && specialty(g.players[target.to])==='kicker'?3:0
  // Use the predicted contact point so the green band stays put in flight.
  const radius=target.kickRadius??shotWindow(3,{x:0,y:0})
  const ticks=Math.max(1,Math.floor(radius*HZ/COURT.gravity))
  const late=ticks
  const window=ticks+bonus+(help?1:0)
  const delta=at-(target.arrive-TIMING.kickLead)
  const grade=delta < -window?'EARLY':delta>late?'LATE':'ON TIME'
  const half=(window+late)/2
  const vz=-(delta+(window-late)/2)*COURT.gravity/HZ
  return {delta,window,late,grade,vz,radius:half*COURT.gravity/HZ}
}
export function swinging(g:Game,target:Pass){
  return target.kickAt!=null && kickTiming(g,target,target.kickAt).grade==='ON TIME' &&
    g.tick>=target.arrive-4 && g.tick<=target.arrive+7
}
