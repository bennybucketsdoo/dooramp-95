import {COURT} from '../preset.ts'
import {point,tau} from './pixels.ts'
import type {Pt} from './pixels.ts'

// One of the five downward-facing panels below the crown is the goal.
// Its three joints and rods belong to the same mesh as every other panel.
type Hub=Pt & {depth:number; shadow:Pt}
type Rail={a:Hub;b:Hub;hoop:boolean;wrapped:boolean;depth:number}
const origin=point(503,154)
const radius=point(128,55)
// The front ground triangle in the 90136 assembly drawing rises about
// 3/4 of its base. At 79 px across, aim for a 58 px rise. Shorten the
// legs together so the goal and the rest of the roof keep their shape.
const altitude=122,lowerTierDrop=7
const rotation=Math.atan2(COURT.sin,COURT.cos)
function hub(p:Pt,depth:number):Hub{
  const ground=origin.y+radius.y*depth
  const height=ground-p.y
  return {...p,depth,shadow:point(p.x+.16*height,ground+.09*height)}
}

function vertex(a:number,h:number){
  const r=Math.sqrt(1-h*h),d=r*Math.cos(a),x=origin.x+radius.x*r*Math.sin(a)
  // Foreshorten the higher rings so the rear shoulder stays below
  // the apex while the foot of the dome follows the pitch of the lawn.
  const height=h===0?0:altitude*h-lowerTierDrop
  const y=origin.y+radius.y*d*(1-.78*h*h)-height
  return hub(point(x,y),d)
}
function buildFrame(){
  // The upper vertices of a unit icosahedron lie at z. Bisect each
  // edge and normalize its midpoint to get the two intermediate rings.
  const z=1/Math.sqrt(5)
  const high=Math.sqrt((1+z)/2),mid=Math.sqrt((1-z)/2)
  const feet=Array.from({length:10},(_,i)=>vertex((i-.5)*tau/10-rotation,0))
  const belt=Array.from({length:10},(_,i)=>vertex(i*tau/10-rotation,i%2?z:mid))
  const crown=Array.from({length:5},(_,i)=>vertex((i+.5)*tau/5-rotation,high))
  const top=vertex(0,1)
  const l=crown[4],r=crown[0],low=belt[0]
  const corners=[l,r,low]
  const rails:Rail[]=[]
  function connect(a:Hub,b:Hub,hoop=false){
    const depth=(a.depth+b.depth)/2
    const wrapped=corners.includes(a)&&corners.includes(b)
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
    connect(crown[i],crown[(i+1)%5],true)
    connect(top,crown[i])
    for(let j=0;j<3;j++)connect(crown[i],belt[(2*i+j)%10])
  }
  rails.sort((a,b)=>a.depth-b.depth)
  return {origin,radius,feet,belt,crown,top,rails,opening:{l,r,low}}
}
export const dome=buildFrame()
