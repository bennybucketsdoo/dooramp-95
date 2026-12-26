import { HZ, PRESET } from '../preset.ts'
import { other } from '../shared.ts'
import type { Tactic, TeamId } from '../shared.ts'
import { teamHuman, type Game } from './model.ts'

// The menu stores the user's order. The two players share one live plan,
// so a decision never depends on which teammate's input is sampled first.
export type Coach = {
  changed:number // -1 for a fixed order, 0 for the opening plan
  clock:number
  margin:number
  turnovers:number
}
export const newCoach=():Coach=>({changed:-1,clock:0,margin:0,turnovers:0})
const names:Record<Tactic,string>={
  balanced:'Balanced',pressure:'Pressure',passing:'Pass First',attack:'Shoot First',alley:'Alley Oop',
}
export const planName=(plan:Tactic)=>names[plan]

function turnovers(g:Game,team:TeamId){
  return g.players.reduce((sum,p)=>p.team===team?sum+g.ref.stats[p.id].turnovers:sum,0)
}

/** Read the referee's lineup, which may have changed before the players are
 * placed for the restart. No random draws or changes to player attributes. */
function pick(g:Game,team:TeamId,opening:boolean,interval:boolean):Tactic{
  const r=g.ref,foe=other(team),coach=g.coaches[team]
  const [a,b]=r.active.filter(id=>g.players[id].team===team).map(id=>g.players[id])
  const margin=r.score[team]-r.score[foe]
  const classic=r.config.mode==='classic'
  const duration=r.period>4?r.config.overtime:r.config.quarter
  const late=classic?Math.max(...r.score)>=PRESET.classicTarget-2:
    r.period>=4&&r.clock<=Math.min(30,duration/3)*HZ
  const current=g.tactics[team],ours=r.possession===team
  // At game point, protect a lead or hunt a tying shot. A clean pass
  // can earn three, while the give-and-go uses both players' hands.
  if(late){
    if(margin>0 || (!ours && (classic?r.score[foe]>=PRESET.classicTarget-1:r.clock<=8*HZ)))return 'pressure'
    if(margin<=-3)return 'passing'
    return 'attack'
  }
  // Count playing time so a long whistle doesn't trigger a second change.
  const elapsed=classic?g.tick-coach.changed:coach.clock-r.clock
  const patience=classic?6:Math.min(40,Math.max(10,duration/2))
  if(!opening&&!interval&&elapsed<patience*HZ)return current

  const speed=(a.speed+b.speed)/2,stop=(a.defense+b.defense)/2
  const control=(a.control+b.control)/2,jump=(a.jump+b.jump)/2
  const shooting=(a.shooting+b.shooting)/2,pop=(a.popUps+b.popUps)/2
  const fresh=Math.min(a.energy,b.energy)>=50
  const fit:Record<Tactic,number>={
    balanced:(speed+stop+control+jump+shooting+pop)/6+.45,
    pressure:.7*stop+.3*speed-(fresh?0:2),
    passing:.65*control+.35*jump,
    attack:.75*shooting+.25*pop,
    alley:.45*Math.min(a.control,b.control)+.35*speed+.2*jump-(fresh?0:3),
  }
  const style=g.teams[team].style
  if(style==='pace'||style==='aerial')fit.alley+=1.35
  else if(style==='power')fit.attack+=1
  else fit[style]+=1
  if(!fresh)fit.passing+=1
  if(margin>=3)fit.pressure+=1.7
  if(margin<=-2)fit.attack+=1
  if(!opening){
    const struggling=margin<=coach.margin-3
    const giveaways=margin<=coach.margin&&turnovers(g,team)-coach.turnovers>=2
    if(struggling||giveaways){
      // Simplify a turnover-prone passing game, or move the ball if
      // the current shooter keeps getting stopped.
      fit[current]-=3
      if(current==='alley'||current==='passing')fit.attack+=1.8
      else fit.passing+=1.4
    }else if(!interval)fit[current]+=1.25
  }
  return (Object.keys(fit) as Tactic[]).reduce((best,id)=>fit[id]>fit[best]?id:best)
}

function decide(g:Game,team:TeamId,opening:boolean,interval=false){
  const next=pick(g,team,opening,interval)
  const switched=next!==g.tactics[team]
  if(!opening&&!interval&&!switched)return
  const changed=opening||switched?g.tick:g.coaches[team].changed
  g.tactics[team]=next
  g.coaches[team]={changed,clock:g.ref.clock,margin:g.ref.score[team]-g.ref.score[other(team)],turnovers:turnovers(g,team)}
}

export function setGamePlan(g:Game,team:TeamId,order:Tactic){
  if(!teamHuman(g,team)&&order==='balanced'&&g.practice==null&&!g.setup.fixedPlans){
    decide(g,team,true)
  }else{
    g.coaches[team]=newCoach()
    g.tactics[team]=order
  }
}

export function reviewPlans(g:Game,interval=false){
  if(g.practice!=null||g.ref.phase==='final')return
  for(const team of [0,1] as const){
    if(!teamHuman(g,team)&&g.coaches[team].changed>=0)decide(g,team,false,interval)
  }
}
