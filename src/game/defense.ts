import type { Player } from '../shared.ts'
import type { Game } from './model.ts'

export function stealAllowed(g:Game){
  const {ref:r,ball}=g
  return r.phase==='play' && r.status==='live' && !r.inbound && !r.openingRebound && !r.attempt &&
    !r.penalty && !r.shot && !r.out && r.entitled==null && r.clamp==null && !ball.setupFoot &&
    ball.groundSet==null && (r.config.mode!=='league' || !!r.clock)
}

// The hand can swing behind the shooter's head during a rack. Until the
// release, use the carrier's body for the reach so a windup never hides a
// ball at shoulder contact. Farther out, the carrier can still shield it.
export function closeReach(p:Player,carrier:Player){
  const x=p.p.x-carrier.p.x,y=p.p.y-carrier.p.y
  const gap=Math.hypot(x,y)
  if(gap>3.05 || Math.abs(p.p.z-carrier.p.z)>2.55)return false
  return gap<=2.25 || carrier.face.x*x+carrier.face.y*y>=-.55*gap
}

export function defenseAction(g:Game,p:Player){
  if(g.ref.shot)return 'BLOCK'
  const id=g.ball.holder
  if(id==null)return 'STEAL'
  const owner=g.agents[id]
  if(owner.fire>=0)return 'BLOCK'
  if(owner.charge<0 && !owner.current.shoot)return 'STEAL'
  return stealAllowed(g) && closeReach(p,g.players[id])?'STEAL':'BLOCK'
}
