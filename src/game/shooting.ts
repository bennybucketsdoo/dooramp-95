// The slider moves from rising (positive vertical speed) to falling.
// Both the HUD and the actual launch read this curve in feet per second.
export const timingWindow=1.6
export const arcStrength=(vz:number)=>Math.max(0,1-Math.max(0,Math.abs(vz)-timingWindow)/8)
export const releaseLabel=(vz:number)=>Math.abs(vz)<=timingWindow?'ON TIME':vz>0?'EARLY':'LATE'
