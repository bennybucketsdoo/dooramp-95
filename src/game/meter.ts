import type { Player } from '../shared.ts'
import { COURT, HZ } from '../preset.ts'
import { finishPoints, finishWindow, shotWindow } from './shooting.ts'
import { fixedTeam, type Game } from './model.ts'

export const kickPeak=HZ/2
export const groundTiming=(elapsed:number)=>(kickPeak-elapsed)*COURT.gravity/HZ

// Samples use the completed simulation tick on screen. The following
// input tick grades the release against that same sample.
export function meterSample(g:Game,p:Player){
  const a=g.agents[p.id]
  if(a.finish && a.charge>=0 && a.fire<0 && (a.current.shoot || a.current.mod)){
    const vz=a.finish==='kick'?groundTiming(g.tick-a.charge):
      p.grounded || a.setupReady===false?14:p.v.z
    return {vz,points:finishPoints(a.finish),window:finishWindow(a.finish,p.p)}
  }
  const pass=g.pass
  if(pass && g.ref.status==='live' && (fixedTeam(g,p.team)?pass.to:pass.from)===p.id && a.current.shoot){
    const target=g.players[pass.to]
    // Show the gather while the pass travels. The first usable release
    // sample is the receiver's actual velocity on the catch.
    return {vz:14,points:1 as const,window:shotWindow(1,target.p)}
  }
}
