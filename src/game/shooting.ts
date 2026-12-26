import { COURT } from '../preset.ts'
import type { Value } from '../rules/state.ts'
import type { V2 } from '../shared.ts'

export type Finish='shot'|'rack'|'header'|'spens'|'kick'
export function finishPoints(finish:Finish):Value{
  return finish==='kick'?3:finish==='header'||finish==='spens'?2:1
}

// Headers are reliable near the front edge and unforgiving from the back.
export function finishWindow(finish:Finish,p:V2){
  const radius=shotWindow(finishPoints(finish),p)
  return finish==='header'?radius*Math.max(.75,Math.min(1,(p.y+35)/38)):radius
}

// A release is timed against the apex, in feet per second. Use the horizontal
// distance so the target doesn't change size as the shooter rises and falls.
export const timingWindow=1.6
export function shotWindow(points:Value,position:V2){
  const distance=Math.hypot(position.x,COURT.goalY-position.y)
  const range=Math.min(1,Math.max(0,(distance-4)/14))
  const scale=points===1 ? 1 : points===2 ? .68 : .4
  return (2.45-1.35*range)*scale
}

// Scale the release error to the same units the trajectory model uses.
export function timedRelease(vz:number,window:number){
  const error=vz/window
  return {error,green:Math.abs(error)<=1,velocity:error*timingWindow}
}
export const arcStrength=(vz:number)=>Math.max(0,1-Math.max(0,Math.abs(vz)-timingWindow)/8)
export const releaseLabel=(vz:number)=>Math.abs(vz)<=timingWindow?'ON TIME':vz>0?'EARLY':'LATE'
