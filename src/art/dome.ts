import {COURT} from '../preset.ts'
import {goalBars} from '../physics/index.ts'
import {projectWorld} from './projection.ts'
import {point,tau} from './pixels.ts'
import type {Pt} from './pixels.ts'

// Two-frequency geodesic hemisphere. The game has a separate three-bar
// scoring frame, so changes to this mesh never move a collision surface.
type Hub=Pt & {depth:number; shadow:Pt}
type Rail={a:Hub;b:Hub;hoop:boolean;brace:boolean;depth:number}
const origin=point(503,154)
const radius=point(128,55)
const altitude=131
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
  const y=origin.y+radius.y*d*(1-.78*h*h)-altitude*h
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
  // Attach the original crossbar to the two shoulders of the near bay.
  // The towels tuck under the middle joint. The two front braces pick
  // up again at the bottom tie, leaving an open triangle below.
  const l=belt[9]=hub(projectWorld(goalBars[0].a),belt[9].depth)
  const r=belt[1]=hub(projectWorld(goalBars[0].b),belt[1].depth)
  const low=hub(projectWorld(goalBars[1].b),belt[0].depth)
  const rails:Rail[]=[]
  function connect(a:Hub,b:Hub,hoop=false){
    const depth=(a.depth+b.depth)/2
    const brace=a===belt[0] && feet.includes(b)
    rails.push({a,b,hoop,brace,depth})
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
