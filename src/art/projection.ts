import {COURT} from '../preset.ts'
import type {Vec} from '../shared.ts'
import {point} from './pixels.ts'

/** Orthographic broadcast frame. The planar rotation is shared with controls. */
// Reserve just over twenty pixels at the far left yard limit for an airborne
// save. The rightmost climbing bar and its bolt still fit at the other end.
export const CX=264, CY=300, SX=25.1, SY=14.6, SZ=17.5
export const depth=(x:number,y:number)=>COURT.sin*x-COURT.cos*y
export const world=(x:number,y:number,z=0)=>point(CX+(COURT.cos*x+COURT.sin*y)*SX,CY+depth(x,y)*SY-z*SZ)
export const projectWorld=(p:Vec)=>world(p.x,p.y,p.z)
export function fromScreen(x:number,y:number) {
  const right=(x-CX)/SX,down=(y-CY)/SY
  return {x:COURT.cos*right+COURT.sin*down,y:COURT.sin*right-COURT.cos*down}
}
