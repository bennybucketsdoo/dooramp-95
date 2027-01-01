import {COURT,HZ} from '../preset.ts'
import type {Ball,Snapshot,Vec} from '../shared.ts'
import {projectBall} from '../physics/flight.ts'
import {clamp, point, lerp} from './pixels.ts'
import type {Pt} from './pixels.ts'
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
const courtPlane=(x:number,y:number,z:number)=>{
  const p=flat(x,y,z)
  return point(p.x,p.y-lift*clamp((y-COURT.ring)/gap))
}

// Project the fixed scoring plane onto the upper panel of the climbing
// frame. Interpolate the offset along each marked rail, so a strike anywhere
// on the bar and its replay flash land on the same pixel. The camera eases
// back to the ordinary court projection behind the near face of the dome.
const {l,r,low}=dome.opening
const offset=(anchor:typeof low,x:number,z:number)=>{
  const p=courtPlane(x,COURT.goalY,z)
  return point(anchor.x-p.x,anchor.y-p.y)
}
const left=offset(l,-COURT.halfWidth,COURT.top)
const right=offset(r,COURT.halfWidth,COURT.top)
const base=offset(low,0,COURT.tip)
const reach=COURT.domeY-COURT.goalY
// Keep the side fences in place, even at the height of the crossbar.
// The approach is a trapezoid on the lawn. Its slanted sides follow the
// gap between the left post and the nearest yard walls (95 pixels away).
const center=courtPlane(0,COURT.goalY,0)
const across=(x:number,y:number)=>x-center.x+(y-center.y)*.5
const edge=94,falloff=edge-COURT.halfWidth*(SX*COURT.cos+SY*COURT.sin*.5)
export function world(x:number,y:number,z=0){
  const p=courtPlane(x,y,z)
  if(y<=COURT.ring||y>=COURT.domeY)return p
  const side=across(p.x,p.y+z*SZ)
  const w=clamp(Math.min((y-COURT.ring)/gap,(COURT.domeY-y)/reach,(edge-Math.abs(side))/falloff))
  if(!w)return p
  const h=clamp((z-COURT.tip)/(COURT.top-COURT.tip))
  const shift=h?lerp(base,lerp(left,right,clamp(.5+x/(2*COURT.halfWidth*h))),h):base
  return point(p.x+w*shift.x,p.y+w*shift.y)
}
export const projectWorld=(p:Vec)=>world(p.x,p.y,p.z)

