import { courtProject, courtScale } from '../art/projection.ts'
import { arcStrength, timedRelease } from '../game/shooting.ts'
import type { Snapshot } from '../shared.ts'
import type { Value } from '../rules/state.ts'
import { P, box, print, type Ctx } from './pixel.ts'

const pixelsPerUnit=3,apex=12*pixelsPerUnit,height=2*apex
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))

// The old arc runs up the side of the player, rising at the bottom,
// passing through the apex in the middle and falling at the top.
// Map the actual early/late boundaries to the two edges of the green band.
export function shotMarker(vz:number,window:number){
  const {green}=timedRelease(vz,window)
  const half=Math.round(window*pixelsPerUnit)
  const offset=Math.round(Math.abs(vz)*pixelsPerUnit)
  const marker=clamp(apex+Math.sign(vz)*(green?Math.min(half,offset):Math.max(half+1,offset)),0,height)
  return {marker,green,greenTop:apex-half,greenBottom:apex+half}
}

export function meterPosition(s:Snapshot,id:number){
  const scale=courtScale(s),feet=courtProject(s,s.players[id].p)
  // Anchor the apex to the shooter's upper body without resizing the arc.
  const y=clamp(Math.round(feet.y-55*scale)-apex,54,301)
  const gap=Math.round(20*scale)+18
  const ball=courtProject(s,s.ball.p)
  // Prefer the side away from the shooting hand. A neighbouring player or
  // the ball can make the other side easier to read.
  function candidate(side:number){
    const x=Math.round(feet.x)+side*gap
    let cost=x<22||x>617?1000:0
    if(Math.abs(x+side*6-ball.x)<25 && ball.y>y-12 && ball.y<y+96)cost+=100
    for(const p of s.players){
      if(!p.active || p.id===id)continue
      const q=courtProject(s,p.p)
      if(q.y>y && q.y-92*scale<y+90)cost+=Math.max(0,gap-Math.abs(q.x-x-side*6))
    }
    return {x:clamp(x,22,617),y,side,cost}
  }
  const left=candidate(-1),right=candidate(1)
  return left.cost<=right.cost?left:right
}

export function drawShotMeter(c:Ctx,s:Snapshot,id:number,points:Value,vz:number,window:number,released:boolean){
  drawMeterArc(c,meterPosition(s,id),points,vz,window,released)
}

export function drawMeterArc(c:Ctx,{x,y,side}:{x:number;y:number;side:number},points:Value,vz:number,window:number,released:boolean){
  const {marker,green,greenTop,greenBottom}=shotMarker(vz,window)
  const ink=green?P.mint:released?P.orange:P.white
  // Give all shots the original 25-bar arc. Only the green range changes
  // with distance and shot value, keeping the full curve visible for threes.
  const center=(i:number)=>x+side*Math.round(10*(1-((i-apex)/apex)**2))
  for(let i=-3;i<=height+3;i++){
    const row=clamp(i,0,height),cx=center(row)
    const sample=Math.round((row-apex)/pixelsPerUnit)
    const lift=arcStrength(sample)
    const half=2+Math.round(5*lift)
    box(c,cx-half-2,y+i,half*2+5,1,P.black)
    if(i < -1 || i>height)continue
    const target=i>=greenTop && i<=greenBottom
    const bar=lift>.5?P.cyan:lift>0?P.bright:P.blue
    if(i%pixelsPerUnit!==1)box(c,cx-half,y+i,half*2+1,1,target?P.mint:bar)
    if(target)for(const sign of [-1,1])box(c,cx+sign*10-1,y+i,3,1,P.mint)
  }
  // The yellow timing line never hides the edges of the green window.
  const cx=center(marker)
  box(c,cx-9,y+marker-2,19,5,P.black)
  box(c,cx-8,y+marker-1,17,3,P.yellow)
  box(c,x-8,y+height+3,17,15,P.black)
  print(c,points,x,y+height+5,1.6,ink,'center',12,true)
}
