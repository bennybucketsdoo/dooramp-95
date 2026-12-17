import {COURT} from '../preset.ts'
import type {Vec} from '../shared.ts'
import {clamp, point} from './pixels.ts'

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
export const world=(x:number,y:number,z=0)=>point(CX+(COURT.cos*x+COURT.sin*y)*SX,
  CY+depth(x,y)*SY-z*SZ-lift*clamp((y-COURT.ring)/gap))
export const projectWorld=(p:Vec)=>world(p.x,p.y,p.z)
export function fromScreen(x:number,y:number) {
  const right=(x-CX)/SX,down=(y-CY)/SY
  // Invert the extra screen depth when sampling the lawn under the frame.
  const apparentY=COURT.sin*right-COURT.cos*down
  const fraction=clamp((apparentY-COURT.ring)/(gap+COURT.cos*lift/SY))
  const corrected=down+fraction*lift/SY
  return {x:COURT.cos*right+COURT.sin*corrected,y:COURT.sin*right-COURT.cos*corrected}
}
