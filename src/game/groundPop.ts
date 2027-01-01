import { COURT, HZ, PHYSICS } from '../preset.ts'
import { bodyPoint, predictPlayer, surfaceAt, timeToLand } from '../physics/index.ts'
import { vec, type Player, type Vec } from '../shared.ts'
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

export function canDrop(g:Game,p:Player){
  const {ref:r,ball:b}=g,a=g.agents[p.id]
  return p.active && b.holder===p.id && r.holder===p.id && r.possession===p.team &&
    r.phase==='play' && r.status==='live' && !r.attempt && !r.inbound && !r.shot && !r.penalty &&
    !g.pass && r.mustBobble!==p.id && r.clamp==null && !b.groundSpot && a.charge<0 && a.fire<0 &&
    Math.hypot(p.p.x,p.p.y)<=COURT.springs
}

// Drop in front of the player's feet, turning inward at the rim. No
// magnetism after release: moving away leaves the ball on the mat.
export function dropVelocity(p:Player,from:Vec){
  const landing=predictPlayer(p,timeToLand(p))
  return towardKnee(landing,popFace({p:landing}),from,10).velocity
}

export function popHint(g:Game,p:Player):[string,string]|undefined{
  if(g.ref.lastRelease?.action==='drop' && canGroundPop(g,p) && !g.agents[p.id].popping)
    return ['E','POP AGAIN TO SET A NEW LINE']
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
  return p.active && r.status!=='live' && (r.mat || r.lastRelease?.action==='drop' || returningBobble(g,p)) && !r.inbound && r.phase==='play' &&
    !r.attempt && !r.shot && !r.penalty && r.possession===p.team && !g.pass &&
    b.holder==null && r.holder==null && (r.entitled==null || r.entitled===p.team) &&
    Math.hypot(p.p.x,p.p.y)<=COURT.springs && distance(b.p,p.p)<=1.8 &&
    Math.hypot(b.p.x,b.p.y)<=COURT.springs &&
    !g.players.some(q=>q.active && q.team===p.team && plantedPop(g,q.id))
}

export function preparePop(g:Game,p:Player){
  const {tick,ball:b,ref:r}=g,a=g.agents[p.id]
  const dropped=r.lastRelease?.action==='drop' && r.status!=='live'
  // If the rebound fell short of the knee, recover the low ball for
  // the normal push-down instead of waiting in an empty stance.
  const low=dropped && r.mat && b.p.z<=1.2 && b.v.z<=0 && distance(p.p,b.p)<=1.8
  if(a.plantUntil!=null && low && plantedPop(g,p.id)){
    delete a.plantUntil
    a.popping=true
  }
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
  if(returningBobble(g,p) || !p.grounded || !onBed(p) || dropped && !r.mat)return true
  if(low || canGroundKick(g,p)){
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
export function popFace(p:Pick<Player,'p'>){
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
function towardKnee(spot:Vec,face:Player['face'],from:Vec,down:number){
  const knee=kneeOffset(face),gravity=COURT.gravity
  const impact=Math.sqrt(down*down+2*gravity*(from.z-COURT.ball))
  const strike=(impact-down)/gravity
  const rise=impact*PHYSICS.matRestitution
  const fall=Math.sqrt(Math.max(0,rise*rise-2*gravity*(knee.z+.52-COURT.ball)))
  const duration=strike+(rise+fall)/gravity
  const speedTime=strike+(duration-strike)*(1-PHYSICS.fabricGrip)
  const velocity=vec((spot.x+knee.x-from.x)/speedTime,(spot.y+knee.y-from.y)/speedTime,-down)
  return {velocity,strike,duration}
}

export function popDrop(g:Game,p:Player){
  const from=bodyPoint(p,'hands')
  const {velocity:v,strike,duration}=towardKnee(p.p,p.face,from,13.6)
  const a=g.agents[p.id]
  a.matAt=g.tick
  a.plantUntil=g.tick+Math.ceil((duration+.32)*HZ)
  pose(p,'bobble',24)
  return {from,v,lock:Math.ceil((strike+.04)*HZ)}
}
