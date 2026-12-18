import { vec } from '../shared.ts'
import type { Ball, Contact, Pair, Player, Vec } from '../shared.ts'
import type { Gesture, Hustle } from './hustle.ts'
import { clamp, mix } from './pixels.ts'

interface Stance { hip:Vec; lean:number; tilt:number; twist:number }
const rest:Stance={hip:vec(0,-.06,2.62),lean:.19,tilt:0,twist:0}
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
const blend=(a:Vec,b:Vec,t:number)=>vec(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t))
const sides=(fn:(s:number)=>Vec):Pair<Vec>=>[fn(-1),fn(1)]

// Work in the same local frame as the rig. Limit each target before the
// elbow/knee solve, especially when the ball clears a reach on the run.
function within(a:Vec,b:Vec,length:number){
  const distance=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)
  return distance>length?blend(a,b,length/distance):b
}

// Keep the leading foot on the original side through the return. On a
// near miss, unwind from the amount reached without playing a strike.
export function splitReach(p:Player,tick:number,hit?:Contact,cue?:Hustle){
  if(hit?.huntsman&&hit.player===p.id&&p.pose==='dive'&&tick>=hit.tick){
    const age=tick-hit.tick
    return {ray:hit.huntsman,weight:1-ease((age-5)/29),age}
  }
  if(cue?.huntsman&&cue.amount>0)
    return {ray:cue.huntsman,weight:ease(cue.amount)*(1-ease(cue.age/18)),age:-1}
}

/** Fold at the hips and brace on both palms. The feet reach to
 * opposite sides while the outside shoe sweeps the ball back in. */
export function sideSplit(base:Stance,weight:number,age:number,side:number,point:Vec):Gesture {
  const sweep=age<0?0:ease(age/9)
  const touch=age<0?weight**3:1-sweep
  // Keep the shoulders within one arm length of the surface. Both
  // hands stay inside the shoes and support the lift out of the split.
  const y=-.44,z=1.29+.045*sweep,lean=1.51,tilt=-.016*side
  const legs=sides(s=>{
    const lead=s===side
    const x=lead?mix(2.22-.21*sweep,clamp(Math.abs(point.x)-.16,1.1,2.38),touch):2.38
    const lift=lead?mix(.36+.38*sweep,clamp(point.z-.17,.22,.96),touch):.22
    return within(vec(base.hip.x+.241*s,y,z),vec(s*x,lead?.13*sweep:0,lift),2.46)
  })
  return {
    shift:(y-base.hip.y)*weight,drop:(base.hip.z-z)*weight,lean:(lean-base.lean)*weight,
    tilt:(tilt-base.tilt)*weight,twist:-base.twist*weight,
    legs,legWeight:[weight,weight],kneePoles:sides(s=>vec(.65*s,.92,.30)),
    hands:sides(s=>vec(s*.49-side*.27,1.22,.13)),
    poles:sides(s=>vec(.69*s,-.83,-.10)),
    handWeight:weight,open:[weight,weight],
  }
}

/** A missed slide recovers on the visual clock. A saved ball uses the
 * actual contacted body part and stays independent of its outgoing arc. */