// Winterdome's higher broadcast camera sees more floor around the mat.
// Apply the camera after projection so contact geometry stays identical.
export const winterCamera={scale:.69,x:96,y:114}
type CourtView=Pick<Snapshot,'court'>&Partial<Pick<Snapshot,'tick'|'phase'|'stopped'|'events'>>
const closeCamera={scale:1,x:0,y:0}
// Sample the camera from the saved game clock. Seeking in a replay and
// joining a live game land on the same frame without an animation timer.
export function courtCamera(s:CourtView){
  if(s.court!=='winterdome')return closeCamera
  if(s.tick==null||s.phase==='period'||s.phase==='final')return winterCamera
  const elapsed=s.phase==='stoppage'?s.stopped??0:0
  const events=s.events??[]
  let start=0
  for(let i=events.length-1;i>=0;i--)if(events[i].kind==='restart'){
    start=events[i].tick
    // A player can skip a whistle. Resume from the zoom reached before
    // their input instead of cutting straight to the wide view.
    for(let j=i-1;j>=0;j--){
      const e=events[j]
      if(e.kind==='restart'||e.kind==='period')break
      if(e.kind==='score'||e.kind==='call'){
        const pause=start-e.tick
        if(pause<96)start-=Math.min(96,108-pause)
        break
      }
    }
    break
  }
  const play=clamp((s.tick-elapsed-start-12)/84)
  const t=play*(1-clamp((elapsed-12)/84))
  if(t===0)return winterCamera
  if(t===1)return closeCamera
  const wide=1-t*t*(3-2*t)
  return {scale:1-(1-winterCamera.scale)*wide,x:winterCamera.x*wide,y:winterCamera.y*wide}
}
export const courtScale=(s:CourtView)=>courtCamera(s).scale
export function courtPoint(s:CourtView,p:Pt){
  const {scale,x,y}=courtCamera(s)
  return s.court==='winterdome'?point(x+p.x*scale,y+p.y*scale):p
}
export const courtProject=(s:CourtView,p:Vec)=>courtPoint(s,projectWorld(p))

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
  const approach=Math.min(duration,span)
  const t=Math.max(0,1-(remaining-seconds)/approach)
  const bend=Math.min(1,(duration/span)**2)
  const b=flat(p.x,p.y,p.z)
  const arc=point(b.x+t*t*(mark.x-plain.x),b.y+t*(1-bend*(1-t))*offsetY)
  // The raised panel and the depth of the yard can visually cancel a
  // descending throw. Preserve some of its actual fall speed at entry.
  const fall=(COURT.gravity*remaining-v.z)*SZ
  // Fade out at the edges so a grazing miss cannot switch curves
  // between two interpolated frames.
  const margin=Math.min(gate.z-COURT.ball,COURT.top+COURT.ball-gate.z,
    COURT.halfWidth+COURT.ball-Math.abs(gate.x))
  if(fall>0 && margin>0){
    const slope=SY*depth(v.x,v.y)+fall+offsetY*(1+bend)/approach
    const weight=clamp(margin/COURT.ball)*clamp(fall/(4*SZ))
    const extra=Math.max(0,Math.min(165,.55*fall)-slope)*duration*weight
    // A higher power holds the ball closer to the physical path in
    // traffic, particularly for knee-high kicks. All powers have the
    // same release, crossing, and slope at entry. Continue on the
    // tangent while the trailing edge clears the plane.
    const limit=SZ*Math.max(.65,from.z-3.2)
    const power=from.screened?Math.max(3,Math.min(1+extra/limit,duration*HZ/4)):3
    const u=Math.max(0,1-(remaining-seconds)/duration)
    arc.y+=extra*(u<1?(u**power-u)/(power-1):u-1)
    // Ease the highest lobs under the scoreboard. Leave both anchors
    // untouched, including shots starting above the usual release point.
    const ceiling=Math.min(76,mark.y,flat(from.x,from.y,from.z).y)
    const room=ceiling-55
    if(room>0&&arc.y<ceiling)arc.y=55+room*Math.exp((arc.y-ceiling)/room)
  }
  // Let the whole ball clear the plane before blending misses back into
  // the yard. Any real contact ends this projection immediately.
  const behind=clamp((p.y-COURT.goalY-2*COURT.ball)/(2-2*COURT.ball))
  return behind?lerp(arc,projectWorld(p),behind):arc
}

// Keep a shot's shadow down on the grass, clear of the elevated goal.
export const shotShadow=(p:Vec,z:number)=>courtPlane(p.x,p.y,z)

// The whistle preserves the exact crossing for the referee. Let the visible
// ball carry on from that pixel, fall to the lawn and take a short bounce.
// Derive the pose from the frame alone so scrubbing a replay is reversible.
export function goalDrop({ball,tick,phase}:Snapshot){
  const {goalTick,p,v}=ball
  if(goalTick==null||tick<=goalTick||ball.holder!=null||
    (phase!=='stoppage'&&phase!=='period'&&phase!=='final'))return
  const t=(tick-goalTick)/HZ, start=shotPoint(ball), shade=shotShadow(p,0)
  // Keep the landing inside the front half of the actual footprint.
  const drag=.15
  const d=depth(p.x+drag*v.x,p.y+drag*v.y-COURT.domeY)/COURT.domeRadius
  const lawn=dome.origin.y+dome.radius.y*clamp(d,0,.7)
  const floor=lawn-Math.round(COURT.ball*SX)
  // Carry the incoming screen velocity through the whistle, too.
  const g=COURT.gravity*SZ, vy=(shotPoint(ball,-1/HZ).y-start.y)*HZ
  const impact=Math.sqrt(vy*vy+2*g*Math.max(0,floor-start.y))
  const land=(impact+vy)/g, since=t-land
  const y=since<0?start.y+t*(.5*g*t-vy):floor-Math.max(0,since*(.28*impact-.5*g*since))
  // The fabric and grass absorb the forward roll inside the frame.
  const travel=drag*(1-Math.exp(-t/drag))*(COURT.cos*v.x+COURT.sin*v.y)*SX
  const x=start.x+travel
  const ground=lerp(shade,point(x,lawn),clamp(t/land))
  return {center:point(x,y),ground,spin:ball.spin+travel/(COURT.ball*SX)}
}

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
