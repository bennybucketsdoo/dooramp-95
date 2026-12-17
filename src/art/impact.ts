import { HZ } from '../preset.ts'
import { timeToLand } from '../physics/motion.ts'
import { vec } from '../shared.ts'
import type { Ball, Contact, Pair, Player, Vec } from '../shared.ts'
import type { Gesture } from './hustle.ts'
import { clamp, mix } from './pixels.ts'

interface Stance { hip:Vec; lean:number; tilt:number; twist:number }
const rest:Stance={hip:vec(0,-.06,2.62),lean:.19,tilt:0,twist:0}
const sides=(fn:(s:number)=>Vec):Pair<Vec>=>[fn(-1),fn(1)]
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
const beat=(t:number,peak:number,end:number)=>ease(t/peak)*(1-ease((t-peak)/(end-peak)))

// Read the direction from the recorded impulse, even when the two bodies
// have moved past one another by the time the replay camera catches up.
function direction(p:Player,x:number,y:number){
  const speed=Math.hypot(x,y),scale=1/Math.max(.01,speed)
  return {side:(p.face.y*x-p.face.x*y)*scale,forward:(p.face.x*x+p.face.y*y)*scale,speed}
}

// Each recovery is layered over the current step or mat compression. Anchor
// the hand targets at the lowered shoulders so an arm cannot stretch as the
// trampoline sinks. No gesture here moves a planted foot.
function brace(base:Stance,weight:number,lean:number,tilt:number,twist:number,
    shift:number,drop:number,reach:(s:number)=>Vec):Gesture {
  drop=Math.min(drop,Math.max(0,base.hip.z-1.48))
  const angle=clamp(base.lean+lean,-1.29,1.38)
  const h=base.hip.z-drop+Math.sqrt(1.63**2-angle**2)-.05
  const bank=base.tilt+tilt
  const hands=sides(s=>{
    const arm=reach(s)
    const k=Math.min(1,1.83/Math.hypot(arm.x,arm.y,arm.z))
    return vec(base.hip.x+.35*bank+s*.565+k*arm.x,
      base.hip.y+shift+angle+s*(base.twist+twist)+k*arm.y,h+s*bank+k*arm.z)
  })
  return {lean,tilt,twist,shift,drop,hands,handWeight:weight,open:[.6*weight,.6*weight]}
}

function flinch(p:Player,tick:number,hit:Contact,local:(v:Vec)=>Vec,base:Stance){
  const age=tick-hit.tick,head=hit.part==='head'
  const force=direction(p,hit.before.x-hit.after.x,hit.before.y-hit.after.y)
  const strength=.45+.55*clamp(force.speed/24)
  const recoil=strength*beat(age,head?4:6,head?21:24)
  const guard=strength*beat(age,10,28)
  const spot=local(hit.p)
  const side=clamp(.7*force.side-.3*spot.x,-1,1)
  // A direct torso strike folds the chest. A glancing header snaps the
  // shoulders back first and the near forearm rises after the ball leaves.
  return brace(base,guard,(head?.58:.39)*force.forward*recoil,
    .38*side*recoil,-.26*side*recoil,.12*force.forward*recoil,(head?.14:.34)*recoil,s=>{
      const near=.5-.5*s*side
      return vec(s*(.56-.94*near),.94-.26*near,head?.22+.62*near:-.95+.64*near)
    })
}

/** The player who lost a bounce gets a low, late arm sweep. A shoulder
 * check instead pushes the torso along the collision normal, followed by
 * a smaller counter-swing. All phases use timestamps, never mutable state. */
