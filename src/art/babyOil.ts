import { COURT, HZ } from '../preset.ts'
import { vec } from '../shared.ts'
import { danceLength } from './afterPlay.ts'
import { oilGesture } from './celebrations.ts'
import type { Stage } from './celebrationProps.ts'
import { clamp, colors, tau } from './pixels.ts'
import type { Rig } from './rig.ts'
import { DOWN, SZ } from './projection.ts'

const [edge,blue,glass,shine,rose,pink,straw,honey,reflection]=colors(
  '362442 4079af b2e6f4 fffded cf356a ff89a8 ffe899 e2af57 547593')
const spout=17

// The stream is a series of releases from the moving tip. Reconstruct each
// drop from the clip time so scrubbing backwards also rewinds the splash.
function pour(g:Stage,s:Rig,t:number,side:number){
  if(t<.28||t>=.99)return
  let left=Infinity,right=-Infinity,hit=0
  const floor=.85*DOWN
  const depth=.85*SZ
  for(let i=0;i<=216;i++){
    const release=.28+i/480
    if(release>t)break
    const {hand,angle}=oilGesture(release,side)
    const start=s.project(hand)
    const age=(t-release)*danceLength/HZ
    const speed=66+6*Math.sin(32*release)
    const vx=-side*Math.sin(angle),vy=-Math.cos(angle)
    const x=start.x+vx*(spout+speed*age)
    const y=start.y+vy*(spout+speed*age)+.5*COURT.gravity*SZ*age*age
    if(y>=floor){
      // Stop at first contact with the mat, retaining each landing point.
      const fall=speed*vy
      const time=(Math.sqrt(fall*fall+2*COURT.gravity*SZ*(floor-start.y-spout*vy))-fall)/(COURT.gravity*SZ)
      hit=start.x+vx*(spout+speed*time)
      left=Math.min(left,hit);right=Math.max(right,hit)
      continue
    }
    const z=depth+(floor-y)*DOWN/SZ
    g.paint(x,y,z,straw)
    if(i>4&&i<211)g.paint(x+1,y,z,honey)
    if((i%16)<6)g.paint(x,y,z+.1,shine)
  }
  if(!Number.isFinite(left))return

  // A low, irregular pool catches the sky and the light on the moving rim.
  const size=clamp((t-.45)*10)*clamp((.99-t)*10)
  if(!size)return
  const mid=(left+right)/2,rx=((right-left)/2+7)*size,ry=4*size
  for(let x=-Math.floor(rx);x<=rx;x++){
    const extent=ry*Math.sqrt(1-(x/rx)**2)
    const wobble=.55*Math.sin(x*.43+t*19)
    for(let j=Math.ceil(wobble-extent);j<=wobble+extent;j++){
      const rim=Math.abs(j-wobble)>extent-1
      const glint=Math.sin(x*.5-t*27+j*.2)
      const ink=rim?(glint>.4?shine:straw):j===0&&glint>.05?shine:j<0?reflection:blue
      g.paint(mid+x,floor+j,depth+j,ink)
    }
  }
  if(t>.92)return
  for(let i=0;i<6;i++){
    const phase=(t*8+i*.39)%1
    const bounce=Math.sin(phase*tau*.5)
    const x=hit+(i%2?1:-1)*(1+phase*(6+i))
    const y=floor-1-bounce*(3+i%3*2)
    g.paint(x,y,depth+5,i%3?shine:straw)
  }
}

export function babyOil(g:Stage,s:Rig,t:number,side:number){
  pour(g,s,t,side)
  const {visible,angle}=oilGesture(t,side)
  if(!visible)return
  // Pivot a clear bottle with a pink flip top around the gripping palm.
  const palm=s.project(s.arms[side>0?1:0].palm)
  const sin=Math.sin(angle)*visible,cos=Math.cos(angle)*visible
  // Match the depth buffer precision so coplanar label details always draw.
  const z=Math.fround(palm.z+1)
  const at=(x:number,y:number)=>vec(palm.x+side*(x*cos-y*sin),palm.y-x*sin-y*cos,z)
  const panel=(color:number,x:number,y:number,w:number,h:number)=>{
    const a=at(x,y),b=at(x+w,y),c=at(x+w,y+h),d=at(x,y+h)
    g.triangle(a,b,c,color)
    g.triangle(a,c,d,color)
  }
  panel(edge,-5,-6,10,19)
  panel(glass,-5,-5,10,16)
  panel(shine,-4,-5,8,17)
  panel(straw,-3,-4,6,14)
  panel(honey,2,-4,1,14)
  panel(blue,-4,4,8,6)
  panel(pink,-4,5,8,5)
  panel(shine,-2,6,4,3)
  panel(rose,-1,6,2,2)
  panel(glass,-3,12,6,2)
  panel(rose,-3,14,6,3)
  panel(pink,-3,15,5,2)
  panel(shine,-2,15,1,2)
}
