import {COURT} from '../preset.ts'
import type {Ball,Vec} from '../shared.ts'
import {projectBall} from '../physics/flight.ts'
import {clamp, point, lerp} from './pixels.ts'
import {dome} from './dome.ts'

// Reserve just over twenty pixels at the far left yard limit for an airborne
// save. The rightmost climbing bar and its bolt still fit at the other end.
export const CX=264, CY=300, SX=25.1, SY=14.6, SZ=17.5
// The player model uses a steeper local projection than the court. Both
// the rig and its planted steps need the same pixels-per-foot values.
export const SIDE=20.2, DOWN=10.1
/** The broadcast frame shares its planar rotation with the controls. */
export const depth=(x:number,y:number)=>COURT.sin*x-COURT.cos*y
// Open up the grass between the far rim and the goal. Project everything
// beyond it together so the ball and its impacts stay on the painted bars.
const lift=10, gap=COURT.goalY-COURT.ring
const flat=(x:number,y:number,z:number)=>point(CX+(COURT.cos*x+COURT.sin*y)*SX,
  CY+depth(x,y)*SY-z*SZ)
const courtPoint=(x:number,y:number,z:number)=>{
  const p=flat(x,y,z)
  return point(p.x,p.y-lift*clamp((y-COURT.ring)/gap))
}

// Project the fixed scoring plane onto the upper panel of the climbing
// frame. Interpolate the offset along each marked rail, so a strike anywhere
// on the bar and its replay flash land on the same pixel. The camera eases
// back to the ordinary court projection behind the near face of the dome.
const {l,r,low}=dome.opening
const offset=(anchor:typeof low,x:number,z:number)=>{
  const p=courtPoint(x,COURT.goalY,z)
  return point(anchor.x-p.x,anchor.y-p.y)
}
const left=offset(l,-COURT.halfWidth,COURT.top)
const right=offset(r,COURT.halfWidth,COURT.top)
const base=offset(low,0,COURT.tip)
const reach=COURT.domeY-COURT.goalY
// Keep the side fences in place, even at the height of the crossbar.
// The approach is a trapezoid on the lawn. Its slanted sides follow the
// gap between the left post and the nearest yard walls (95 pixels away).
const center=courtPoint(0,COURT.goalY,0)
const across=(x:number,y:number)=>x-center.x+(y-center.y)*.5
const edge=94,falloff=edge-COURT.halfWidth*(SX*COURT.cos+SY*COURT.sin*.5)
export function world(x:number,y:number,z=0){
  const p=courtPoint(x,y,z)
  if(y<=COURT.ring||y>=COURT.domeY)return p
  const side=across(p.x,p.y+z*SZ)
  const w=clamp(Math.min((y-COURT.ring)/gap,(COURT.domeY-y)/reach,(edge-Math.abs(side))/falloff))
  if(!w)return p
  const h=clamp((z-COURT.tip)/(COURT.top-COURT.tip))
  const shift=h?lerp(base,lerp(left,right,clamp(.5+x/(2*COURT.halfWidth*h))),h):base
  return point(p.x+w*shift.x,p.y+w*shift.y)
}
export const projectWorld=(p:Vec)=>world(p.x,p.y,p.z)

// The ground projection changes slope at the rim and the goal. Applying it
// to a shot every tick made even a clean throw hook up at the lower bolt.
// Anchor the screen arc at the actual ballistic crossing and distribute
// the camera offset along it. A miss keeps its own point outside the panel.
export function shotPoint(ball:Ball, seconds=0){
  const {shotFrom:from,v}=ball
  const p=seconds?projectBall(ball,seconds):ball.p
  if(!from || ball.holder!=null || v.y<=0 || from.y>COURT.ring || p.y>=COURT.goalY+2)
    return projectWorld(p)
  const remaining=(COURT.goalY-ball.p.y)/v.y
  const gate=projectBall(ball,remaining)
  const mark=projectWorld(gate),plain=flat(gate.x,gate.y,gate.z)
  const offsetY=mark.y-plain.y
  // Start as late as possible while retaining at least 20% of the original
  // downward acceleration on screen. This keeps the ball close to defenders
  // without allowing a second upward turn. Fast shots start at release.
  const span=Math.sqrt(2*Math.abs(offsetY)/(.8*COURT.gravity*SZ))
  const duration=(COURT.goalY-from.y)/v.y
  const t=Math.max(0,1-(remaining-seconds)/Math.min(duration,span))
  const bend=Math.min(1,(duration/span)**2)
  const b=flat(p.x,p.y,p.z)
  const arc=point(b.x+t*t*(mark.x-plain.x),b.y+t*(1-bend*(1-t))*offsetY)
  // Let the whole ball clear the plane before blending misses back into
  // the yard. Any real contact ends this projection immediately.
  const behind=clamp((p.y-COURT.goalY-2*COURT.ball)/(2-2*COURT.ball))
  return behind?lerp(arc,projectWorld(p),behind):arc
}

// Keep a shot's shadow down on the grass, clear of the elevated goal.
export const shotShadow=(p:Vec,z:number)=>courtPoint(p.x,p.y,z)
// Each side of the approach has a linear fade. On the ground the four
// slopes change by the depth and lateral components of the same shift.
const yardLift=COURT.cos*lift/SY
const depthShift=COURT.sin*base.x/SX-COURT.cos*base.y/SY
const sideShift=base.x+base.y*.5
const goalDepth=COURT.goalY+yardLift+depthShift
const backDepth=COURT.domeY+yardLift
export function fromScreen(x:number,y:number) {
  const right=(x-CX)/SX,down=(y-CY)/SY
  const apparentY=COURT.sin*right-COURT.cos*down
  const side=across(x,y)
  const w=clamp(Math.min((apparentY-COURT.ring)/(goalDepth-COURT.ring),(backDepth-apparentY)/(backDepth-goalDepth),
    (edge+side)/(falloff+sideShift),(edge-side)/(falloff-sideShift)))
  const fraction=clamp((apparentY-w*depthShift-COURT.ring)/(gap+yardLift))
  const groundY=apparentY-w*depthShift-fraction*yardLift
  return {x:(right-w*base.x/SX-COURT.sin*groundY)/COURT.cos,y:groundY}
}