export function impact(p:Player,tick:number,ball:Ball,hit:Contact|undefined,
    local:(v:Vec)=>Vec,collision?:Contact,base:Stance=rest):Gesture|undefined {
  if(!p.active||ball.holder===p.id)return
  const pose=p.pose
  if(pose!=='idle'&&pose!=='run'&&pose!=='rise'&&pose!=='fall'&&pose!=='land'&&
    pose!=='pump'&&pose!=='bump'&&pose!=='stumble')return
  const c=collision?.kind==='collision'&&(collision.player===p.id||collision.other===p.id)&&
    collision.tick<=tick?collision:undefined
  if(hit?.kind==='touch'&&hit.player===p.id&&hit.action==='deflect'&&!hit.intentional&&
    (hit.part==='head'||hit.part==='torso')&&tick>=hit.tick&&tick-hit.tick<28&&(!c||hit.tick>=c.tick))
    return flinch(p,tick,hit,local,base)

  const check=c?.part==='torso'
  const theft=c?.action==='pump'&&c.player===p.id
  const robbed=theft||(!check&&p.stolen&&pose==='stumble')
  const bracing=pose==='bump'||pose==='stumble'
  const age=check||theft?tick-c.tick:bracing?(p.poseTicks?p.poseAge:7):Infinity
  const landing=tick-p.landTick
  if(age>=36&&(landing<1||landing>=27))return
  // Only the source velocity is stored on a shoulder collision.
  const sign=c?.player===p.id?1:-1
  const shove=check?direction(p,sign*(c.after.x-c.before.x),sign*(c.after.y-c.before.y)):
    {side:p.id%2?-.55:.55,forward:pose==='bump'?-.82:.82,speed:pose==='stumble'?6:3}
  const heavy=!robbed&&(check?sign<0&&shove.speed>5:pose==='stumble')
  const strength=robbed?.95:heavy?1:.40+.31*clamp(shove.speed/5)
  const duration=robbed?32:heavy?36:21
  // When both feet hit at the same instant as the shove, the bed absorbs
  // it in a single stroke. Release the shoulders before the next launch.
  const simultaneous=check&&p.landTick>=c.tick&&p.landTick-c.tick<=6
  const remaining=simultaneous?1-ease((landing-7)/7):1
  const recoil=age<duration?remaining*strength*beat(age,heavy?8:5,duration):0
  const swing=age<duration?ease((age-duration*.25)/(duration*.42)):0

  // Carry a shove into the next landing. An uneven landing near the frame
  // independently raises the arms, including the first few ticks off the bed.
  const landed=landing>0&&landing<27&&p.landTick>=0&&(p.compress>0||p.launchTick>=0)
  const pushed=landed&&c&&p.landTick>=c.tick&&p.landTick-c.tick<70&&(check||robbed)
  const [a,b]=p.grounded?p.feet:p.launch
  const rim=landed&&(a.surface==='springs'||a.surface==='ring'||b.surface==='springs'||b.surface==='ring')
  const edge=rim?direction(p,a.x+b.x,a.y+b.y):undefined
  const settle=pushed||edge?remaining*beat(landing,8,27)*(pushed?strength:.8):0
  const weight=clamp(recoil+settle)
  if(!weight)return
  const drift=edge&&!pushed?edge:shove
  const side=(shove.side*recoil+drift.side*settle)/(recoil+settle)
  const forward=(shove.forward*recoil+drift.forward*settle)/(recoil+settle)
  const wide=settle/(recoil+settle)
  const sway=clamp((1-1.42*swing)*recoil+(1-1.4*ease((landing-7)/10))*settle,-1,1)
  const lean=robbed?.39*recoil:forward*sway*(heavy?.81:.58)
  const drop=(heavy?.72:robbed?.43:.24)*recoil+.20*settle
  const arms=brace(base,weight,lean,.45*side*sway,.34*side*weight,
    .22*forward*sway-.28*drop,drop,s=>{
      const y=robbed?1.06-1.8*swing:1.03*forward-.71*side*s
      const z=robbed?-1.11+1.93*swing+.29*s:.69*s*side+(heavy?.72-1.68*swing:-.3)
      return vec(s*mix(.72+.68*swing,1.7,wide),
        mix(y,.22*forward,wide),mix(z,.69*s*side,wide))
    })
  if(heavy&&!p.grounded){
    // Let one knee catch up with the shove only in open air. Both ankles
    // are back on their normal path before the seven-tick foot plant.
    const air=ease((tick-p.launchTick-7)/7)*ease((timeToLand(p)*HZ-7)/7)*recoil
    arms.legs=sides(s=>vec(s*.7-.26*side,.07*forward+.29*s*side,.33+.2*s*side))
    arms.legWeight=[air,air]
  }
  return arms
}
