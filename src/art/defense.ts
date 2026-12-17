import { vec } from '../shared.ts'
import type { Ball, Contact, Pair, Player, Vec } from '../shared.ts'
import { COURT } from '../preset.ts'
import type { Gesture, Hustle } from './hustle.ts'
import { clamp, mix } from './pixels.ts'
import { depth, DOWN, SZ } from './projection.ts'

interface Stance { hip:Vec; lean:number; twist:number; tilt:number }
const rest:Stance={hip:vec(0,-.06,2.62),lean:.19,twist:0,tilt:0}
const sides=<T>(fn:(s:number)=>T):Pair<T>=>[fn(-1),fn(1)]
const blend=(a:Vec,b:Vec,t:number)=>vec(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t))
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))

// For a swept hit on the edge of the reach sphere, slide the palm along
// the camera ray toward the shoulder. This preserves the fingertip pixel
// and gives the elbow room to bend before the rig caps the arm length.
function meetBall(p:Player,shoulder:Vec,target:Vec){
  const dx=target.x-shoulder.x,dy=target.y-shoulder.y,dz=target.z-shoulder.z
  const d=Math.hypot(dx,dy,dz)
  if(d<=1.87)return target
  const a=SZ/Math.hypot(SZ,DOWN)
  const nx=(p.face.x*COURT.cos+p.face.y*COURT.sin)*a,ny=depth(p.face.x,p.face.y)*a,nz=DOWN/SZ*a
  const along=nx*dx+ny*dy+nz*dz
  const t=along-Math.sign(along)*Math.sqrt(Math.max(0,1.87**2-d*d+along*along))
  return vec(target.x-nx*t,target.y-ny*t,target.z-nz*t)
}

// Most defenders turn to face the ball, even on a crossing pass. Read
// the incoming angle to decide which shoulder leads a one-handed swat.
// Once it hits, use the orientation at contact for the entire follow.
function lane(p:Player,v:Vec,b:Vec,hit?:Contact){
  let {x,y}=p.face,lateral=b.x
  if(hit?.feet){
    const [l,r]=hit.feet
    x=l.y-r.y;y=r.x-l.x
    const dx=hit.p.x-(l.x+r.x)*.5,dy=hit.p.y-(l.y+r.y)*.5
    lateral=(dx*y-dy*x)/Math.max(.1,Math.hypot(x,y))
  }
  const cross=(v.y*x-v.x*y)/Math.max(1,Math.hypot(x,y)*Math.hypot(v.x,v.y))
  return Math.abs(lateral)>.45?lateral*1.45:cross
}

// A defender who bites on a fake reaches early, then recoils with one
// arm still high. Never lift the feet or manufacture a ball contact.
function bite(p:Player,cue:Hustle):Gesture{
  const side=p.number%2?1:-1,age=cue.age
  const weight=clamp(cue.amount)*ease(age/6)*(1-ease((age-14)/10))
  const rise=ease(age/9),pull=ease((age-9)/9)
  return {
    lean:weight*(.29-.50*rise+.62*pull),shift:.08*weight,
    drop:weight*(.23*(1-rise)+.37*pull),
    tilt:weight*side*(.24-.37*pull),twist:.28*weight*side*(1-2*pull),
    handWeight:weight,
    hands:sides(s=>s===side?vec(.72*s,1.2-.59*rise,4.8+1.26*rise-1.24*pull):
      vec(s*(1.23+.47*pull),.76-.72*pull,4.17+.95*rise-1.63*pull)),
    open:sides(s=>weight*(s===side?1:.55)),
    poles:sides(s=>vec(.92*s,-.52,-.62)),
  }
}

// Sweep one open hand across the lane while the other arm counterbalances.
// A successful interception immediately hands both wrists to the catch.
function steal(p:Player,b:Vec,cross:number,age:number,near:number):Gesture{
  const side=Math.abs(cross)>.54?Math.sign(cross):p.number%2?1:-1
  const reach=ease(age/10),miss=ease((age-22)/12)
  const weight=Math.max(reach,near)*(1-ease((age-34)/14))
  const low=ease((3.95-b.z)/2.5)*near
  const lead=vec(side*(.87-.63*near),1.92+.69*near,
    mix(3.88,clamp(b.z-.13,1.69,5.31),near))
  const arm=blend(lead,vec(-side*.48,1.91,3.26),miss)
  return {
    lean:weight*(.44+.47*low+.14*miss),shift:weight*(.18-.17*miss),
    drop:weight*(.17+.56*low+.12*miss),tilt:side*weight*(.06-.29*low-.13*miss),
    twist:side*weight*(.36-.51*miss),handWeight:weight,
    hands:sides(s=>s===side?arm:vec(s*1.53,-.62+.94*miss,3.47+.63*miss-.55*low)),
    open:sides(s=>s===side?weight*(1-miss)*.87:0),
    curl:sides(s=>s===side?weight*miss:0),
    poles:sides(s=>vec(.83*s,-.42,-.83)),
  }
}

/** All targets use the stored play, including the exact swept ball center.
 * Contact is authoritative even if a simultaneous bump replaced the pose. */
