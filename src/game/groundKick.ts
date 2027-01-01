import { bodyPoint, matHeight, surfaceAt } from '../physics/index.ts'
import { COURT } from '../preset.ts'
import { clockSurface } from '../rules/book.ts'
import { vec, type Player } from '../shared.ts'
import { distance, flash, pose, type Game } from './model.ts'

const onBed=(p:{x:number;y:number})=>surfaceAt(p.x,p.y)==='mat'||surfaceAt(p.x,p.y)==='springs'
export function canGroundKick(g:Game,p:Player){
  const {ball:b,ref:r}=g
  return p.active && r.possession===p.team && r.phase==='play' && !r.inbound && !r.attempt && !r.penalty &&
    !r.shot && !g.pass && !g.agents[p.id].lostKick && b.holder==null && r.holder==null &&
    onBed(b.p) && onBed(p.p) && distance(b.p,p.p)<=1.8 &&
    b.p.z<=matHeight(g.players,b.p.x,b.p.y)+COURT.ball+.32 && Math.abs(b.v.z)<4 &&
    (b.ignore!==p.id || g.tick>=b.ignoreUntil)
}

// A trapped ball is still on the trampoline. It follows the mat and never
// goes through the shooter's hands or counts as an airborne redirect.
export function takeGroundKick(g:Game,p:Player){
  const {ball:b,ref:r, tick:t}=g,a=g.agents[p.id]
  b.groundSpot={x:b.p.x,y:b.p.y}
  b.groundSet=1
  b.v=vec()
  b.holder=r.holder=p.id
  b.crossing=false
  delete b.scoop
  delete b.shotFrom
  r.lastTouch=p.id
  r.lastRelease=r.groundDeadline=r.kicker=r.groundTick=null
  r.mat=true
  a.finish='kick'
  a.setupReady=true
  a.charge=a.got=g.lastAction=t
  a.fire=a.passUntil=a.redirectUntil=-1
  delete a.lastMeter
  delete a.meterVz
  delete a.meterWindow
  clockSurface(r,'mat')
}

export function setGroundKick(g:Game,p:Player){
  const b=g.ball,a=g.agents[p.id]
  // When carrying a non-live ball onto the bed, settle it by the shoe
  // before the same timed ground swing becomes available.
  if(g.ref.inbound || !onBed(p.p)){a.charge=g.tick;return}
  if(!b.groundSpot){
    const foot=bodyPoint(p,'foot')
    b.groundSpot=onBed(foot)?{x:foot.x,y:foot.y}:{x:p.p.x,y:p.p.y}
    a.charge=g.tick
  }
  b.groundSet=Math.min(1,(b.groundSet??0)+1/18)
  if(b.groundSet===1){
    // Stepping on before selecting a kick starts a hand-carry deadline.
    // It ends as soon as the ball rests on the mat beside the shoe.
    g.ref.groundDeadline=null
    g.ref.mat=true
    clockSurface(g.ref,'mat')
  }
}

export function challengeGroundKick(g:Game,kicker:Player){
  const {ball:b,ref:r,tick:t}=g,a=g.agents[kicker.id]
  if(a.finish!=='kick' || b.groundSet!==1 || !b.groundSpot)return false
  const opponent=g.players.find(q=>{
    if(!q.active || q.team===kicker.team || g.freeze.includes(q.id))return false
    const d=distance(q.p,b.p),def=g.agents[q.id]
    const reaching=def.stealAt===t || def.blockUntil>=t
    return d<.68 && q.p.z<.55 || reaching && d<1.9 && q.p.z<1.1
  })
  if(!opponent && distance(kicker.p,b.p)<=2.1)return false
  const dx=b.p.x-kicker.p.x,dy=b.p.y-kicker.p.y,len=Math.hypot(dx,dy)||1
  b.holder=r.holder=null
  b.ignore=kicker.id
  b.ignoreUntil=t+20
  b.v=vec(dx/len*5,dy/len*5,4)
  delete b.groundSpot
  delete b.groundSet
  a.lostKick=true
  a.fire=a.charge=-1
  delete a.finish
  delete a.setupReady
  if(opponent){
    pose(opponent,'steal',22)
    r.lastTouch=opponent.id
    flash(g,'KICK DISRUPTED',65)
  }
  return true
}
