import { projectWorld } from '../art/projection.ts'
import { timedRelease } from '../game/shooting.ts'
import type { Snapshot } from '../shared.ts'
import type { Value } from '../rules/state.ts'
import { P, box, print, type Ctx } from './pixel.ts'

const height=58
const apex=14,pixelsPerUnit=4.5
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))

// The marker travels up through the target as the shooter reaches the apex.
// Map the actual early/late boundaries to the two edges of the green band.
export function shotMarker(vz:number,window:number){
  const {green}=timedRelease(vz,window)
  const half=Math.round(window*pixelsPerUnit)
  const offset=Math.round(Math.abs(vz)*pixelsPerUnit)
  const marker=clamp(apex+Math.sign(vz)*(green?Math.min(half,offset):Math.max(half+1,offset)),0,height)
  return {marker,green,greenTop:apex-half,greenBottom:apex+half}
}

export function meterPosition(s:Snapshot,id:number){
  const player=s.players[id],feet=projectWorld(player.p)
  const y=clamp(Math.round(feet.y)-82,54,318)
  const ball=projectWorld(s.ball.p)
  // Prefer the side away from the shooting hand. A neighbouring player or
  // the ball can make the other side easier to read.
  function candidate(side:number){
    const x=Math.round(feet.x)+side*36
    let cost=x<14||x>625?1000:0
    if(Math.abs(x-ball.x)<21 && ball.y>y-12 && ball.y<y+85)cost+=100
    for(const p of s.players){
      if(!p.active || p.id===id)continue
      const q=projectWorld(p.p)
      if(q.y>y && q.y-92<y+76)cost+=Math.max(0,33-Math.abs(q.x-x))
    }
    return {x:clamp(x,14,625),y,side,cost}
  }
  const left=candidate(-1),right=candidate(1)
  return left.cost<=right.cost?left:right
}

export function drawShotMeter(c:Ctx,s:Snapshot,id:number,points:Value,vz:number,window:number,released:boolean){
  const {x,y,side}=meterPosition(s,id)
  const {marker,green,greenTop,greenBottom}=shotMarker(vz,window)
  const color=green?P.mint:released?P.orange:P.white
  // A stepped outer arc keeps the silhouette sharp on the 640 x 480 court.
  const center=(i:number)=>x+side*Math.round(4*(1-((i-height/2)/(height/2))**2))
  for(let i=-2;i<=height+2;i++){
    const cx=center(i),half=i<0||i>height?4:6
    box(c,cx-half,y+i,2*half+1,1,P.black)
    if(i<0||i>height)continue
    const target=i>=greenTop && i<=greenBottom
    box(c,cx-4,y+i,9,1,target?P.mint:i<greenTop?P.red:i>=marker?P.cyan:P.steel)
    if(i>=marker && !target)box(c,cx-3,y+i,2,1,P.ice)
    if(i>greenBottom && (i-greenBottom)%10===0)box(c,cx-4,y+i,3,1,P.navy)
  }
  const cx=center(marker)
  // Leave the ends of even the smallest green zone visible under the cursor.
  for(const sign of [-1,1]){
    for(let i=greenTop;i<=greenBottom;i++)
      box(c,center(i)+sign*7-1,y+i,3,1,P.mint)
  }
  box(c,cx-6,y+marker-2,13,5,P.black)
  box(c,cx-5,y+marker-1,11,3,green?P.white:color)
  for(const sign of [-1,1]){
    box(c,cx+sign*10-2,y+marker-3,5,7,P.black)
    box(c,cx+sign*10-1,y+marker-2,3,5,color)
  }
  box(c,x-8,y+height+3,17,15,P.black)
  print(c,points,x,y+height+5,1.6,color,'center',12,true)
}
