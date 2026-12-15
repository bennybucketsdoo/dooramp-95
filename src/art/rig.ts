import { COURT } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Player, Pair, Ball, Contact, Vec } from '../shared.ts'
import { clamp, mix } from './pixels.ts'
import { depth, projectWorld, SZ } from './projection.ts'

// Each pose is built about the center between the soles, in local feet.
// x = the athlete's right, y = forward, z = height. A slightly steeper
// portrait projection keeps the head, jersey number and hands distinct.
export const SIDE=20.2, DOWN=10.1
export const plus=(a:Vec,b:Vec)=>vec(a.x+b.x,a.y+b.y,a.z+b.z)
export const minus=(a:Vec,b:Vec)=>vec(a.x-b.x,a.y-b.y,a.z-b.z)
export const times=(a:Vec,t:number)=>vec(a.x*t,a.y*t,a.z*t)
export const between=(a:Vec,b:Vec,t:number)=>vec(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t))
export const dot=(a:Vec,b:Vec)=>a.x*b.x+a.y*b.y+a.z*b.z
export const norm=(a:Vec)=>times(a,1/Math.max(.0001,Math.hypot(a.x,a.y,a.z)))
export const cross=(a:Vec,b:Vec)=>vec(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
const sides=<T>(fn:(side:number)=>T):Pair<T>=>[fn(-1),fn(1)]

/** Two equal bones, bending toward a pole. IK keeps feet in place while the
 * pelvis lowers and keeps palms on the ball during a moving catch. */
function joint(a:Vec,b:Vec,pole:Vec,length:number) {
  const d=minus(b,a),axis=norm(d)
  const bend=norm(minus(pole,times(axis,dot(axis,pole))))
  return plus(between(a,b,.5),times(bend,Math.sqrt(Math.max(.01,length*length-dot(d,d)*.25))))
}

export function rig(p:Player,tick:number,ball:Ball,hit?:Contact) {
  const pose=p.pose,dir=p.face
  const angle=Math.atan2(dir.x*COURT.cos+dir.y*COURT.sin,depth(dir.x,dir.y))
  const octant=(Math.round(angle*4/Math.PI)+8)%8
  const sin=Math.sin(octant*Math.PI/4),cos=Math.cos(octant*Math.PI/4)
  const project=(v:Vec)=>{
    const planar=v.x*sin+v.y*cos
    return vec((v.y*sin-v.x*cos)*SIDE,planar*DOWN-v.z*SZ,planar*SZ+v.z*DOWN)
  }
  // An actual swept contact can occur anywhere on the edge of the reach
  // volume. Resolve the contact into sprite space before the follow-through.
  const local=(v:Vec)=>{
    const a=projectWorld(p.p),b=projectWorld(v),z=v.z-p.p.z
    const x=(b.x-a.x)/SIDE,y=(b.y-a.y+z*SZ)/DOWN
    return vec(-cos*x+sin*y,sin*x+cos*y,z)
  }
  const hitAge=hit?tick-hit.tick:99
  const contact=hit?local(hit.p):vec()
  const impact=clamp((9-hitAge)/8)
  const elapsed=clamp(p.poseAge/Math.max(1,p.poseTicks))
  const action=p.poseTicks?clamp((1-elapsed)*1.8):1
  const holding=ball.holder===p.id
  const air=p.grounded?0:clamp(p.p.z/.8)
  const speed=clamp(Math.hypot(p.v.x,p.v.y)/6)
  const stride=Math.sin((tick+p.id*9)*.143)
  const run=speed*(1-air)
  const breath=Math.sin(tick*.047+p.id*2)
  const compress=clamp(-p.p.z/.38)
  const bracing=air*clamp(-p.v.z/9)*.14
  const landing=pose==='land'||pose==='pump'
  const press=Math.max(compress,landing?.55*action:0)
  const jumping=clamp(p.v.z/9)*air
  let hipZ=2.62-press*.56-bracing+breath*.04-run*(.06+.15*Math.abs(stride))
  let hipY=-.06-.26*press,lean=.19+.24*press+.16*speed
  let twist=.08*stride*run,tilt=.01*breath,headReach=.04
  let strike=0
  switch(pose){
    case 'hold': case 'catch': lean=.14;break
    case 'knee': lean-=.33*action;tilt-=.12*action;hipZ-=.15*action;break
    case 'kick': case 'spens':
      strike=hit?.action==='bobble'?clamp((hitAge-11)/24)*action:action
      lean-=(pose==='spens'?.76:.53)*strike;hipY+=.08*strike;tilt-=.10*strike;break
    case 'clamp': lean+=.27;hipZ-=.26;break
    case 'header':
      lean+=.45*action;headReach+=.18*action;hipY-=.24*action;hipZ-=.16*action*(1-impact);break
    case 'rear': lean+=.77*action;hipY-=.37*action;hipZ-=.12*action;break
    case 'steal': case 'miss': lean+=.44*action;twist=.14*action;hipZ-=.22*action;break
    case 'block': case 'shoot': lean=.14;tilt=.09*action;break
    case 'stumble': lean+=.62*action;tilt=.32*action;hipZ-=1.04*action;break
  }
  const hip=vec(0,hipY,hipZ)
  const shoulders=vec(.35*tilt,hipY+lean,hipZ+Math.sqrt(Math.max(.15,1.63**2-lean**2)))
  const neck=plus(shoulders,vec(.1*tilt,.04,.19))
  const head=plus(neck,vec(.5*tilt,.05+headReach,.60))
  if(hit?.part==='head'&&impact) {
    head.x+=clamp(contact.x-head.x,-.16,.16)*impact
    head.y+=clamp(contact.y-head.y,-.16,.16)*impact
    head.z+=clamp(contact.z-head.z,-.08,.14)*impact
  }
  const arms=sides(s=>{
    const shoulder=plus(shoulders,vec(s*.565,s*twist,s*tilt-.05))
    const lifted=.34*air+.16*press+.3*jumping
    const ready=(1-run)*(.5+.36*Math.sin(p.id*4+tick*.017))
    const natural=plus(shoulder,vec(s*(.21+lifted+.1*ready),.28-.54*s*run*stride+.49*ready,
      -1.58+lifted*.85+.46*run+.04*breath*s+.39*ready))
    let palm=natural
    const place=(x:number,y:number,z:number,t=action)=>{palm=between(natural,vec(x,y,z),t)}
    if(holding&&pose!=='clamp'&&pose!=='spens'){
      const b=local(ball.p)
      place(b.x+s*.33,b.y-.05,b.z-.06,1)
    } else {
      switch(pose){
        case 'hold': case 'catch': place(s*.34,.98,3.79);break
        case 'shoot': place(s*.38,1.45,s===1?5.54:4.52);break
        case 'block': place(s*.32,.74,6.1+s*.15);break
        case 'bobble': place(.56*s,1.19,hit?.action==='mat'?2.88:4.79+s*.19);break
        case 'pass': place(s*.32,1.85,4.18);break
        case 'knee': place(s*1.57,-s*.42,4.25-s*.39);break
        case 'kick': place(s*1.68,-s*.97,4.27-s*.68,.27*action+.73*strike);break
        case 'header': place(s*1.45,-.99,3.21);break
        case 'spens': place(s*1.37,-.76,3.15);break
        case 'clamp': place(s*1.23,.94,3.86);break
        case 'rear': place(.4*s,1.83,3.26);break
        case 'steal': place(s*.52,s===1?2.05:1.34,3.86);break
        case 'miss': place(s*.88,1.87,4.52+s*.29);break
        case 'stumble': place(s*.77,1.2,.52);break
        case 'celebrate': place(s*1.03,.07,5.85+s*.24*breath,1);break
      }
      if(hit?.part==='hands'&&impact&&hit.kind==='release'){
        const at=plus(contact,vec(s*.32,-.05,-.04))
        palm=between(palm,at,impact)
      }else if(hit?.action==='block'&&impact){
        const at=vec(clamp(contact.x,-.62,.62)+s*.28,clamp(contact.y,.4,1.37),clamp(contact.z,4.6,6.35))
        palm=between(palm,at,impact)
      }
    }
    const pole=vec(s*.27,-.65,-1)
    const elbow=joint(shoulder,palm,pole,.94)
    return {shoulder,elbow,palm,side:s}
  })

  const legs=sides(s=>{
    const upper=plus(hip,vec(.241*s,-twist*s*.7,0))
    const step=s*stride
    const flight=air*(.38+.55*speed)
    const lift=Math.max(0,-s*Math.cos((tick+p.id*9)*.143))*.62*run
    let ankle=vec(s*(.42+.13*press),s*.07+step*run*.96+flight*(s*.69-.24),
      .22+lift+flight*(s===1?.58:.33))
    let toePitch=air*.16+lift*.3
    if(pose==='clamp'||pose==='spens') {
      ankle=between(ankle,vec(s*.14,.21,.4),action)
    }
    if(pose==='knee'&&s===1){
      ankle=between(ankle,vec(.14,.39,.89),action)
      toePitch=.19
    }
    if(pose==='header') ankle=between(ankle,vec(s*.32,-1.12+s*.4,.84),action)
    if(strike&&(s===1||pose==='spens')) {
      ankle=between(ankle,vec(s*.22,1.81,1.16+Math.min(1,elapsed*2)*.88),strike)
      if(impact&&(hit?.part==='foot'||hit?.part==='legs')){
        const at=vec(s*.15,clamp(contact.y-.45,.37,1.7),clamp(contact.z-.28,.23,2.02))
        ankle=between(ankle,at,impact)
      }
      toePitch=-.32
    }
    if(pose==='stumble') ankle=between(ankle,vec(s*.43,-1,.24),action)
    let knee=joint(upper,ankle,vec(.19*s,1,0),1.24)
    if(pose==='knee'&&s===1){
      const high=vec(.18,1.14,2.04)
      const contactKnee=vec(clamp(contact.x,.08,.54),clamp(contact.y,.44,1.12),clamp(contact.z-.4,1.46,2.1))
      knee=between(knee,between(high,contactKnee,impact),action)
    }
    if(pose==='clamp')knee=between(knee,vec(.43*s,.45,1.36),action)
    const toe=plus(ankle,vec(s*.077,.46,-.083-toePitch))
    return {upper,knee,ankle,toe,side:s}
  })
  return {hip,shoulders,neck,head,arms,legs,twist,tilt,octant,project,cos,sin}
}

export type Rig=ReturnType<typeof rig>
