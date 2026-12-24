import { HZ } from '../preset.ts'
import { timeToLand } from '../physics/index.ts'
import type { Player } from '../shared.ts'
import { limit, overLine } from './model.ts'
import type { Game } from './model.ts'

// Mirror the diagram for a pop on the other side. Near the center, use
// the teammate's current wing so the pair don't run through each other.
export function leadSide(lead:Player,wing:Player){
  return Math.abs(lead.p.x)>.85?Math.sign(lead.p.x):-Math.sign(wing.p.x||1)
}

// Follow the actual pair of passes, including a user-directed first pass.
// Nothing here grants a catch, clears a forwarding line or awards a shot.
export function trackAlley(g:Game){
  const {ref:r,pass,alley}=g
  if(r.phase!=='play'||r.status!=='live'||r.shot||r.entitled!=null||g.tactics[r.possession]!=='alley'||
    (alley&&(g.players[alley.lead].team!==r.possession||g.tick-alley.tick>3*HZ))){
    delete g.alley
    return
  }
  if(pass?.tick===g.tick){
    if(alley&&pass.from===alley.wing&&pass.to===alley.lead){
      alley.returning=true
    }else if(!pass.redirect&&!pass.low&&!pass.tip){
      const lead=g.players[pass.from],wing=g.players[pass.to]
      g.alley={lead:lead.id,wing:wing.id,side:leadSide(lead,wing),tick:g.tick,returning:false}
    }else delete g.alley
  }else if(alley&&!pass){
    const receiver=alley.returning?alley.lead:alley.wing
    if(g.ball.holder!==receiver&&r.lastRelease?.action!=='bobble')delete g.alley
  }
}

// Commit the first passer to the front corner on their original side.
// Account for drift to the next landing, so the cut stays on the mat.
export function alleyCut(p:Player,side:number){
  const t=Math.max(.1,timeToLand(p))
  const x=side*2.65-p.p.x-p.v.x*t,y=4.25-p.p.y-p.v.y*t
  return limit(x/3.5,y/3.5)
}

// A late feed can still be caught normally, even if a header would be
// reviewed for forwarding on the next jump.
export const lobWindow=.32
export function alleyHint(g:Game,pass:string,header:string):[string,string]|undefined {
  if(g.tactics[g.ref.possession]!=='alley'||g.alley?.returning||g.ref.openingRebound)return
  if(!g.alley)return [pass,'ALLEY OOP   PASS WIDE']
  const lead=g.players[g.alley.lead]
  if(overLine(g,lead)||timeToLand(lead)<=lobWindow)return [pass,'RETURN FOR A CATCH']
  return [pass+'+'+header,'RETURN FOR A HEADER']
}
