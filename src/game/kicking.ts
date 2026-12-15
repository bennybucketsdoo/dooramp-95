import { TIMING } from '../preset.ts'
import { assisted } from './assists.ts'
import { specialty } from './specialties.ts'
import type { Game, KickTarget } from './model.ts'

// The foot swings just ahead of the predicted arrival. A tap opens a short
// contact window. The swept foot still has to intersect the real ball.
export function kickTiming(g:Game,target:KickTarget,at=g.tick){
  const help=assisted(g,g.players[target.from],'kicking')
  const bonus=target.low && g.pass && specialty(g.players[g.pass.to])==='kicker'?3:0
  const window=target.low?(help?TIMING.assistedKickWindow:TIMING.kickWindow)+bonus:
    (help?TIMING.assistedDropWindow:TIMING.dropWindow)
  const late=Math.min(6,window)
  const delta=at-(target.arrive-TIMING.kickLead)
  const grade=delta < -window?'EARLY':delta>late?'LATE':'ON TIME'
  return {delta,window,late,grade}
}
export function swinging(g:Game,target:KickTarget){
  return target.kickAt!=null && kickTiming(g,target,target.kickAt).grade==='ON TIME' &&
    g.tick>=target.arrive-4 && g.tick<=target.arrive+7
}
