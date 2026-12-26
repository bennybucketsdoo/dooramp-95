import { COURT, HZ, PHYSICS } from '../preset.ts'
import { bodyPoint, surfaceAt } from '../physics/index.ts'
import { vec, type Player } from '../shared.ts'
import { canGroundKick } from './groundKick.ts'
import { distance, pose, toward, type Game } from './model.ts'

const center={x:0,y:0},goal={x:0,y:COURT.goalY}
export const onBed=(p:Player)=>Math.hypot(p.p.x,p.p.y)<=COURT.springs &&
  p.feet.some(f=>f.surface==='mat'||f.surface==='springs')
// One short step past the springs keeps both feet, and the next takeoff,
// on the black. A player already bouncing stops at their own landing.
export const walkingOn=(g:Game,p:Player)=>p.grounded && g.ref.firstJump &&
  g.ref.restartPlayer===p.id && g.ref.launchTick[p.id]<0 && Math.hypot(p.p.x,p.p.y)>5.1 &&
  (!onBed(p) || g.tick-p.landTick<Math.round(.34*HZ))

export const plantedPop=(g:Game,id:number)=>(g.agents[id].plantUntil??-1)>=g.tick

export function popHint(g:Game,p:Player):[string,string]|undefined{
  if(g.agents[p.id].popping && g.ref.status!=='live')
    return ['POP UP',g.ref.inbound?'STEP ONTO THE MAT':p.grounded?'PLANT FOR THE KNEE POP':'FINISH THE BOUNCE AND LAND']
  if(g.ball.holder==null && plantedPop(g,p.id))
    return ['KNEE POP',g.ref.status==='live'?'WAIT FOR THE CATCH':'WATCH THE REBOUND']
}

// A non-live carrier briefly has empty hands during an automatic bobble.
// E can start the plant during that return, without creating an extra toss.
function returningBobble(g:Game,p:Player){
  const release=g.ref.lastRelease
  return release?.action==='bobble' && release.player===p.id && g.ref.lastTouch===p.id &&
    release.tick===g.agents[p.id].lastBobble && g.tick-release.tick<.85*HZ
}

// A loose ball on the bed can also start a pop. Leave a teammate's
// dribble alone, and never take a shot, pass or live ball for this move.
export function canGroundPop(g:Game,p:Player){
  const {ref:r,ball:b}=g
  return p.active && r.status!=='live' && (r.mat || returningBobble(g,p)) && !r.inbound && r.phase==='play' &&
    !r.attempt && !r.shot && !r.penalty && r.possession===p.team && !g.pass &&
    b.holder==null && r.holder==null && (r.entitled==null || r.entitled===p.team) &&
    Math.hypot(p.p.x,p.p.y)<=COURT.springs && distance(b.p,p.p)<=1.8 &&
    Math.hypot(b.p.x,b.p.y)<=COURT.springs &&
    !g.players.some(q=>q.active && q.team===p.team && plantedPop(g,q.id))
}

export function preparePop(g:Game,p:Player){
  const {tick,ball:b,ref:r}=g,a=g.agents[p.id]
  if(a.plantUntil!=null){
    if(a.plantUntil>=tick && b.holder==null && r.possession===p.team && !r.shot &&
       (r.status!=='live' || r.lastTouch===p.id) && distance(p.p,b.p)<2.4)return true
    delete a.plantUntil
  }
  if(b.holder===p.id)return false
  if((!a.popping && !a.current.redirect) || !canGroundPop(g,p)){
    delete a.popping
    return false
  }
  a.popping=true
  if(returningBobble(g,p) || !p.grounded || !onBed(p))return true
  if(canGroundKick(g,p)){
    // Scoop a resting ball into the same short push-down used on an inbound.
    const hand=bodyPoint(p,'hands')
    b.scoop={tick,duration:18,offset:vec(b.p.x-hand.x,b.p.y-hand.y,b.p.z-hand.z)}
    b.holder=r.holder=r.lastTouch=p.id
    b.v=vec()
    a.got=g.lastAction=tick
    pose(p,'hold')
  }else{
    // A ball already rebounding off the mat can meet the knee directly.
    delete a.popping
    a.plantUntil=tick+HZ
  }
  return true
}

// Turn toward open fabric near the rim. After release, hold the original
// stance so the ball and the rising knee meet at a fixed spot.
export function popFace(p:Player){
  const facing=toward(p.p,goal)
  const spot=kneeOffset(facing)
  return surfaceAt(p.p.x+spot.x,p.p.y+spot.y)==='mat'?facing:toward(p.p,center)
}
function kneeOffset(face:Player['face']){
  return vec(face.x*.94+face.y*.26,face.y*.94-face.x*.26,2.64)
}
export function kneeReach(p:Player){
  return {player:p.id,part:'knee' as const,action:'pop' as const,offset:kneeOffset(p.face),
    radius:.21+(p.popUps-7)*.012}
}

// A scooped ball can already have a mat touch from before the push-down.
// Never raise the knee into the outgoing ball.
export function popRebounded(g:Game,p:Player){
  const release=g.ref.lastRelease
  return g.ref.mat && (release?.player!==p.id || release.action!=='mat' ||
    g.recent.some(c=>c.kind==='bounce' && c.tick>release.tick && c.surface==='mat'))
}

// Drive the ball into the bed and let gravity and the normal mat collision
// supply the rebound. The falling ball must still intersect the knee.
export function popDrop(g:Game,p:Player){
  const from=bodyPoint(p,'hands'),knee=kneeOffset(p.face)
  const down=13.6,gravity=COURT.gravity
  const impact=Math.sqrt(down*down+2*gravity*(from.z-COURT.ball))
  const strike=(impact-down)/gravity
  const rise=impact*PHYSICS.matRestitution
  const fall=Math.sqrt(Math.max(0,rise*rise-2*gravity*(knee.z+.52-COURT.ball)))
  const duration=strike+(rise+fall)/gravity
  const speedTime=strike+(duration-strike)*(1-PHYSICS.fabricGrip)
  const v=vec((p.p.x+knee.x-from.x)/speedTime,(p.p.y+knee.y-from.y)/speedTime,-down)
  const a=g.agents[p.id]
  a.matAt=g.tick
  a.plantUntil=g.tick+Math.ceil((duration+.32)*HZ)
  pose(p,'bobble',24)
  return {from,v,lock:Math.ceil((strike+.04)*HZ)}
}
