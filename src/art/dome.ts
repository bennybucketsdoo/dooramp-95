import {COURT} from '../preset.ts'
import {goalBars} from '../physics/index.ts'
import {projectWorld} from './projection.ts'
import {point,tau} from './pixels.ts'
import type {Pt} from './pixels.ts'

// Project a two-frequency climbing dome for the fixed game camera. The
// painted shell has its own supports. Only the three wrapped edges are
// pinned to the shot model. No scenery rods are added to the solver.
type Hub=Pt & {depth:number; shadow:Pt}
type Rail={a:Hub;b:Hub;hoop:boolean;wrapped:boolean;depth:number}
const origin=point(497,150)
const radius=point(130,60)
function hub(p:Pt,depth:number):Hub{
  const ground=origin.y+radius.y*depth
  const height=ground-p.y
  return {...p,depth,shadow:point(p.x+.16*height,ground+.09*height)}
}

// Looking obliquely into the mouth, the nearest foot pair straddles
// the front joint. Every other belt hub lines up with a crown vertex.
function ring(count:number,phase:number,r:number,h:number){
  return Array.from({length:count},(_,i)=>{
    const angle=(i+phase)*tau/count-COURT_ANGLE
    const stagger=phase===0&&i%2===0
    const k=stagger?r-.035:r
    const depth=k*Math.cos(angle)
    return hub(point(origin.x+radius.x*k*Math.sin(angle),origin.y+radius.y*depth-h-(stagger?6:0)),depth)
  })
}
const COURT_ANGLE=Math.atan2(COURT.sin,COURT.cos)
function buildFrame(){
  const feet=ring(10,-.31,1,0),belt=ring(10,0,.91,43),crown=ring(5,.5,.71,92)
  const top=hub(point(origin.x,37),0)
  const {a,b}=goalBars[0]
  crown[4]=hub(projectWorld(a),.35)
  crown[0]=hub(projectWorld(b),.82)
  belt[0]=hub(projectWorld(goalBars[1].b),.79)
  // Set the near shoulder back from the knot to leave the side facet open.
  belt[8]=hub(point(379,79),-.34)
  belt[1]=hub(point(510,168),.93)
  belt[3]=hub(point(614,130),.32)
  belt[9]=hub(point(380,130),.36)
  const rails:Rail[]=[]
  function connect(a:Hub,b:Hub,hoop=false,wrapped=false){
    const depth=(a.depth+b.depth)/2
    rails.push({a,b,hoop,wrapped,depth})
  }
  for(let i=0;i<10;i++){
    const j=(i+1)%10
    connect(feet[i],feet[j],true)
    connect(belt[i],feet[i])
    connect(belt[i],feet[j])
    connect(belt[i],belt[j],true)
  }
  for(let i=0;i<5;i++){
    connect(crown[i],crown[(i+1)%5],true,i===4)
    connect(top,crown[i])
    for(let j=0;j<3;j++){
      const lower=belt[(2*i+j)%10]
      connect(crown[i],lower,false,lower===belt[0])
    }
  }
  rails.sort((a,b)=>a.depth-b.depth)
  return {origin,radius,feet,belt,crown,top,rails}
}
export const dome=buildFrame()