export function defense(p:Player,tick:number,ball:Ball,hit:Contact|undefined,
    local:(v:Vec)=>Vec,cue?:Hustle,base:Stance=rest):Gesture|undefined {
  if(!p.active||ball.holder===p.id)return
  const age=hit?tick-hit.tick:Infinity
  const block=p.pose==='block'||cue?.kind==='block'
  const swipe=p.pose==='steal'||cue?.kind==='steal'
  const touch=hit?.kind==='touch'&&hit.player===p.id&&hit.part==='hands'&&age>=0&&age<25&&
    (age===0||!swipe)&&(hit.action==='block'||hit.action==='deflect'||hit.action==='bdt')?hit:undefined
  const near=cue?ease(cue.amount):0
  const attempt=cue?.age??(p.poseTicks?p.poseAge:13)
  if(!touch){
    if(cue?.kind==='fake')return bite(p,cue)
    if(!block&&!swipe)return
    if(swipe&&!block){
      const b=local(ball.p)
      return steal(p,b,lane(p,ball.v,b),attempt,near)
    }
  }

  const b=local(touch?touch.p:ball.p)
  const cross=lane(p,touch?.before??ball.v,b,touch)
  const side=Math.abs(cross)>.34?Math.sign(cross):p.number%2?1:-1
  const meet=touch?1:near
  const height=touch?.feet?touch.p.z-(touch.feet[0].z+touch.feet[1].z)*.5:b.z
  const graze=touch&&touch.action!=='block'
  const high=ease((height-6)/.58)*meet
  const single=graze?1:Math.max(high,meet*ease((Math.abs(cross)-.4)/.35),meet*ease((4.72-height)/.82))
  const snap=touch?ease(age/10):0
  const sweep=graze?0:snap
  const miss=touch?0:ease((attempt-16)/12)*(1-near)
  const recoil=touch?ease((age-11)/12):miss
  const weight=touch?1-ease((age-12)/13):Math.max(meet,ease(attempt/7)*(1-ease((attempt-23)/9)))
  const air=p.grounded?0:ease(p.p.z/.81)
  const low=meet*ease((4.82-b.z)/1.87)*(1-snap)
  const reach=meet*ease((b.y-1.24)/1.39)*(1-snap)
  const wide=single*side
  const sink=clamp(-p.p.z/.54)
  // Unfold a crouch and drive through the reaching shoulder on high balls.
  // Limit the rise on the mat, and tuck the legs with the hips in flight.
  const stretch=meet*ease((height-5.27)/1.26)*(1-snap)
  const rise=stretch*clamp(2.61+(.34+.36*ease((height-6.55)/.85))*air-base.hip.z)
  const drop=weight*(.37*low+.26*sweep+.12*recoil-rise)
  const up=weight*stretch
  const lean=weight*(-.12+.47*reach+.36*low+.52*sweep+.2*recoil-.29*miss)+up*(.14-base.lean)
  const shift=weight*(.15*reach+.08*sweep)-up*base.hip.y
  const tilt=weight*(wide*(.25+.35*high-.42*low-.54*sweep)+side*.23*miss)-up*base.tilt
  const twist=weight*(wide*(.32-.55*sweep)-side*.21*miss)-up*base.twist
  const hands=sides(s=>{
    // Start with both palms up. A clean vertical contest closes around
    // the ball. On a cross-body swat only the leading palm cuts down.
    const guard=vec(.54*s,.84,5.96-.66*sink)
    const shoulder=vec(base.hip.x+.35*(base.tilt+tilt)+s*.565,
      base.hip.y+shift+base.lean+lean+s*(base.twist+twist),
      base.hip.z-drop+Math.sqrt(Math.max(.15,1.63**2-(base.lean+lean)**2))+s*(base.tilt+tilt)-.05)
    const at=meetBall(p,shoulder,vec(clamp(b.x,-1.72,1.72)+s*(.26-.19*single),
      clamp(b.y-.19,.22,3.12),clamp(b.z-.33,2.32,7.23)))
    const reach=blend(guard,at,meet)
    const strike=blend(reach,vec(s*.61-single*side*.96,2.02,3.52-.35*single),sweep)
    const tip=graze?blend(strike,vec(s*1.31,.83,5.71),snap):strike
    const lower=blend(tip,vec(s*(1.21+.5*miss),.81-.86*miss,3.73+s*side*.56*miss),recoil)
    return s===side?lower:blend(lower,vec(s*1.69,-.31+.43*sweep,3.7+.57*sweep),single)
  })
  const lift=weight*air
  return {
    lean,shift,drop,tilt,twist,
    handWeight:weight,hands,
    open:sides(s=>weight*(1-sweep)*(s===side?1:1-single)),
    curl:sides(s=>weight*sweep*(s===side?1:1-single)),
    poles:sides(s=>vec(s*(.89-.39*sweep),-.75,-.47-.49*sweep)),
    legs:sides(s=>vec(s*(.44+.18*sweep),-.53-.32*sweep+.37*single*side*s,.69+rise+.29*single*(s===side?0:1))),
    legWeight:[lift,lift],pitch:[.14,.14],
  }
}