export function dive(p:Player,tick:number,ball:Ball,hit:Contact|undefined,
    local:(v:Vec)=>Vec,cue?:Hustle,base:Stance=rest):Gesture|undefined {
  if(!p.active||ball.holder===p.id)return
  const pose=p.pose
  const save=hit?.kind==='touch'&&hit.player===p.id&&hit.action==='save'&&hit.tick<=tick&&
    (pose==='dive'||pose==='header'||pose==='knee'||pose==='kick')?hit:undefined
  if(!save){
    const free=pose==='run'||pose==='idle'||pose==='rise'||pose==='fall'||pose==='land'||
      pose==='pump'||pose==='bump'||pose==='steal'||pose==='miss'
    if(!free||!cue?.amount||cue.kind!=='retrieve'&&cue.kind!=='save')return
    // The losing player's hands still have to push off the mat after
    // another player picks it up. Never start a new dive at a held ball.
    if(ball.holder!=null&&!cue.age)return
  }
  const age=save?tick-save.tick:cue!.age
  const duration=save?(p.poseTicks||42)-1:30
  const weight=(save?1:ease(cue!.amount))*(1-ease((age-12)/(duration-12)))
  if(weight<=0)return
  const point=local(save?save.p:ball.p)
  const air=p.grounded?0:ease(p.p.z/.82)
  const follow=ease(age/10)
  const fold=ease((age-12)/15)
  const push=follow*(1-fold)

  // Specify full extension once. Blend the deltas against the recorded
  // stride or jump so the hands can brace against the mat as it compresses.
  function reach(y:number,z:number,lean:number,tilt:number,twist:number,
      palms:Pair<Vec>,ankles:Pair<Vec>):Gesture {
    const shoulder=z+Math.sqrt(1.63**2-lean**2)-.05
    const hands=sides(s=>within(vec(base.hip.x+.35*tilt+.565*s,y+lean+s*twist,shoulder+s*tilt),
      palms[s<0?0:1],1.86))
    const legs=sides(s=>within(vec(base.hip.x+.241*s,y-.7*twist*s,z),ankles[s<0?0:1],2.46))
    return {
      shift:(y-base.hip.y)*weight,drop:(base.hip.z-z)*weight,lean:(lean-base.lean)*weight,
      tilt:(tilt-base.tilt)*weight,twist:(twist-base.twist)*weight,
      hands,handWeight:weight,legs,legWeight:[weight*air,weight*air],
      pitch:[.18,.08],kneePoles:[vec(-.71,.65,.11),vec(.63,.73,.06)],
    }
  }

  if(!save&&cue!.kind==='retrieve'){
    // Reach with the near arm, plant the other palm, then bring a foot
    // underneath before pushing off. Forward travel is the player's own.
    const brace=ease(age/9),plant=ease((age-7)/11),rise=ease((age-13)/13)
    const hand=vec(clamp(point.x+.12,.16,.8),clamp(point.y-.36,1.65,2.48),clamp(point.z-.18,.25,1.35))
    const low=blend(hand,vec(.58,1.95,.24),ball.holder==null?brace:1)
    const hands:Pair<Vec>=[vec(-.82,.96-.32*plant,.21+1.68*rise),
      blend(low,vec(.66,1.13,2.26),rise)]
    const legs:Pair<Vec>=[vec(-.55,-2.34+1.59*plant,.35+.52*air),
      vec(.62,-1.04+1.65*plant,.24+.5*air)]
    const out=reach(-.21+.22*rise,.72+.94*rise,1.38-.57*rise,
      .13-.27*brace+.14*rise,.21-.32*plant,hands,legs)
    out.legWeight=[weight,weight]
    out.kneePoles=[vec(-1,.21,-.03),vec(.99,.59,.18)]
    out.pitch=[.04,.01]
    out.head=vec(.04,1.73,1.95)
    out.headWeight=weight*(1-rise)
    out.open=[.76*weight,.94*weight]
    return out
  }

  // The returning ball may already be several feet away. Follow through
  // from the measured touch instead of chasing the rebound with a limb.
  const part=save?.part??(point.z>3.95?'head':point.z<1.21?'foot':'knee')
  const trail=vec(-.51,-1.42-.39*push+.97*fold,1.04+.56*push-.52*fold)
  if(part==='head'){
    const contact=vec(clamp(.45*point.x,-.42,.42),clamp(point.y-.18,.14,1.72),
      clamp(point.z-.35,4.22,5.31))
    const head=blend(contact,vec(.06,1.94-.83*fold,3.03+1.12*fold),follow)
    // Straighten to meet high balls. Stretch through the shoulders and
    // keep the arms out of the line of the header, even in profile.
    const high=ease((head.z-4.55)/.5)
    const lean=clamp(head.y-.29-.32*high,.05,1.36)
    const y=head.y-lean-.16-.18*high-.4*push
    const z=Math.min(2.66+.32*air,head.z-Math.sqrt(1.63**2-lean**2)-.79+.15*push-.1*high)
    const hands=sides(s=>vec(s*(1.54-.51*push),y-.54+1.84*push+.14*s,z+.54-.42*push-.08*s))
    const out=reach(y,z,lean,.36*head.x-.16*push,.22*push,hands,
      [trail,vec(.45,-.54-.97*push,.69+.22*push)])
    out.head=head;out.headWeight=weight
    return out
  }

  // Both leg saves sweep the arms clear. A kick hooks the toe beneath
  // the ball. A knee save folds the lower leg back and leads with the thigh.
  const hands:Pair<Vec>=[vec(-1.57,.85+.44*push,4.54-.63*push),
    vec(1.49,-.87-.36*push,3.19+.73*push)]
  if(part==='foot'){
    const pitch=-.11-.19*push+.21*fold
    const at=vec(clamp(point.x-.077,-.37,.87),clamp(point.y-.46,-.06,2.43),
      clamp(point.z-.39+pitch,.22,1.63))
    const heel=blend(at,vec(.43,2.09-1.62*fold,1.56-.88*fold),follow)
    const y=.16+.17*push
    const z=Math.min(2.47,heel.z+Math.sqrt(Math.max(.1,2.41**2-(heel.y-y-.12)**2-(heel.x-.24)**2)))
    const out=reach(y,z,-.34-.66*push,.18*push,-.19+.43*push,hands,[trail,heel])
    out.pitch=[.16,pitch]
    out.legWeight=[weight*air,weight]
    return out
  }

  const at=vec(clamp(point.x,.06,.62),clamp(point.y-.32,.31,1.86),clamp(point.z-.28,1.01,2.29))
  const knee=blend(at,vec(.25,1.41-.59*fold,2.48-.71*fold),follow)
  const shin=Math.min(.95,knee.z-.22)
  const heel=vec(.39,knee.y-Math.sqrt(1.22**2-shin**2),knee.z-shin)
  const y=clamp(knee.y-1.11,-.17,.75)
  const out=reach(y,Math.min(2.58,knee.z+.49),-.35-.63*push,.16*push,-.18+.31*push,
    hands,[trail,heel])
  out.knee=knee;out.kneeWeight=weight
  out.pitch=[.18,.09]
  out.legWeight=[weight*air,weight]
  return out
}
