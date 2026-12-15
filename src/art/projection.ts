import {COURT} from '../preset.ts'
import type {Vec} from '../shared.ts'
import {point} from './pixels.ts'

/** Orthographic broadcast frame. The planar rotation is shared with controls. */
export const CX=244, CY=300, SX=26, SY=14.6, SZ=17.5
export const depth=(x:number,y:number)=>COURT.sin*x-COURT.cos*y
export const world=(x:number,y:number,z=0)=>point(CX+(COURT.cos*x+COURT.sin*y)*SX,CY+depth(x,y)*SY-z*SZ)
export const projectWorld=(p:Vec)=>world(p.x,p.y,p.z)
export function fromScreen(x:number,y:number) {
  const right=(x-CX)/SX,down=(y-CY)/SY
  return {x:COURT.cos*right+COURT.sin*down,y:COURT.sin*right-COURT.cos*down}
}
