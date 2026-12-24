import type { Court } from '../courts.ts'
import { COURT } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Vec } from '../shared.ts'
import { sweepSegment } from './sweep.ts'
import type { Sweep } from './sweep.ts'

interface Panel {
  a: Vec; b: Vec; topA: Vec; topB: Vec
  height: number; length: number; nx: number; ny: number
}

// Trace the visible foot of each wall in court feet, with the same origin
// and height scale as the trampoline. A third coordinate raises a post
// above its neighbors, e.g. the ridge of the cocoa stall's end wall.
function run(height:number,...points:[number,number,number?][]):Panel[] {
  const panels:Panel[]=[]
  for(let i=1;i<points.length;i++){
    const [x1,y1,h1=height]=points[i-1],[x2,y2,h2=height]=points[i]
    const a=vec(x1,y1),b=vec(x2,y2)
    const length=Math.hypot(b.x-a.x,b.y-a.y)
    panels.push({a,b,topA:{...a,z:h1},topB:{...b,z:h2},
      height:Math.max(h1,h2),length,nx:(b.y-a.y)/length,ny:(a.x-b.x)/length})
  }
  return panels
}

// Split the straight side at each change in the camera's depth scale.
// The only visible corner is at (444,17), behind the goal.
const backyard=run(4.3,[-12.05,-1.83],[-9.815,7],[-8.234,11],[-6.194,19.045],[.48,23.21])
export const courtWalls:Record<Court,readonly Panel[]>={
  mice:[
    ...run(11.7,[-13,-.66],[-10.42,6.54],[-8.17,6.16],[-6.71,9.3],[-7.51,11.37],[-7.33,13.36]),
    ...run(1.6,[-7.246,18.634],[.521,23.160]),
  ],
  bdt:backyard, cutters:backyard,
  sewer:[
    ...run(10,[-14.12,.73],[-7.79,9.81],[-5.79,12.59]),
    ...run(1.3,[-9.77,-4.65],[-8.10,3.93],[-4.52,8.81],[-3.90,10.52],[-9.09,18.19]),
  ],
  river:[], // open riverbank
  vatos:[
    ...run(6.1,[-12.31,-1.51],[-8.17,7],[-5.54,11],[-4.70,12.77]),
    ...run(5,[-7.4,-7.58],[-6.54,-3.45]),
    ...run(2.8,[6.78,6.37],[17.68,1.98]),
  ],
  mill:[
    ...run(4,[-11.36,-2.68],[-9.43,5.06]),
    ...run(1.25,[-9.43,5.06],[-7.29,11.28],[-9.28,18.04]),
  ],
  // Cocoa stall: gable, corner post, then the counter wall split at Y=7
  // where the court projection changes its depth scale.
  christmas:run(6.057,[-12.308,4.311],[-11.209,3.776,7.953],[-9.686,3.035],[-7.813,7],[-6.273,9.393]),
  titans:run(3.6,[-13.64,1.47],[-10.21,4.25]),
  graveyard:run(2.1,[-13.56,.03],[-5.64,8.93]),
  alley:run(6,[-16.62,3.81],[-12.69,7],[-6.66,11],[-5.05,12.31]),
  sharks:run(14,[-10.72,-3.48],[-8.56,.82],[-5.86,5.21],[-4.03,7.69],[-3.88,10.24],[-5.13,12.41]),
  farm:run(1.7,[-10.29,2.33],[-5.61,7.94]),
  junkyard:run(1.27,[-10.33,-3.96],[-5.24,8.18],[-5.42,10.24],[-7.51,14.72]),
  // Low fence separating the school playground from the field.
  school:run(1.42,[-12.037,-2.608],[-6.51,7],[-4.7615,9.2986],[-5.392,11],[-9.017,19.491]),
  hills:[], // Open clearing with trees beyond the save lane.
  original:run(4.7,[-10.42,-3.85],[-10.26,7],[-9.76,11],[-9.75,11.67],[-9.65,17.74]),
}

/** Earliest sphere contact with a finite, two-sided upright panel.
 * Use signed horizontal distance for the face, the same parabolic sweep
 * as the goal bars for the lip and posts. The bottom is flush with turf. */
export function sweepWalls(court:Court,from:Vec,to:Vec,lift:number):Sweep|null {
  const radius=COURT.ball
  const dx=to.x-from.x,dy=to.y-from.y
  let first:Sweep|null=null
  for(const {a,b,topA,topB,nx,ny,length,height} of courtWalls[court]){
    if(Math.min(from.z,to.z)>height+radius ||
        Math.min(from.x,to.x)>Math.max(a.x,b.x)+radius ||
        Math.max(from.x,to.x)<Math.min(a.x,b.x)-radius ||
        Math.min(from.y,to.y)>Math.max(a.y,b.y)+radius ||
        Math.max(from.y,to.y)<Math.min(a.y,b.y)-radius)continue
    const gap=(from.x-a.x)*nx+(from.y-a.y)*ny
    const change=dx*nx+dy*ny
    if(Math.abs(gap)>radius+Math.abs(change))continue
    const side=gap<0?-1:1
    if(side*change<0){
      const t=Math.max(0,(side*radius-gap)/change)
      if(t<=1 && (!first || t<first.fraction)){
        const along=(from.y-a.y+t*dy)*nx-(from.x-a.x+t*dx)*ny
        const z=from.z+t*(to.z-from.z+lift*(1-t))
        const top=topA.z+(topB.z-topA.z)*along/length
        if(along>=0 && along<=length && z<=top){
          first={fraction:t,normal:vec(side*nx,side*ny,0)}
        }
      }
    }
    for(const edge of [sweepSegment(from,to,topA,topB,radius,lift),
      sweepSegment(from,to,a,topA,radius,lift),sweepSegment(from,to,b,topB,radius,lift)]){
      if(edge && (!first || edge.fraction<first.fraction))first=edge
    }
  }
  return first
}
