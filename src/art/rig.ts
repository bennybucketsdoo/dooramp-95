import { COURT, HZ } from '../preset.ts'
import { vec } from '../shared.ts'
import { timeToLand } from '../physics/motion.ts'
import type { Player, Pair, Ball, Contact, Vec } from '../shared.ts'
import { clamp, mix } from './pixels.ts'
import { depth, projectWorld, SZ, SIDE, DOWN } from './projection.ts'
import { signature } from './signature.ts'
import { stridePose } from './stride.ts'
import { jumpPose } from './jump.ts'

// Each pose is built about the center between the soles, in local feet.
// x = the athlete's right, y = forward, z = height. A slightly steeper
// portrait projection keeps the head, jersey number and hands distinct.
export { SIDE, DOWN }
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

export function rig(p:Player,tick:number,ball:Ball,hit?:Contact,ready=false) {
  const holding=ball.holder===p.id,setup=holding&&ball.setupFoot===true
  const pose=setup?'kick':p.pose,dir=p.face
  const hitAge=hit?tick-hit.tick:99
  const orientation=(x:number,y:number)=>Math.atan2(x*COURT.cos+y*COURT.sin,depth(x,y))
  let angle=orientation(dir.x,dir.y)
  // A rear deflection can turn the athlete toward the outgoing ball. Keep
  // the contact-facing silhouette until the initial thrust has finished.
  if(pose==='rear'&&hit?.feet&&hit.part==='rear'&&hitAge<24){
    const [l,r]=hit.feet
    const turn=orientation(l.y-r.y,r.x-l.x)-angle
    angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*clamp((24-hitAge)/10)
  }
  const octant=(Math.round(angle*4/Math.PI)+8)%8
  // Keep the eight pixel portraits. The shoulders, shoes and jersey turn
  // continuously so a small change of direction never flips an entire pose.
  const sin=Math.sin(angle),cos=Math.cos(angle)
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
  const contact=hit?local(hit.p):vec()
  const impact=clamp((9-hitAge)/8)
  const elapsed=clamp(p.poseAge/Math.max(1,p.poseTicks))
  const action=p.poseTicks&&!setup&&!(holding&&pose==='clamp')?clamp((1-elapsed)*1.8):1
  const air=p.grounded?0:clamp(p.p.z/.8)
  const breath=Math.sin(tick*.047+p.id*2)
  const landing=pose==='land'||pose==='pump'
  const jumping=clamp(p.v.z/9)*air
  const press=clamp(-p.p.z/.54)
  const jump=jumpPose(p,tick)
  // Interpolate absolute foot targets before solving the knees and elbows.
  // The contact poses below can still take ownership of individual limbs.
  const base=jump?.weight===1?jump:stridePose(p,tick,sin,cos)
  const weight=jump?.weight??0
  const motion=jump??base
  const root=between(base.hip,motion.hip,weight)
  let hipY=root.y,hipZ=root.z,lean=mix(base.lean,motion.lean,weight)
  let twist=mix(base.twist,motion.twist,weight),tilt=mix(base.tilt,motion.tilt,weight),headReach=.04
  // Follow the real falling ball during a drop kick. A free-throw flick
  // starts on the shoe instead and stays balanced there through takeoff.
  const dropping=pose==='kick'&&hit?.action==='bobble'&&hit.kind==='release'
  const saving=hit?.action==='save'
  const target=setup||dropping?local(ball.p):contact
  const swing=dropping?clamp((2.52-target.z)/.92):0
  const wind=dropping?Math.sin(Math.PI*clamp((3.78-target.z)/2.18)):0
  const extension=setup||pose==='clamp'||dropping?0:clamp(hitAge/10)
  const seat=pose==='clamp'?action:pose==='spens'?action*(1-extension):0
  const strike=pose==='kick'||pose==='spens'?action*extension:0
  const sweep=clamp((elapsed-.05)*2.7)
  const brace=Math.sin(Math.PI*elapsed)
  const cheer=.5+.5*Math.sin(tick*.108+p.id*2)
  switch(pose){
    case 'cheer': lean=-.17;tilt=.16*cheer;hipZ-=.19*(1-cheer);break
    case 'bump': lean-=.47*brace;twist+=.3*brace;tilt+=.31*brace;hipZ-=.28*brace;break
    case 'whiff':
      lean+=(.14-.85*sweep)*action;twist-=.36*action;hipZ-=.18*action;break
    case 'dive':
      lean+=1.16*action*(1-.74*impact);hipZ-=.65*action*(1-impact)
      tilt-=.16*action;headReach+=.14*action;break
    case 'hold': case 'catch': lean=.14;break
    case 'knee':
      lean-=(saving?.52:.33)*action;tilt-=.12*action;hipZ-=.15*action
      if(saving)hipY+=.16*action
      break
    case 'kick':
      lean-=(.18+.19*air)*action+.48*strike-.27*wind
      hipZ-=.16*(1-air)*action;hipY+=.13*strike
      twist+=.16*(1-2*extension)*action;tilt-=.12*action;break
    case 'clamp': case 'spens':
      lean+=.29*seat-.86*strike;hipZ-=.18*seat;hipY+=.11*strike;break
    case 'header':
      lean+=.45*action;headReach+=.18*action;hipY-=.24*action;hipZ-=.16*action*(1-impact);break
    case 'rear':
      lean+=1.03*action;hipY-=(.48+.19*impact)*action;hipZ-=.16*action
      if(impact&&hit?.part==='rear')hipZ+=clamp(contact.z-hipZ-.46,-.16,.32)*impact
      twist+=.14*action;tilt+=.1*action;break
    case 'steal': case 'miss': lean+=.44*action;twist=.14*action;hipZ-=.22*action;break
    case 'block': case 'shoot': lean=.14;tilt=.09*action;break
    case 'stumble': lean+=.62*action;tilt=.32*action;hipZ-=1.04*action;break
  }
  const style=setup||dropping?undefined:signature(p,pose,tick,Math.min(p.poseAge,hitAge),holding)
  if(style){
    lean=clamp(lean+style.lean,-1.29,1.38)
    tilt+=style.tilt;twist+=style.twist;hipY+=style.shift;hipZ-=style.drop
  }
  const hip=vec(root.x,hipY,hipZ)
  const shoulders=vec(hip.x+.35*tilt,hipY+lean,hipZ+Math.sqrt(Math.max(.15,1.63**2-lean**2)))
  const neck=plus(shoulders,vec(.1*tilt,.04,.19))
  const head=plus(neck,vec(.5*tilt,.05+headReach,.60))
  if(hit?.part==='head'&&impact) {
    head.x+=clamp(contact.x-head.x,-.16,.16)*impact
    head.y+=clamp(contact.y-head.y,-.16,.16)*impact
    head.z+=clamp(contact.z-head.z,-.08,.14)*impact
  }
  // Call for the pass with one arm away from the flight path. Lower it
  // before the ball arrives, so a clean header never reads as a catch.
  let signal=0,away=0,raised=0
  if(ready&&!holding&&(pose==='idle'||pose==='run'||pose==='rise'||pose==='fall'||landing)){
    const b=project(local(ball.p)),h=project(head)
    signal=clamp((Math.hypot(b.x-h.x,b.y-h.y)-23)/33)
    away=b.x>h.x?-1:1
    raised=Math.abs(cos)<.4?-Math.sign(sin):-Math.sign(cos)*away
  }
  const arms=sides(s=>{
    const shoulder=plus(shoulders,vec(s*.565,s*twist,s*tilt-.05))
    const index=s===1?1:0
    const natural=plus(shoulder,between(base.arms[index],motion.arms[index],weight))
    let palm=natural
    const place=(x:number,y:number,z:number,t=action)=>{palm=between(natural,vec(x,y,z),t)}
    if(holding&&!setup&&pose!=='clamp'&&pose!=='spens'){
      const b=local(ball.p)
      place(b.x+s*.33,b.y-.05,b.z-.06,1)
    } else {
      if(signal&&s===raised){
        const wave=Math.sin(tick*.127+p.id*2.9)
        const hand=plus(shoulder,vec(s*(.53+.21*wave),away*sin*(.87+.18*wave),1.59-.12*wave))
        palm=between(natural,hand,signal)
      }
      switch(pose){
        case 'hold': case 'catch': place(s*.34,.98,3.79);break
        case 'shoot': place(s*.38,1.45,s===1?5.54:4.52);break
        case 'block': place(s*.32,.74,6.1+s*.15);break
        case 'bobble': place(.56*s,1.19,hit?.action==='mat'?2.88:4.79+s*.19);break
        case 'pass': place(s*.32,1.85,4.18);break
        case 'knee': place(s*1.57,-s*.42,4.25-s*.39);break
        case 'kick': {
          const backswing=.68+.36*wind
          const reach=s===1?backswing-2.22*Math.sqrt(extension):-backswing+1.04*extension
          place(s*(1.65+.26*air),reach,4.08+.43*jumping-.70*press-.21*s+extension*(s===1?-.28:.58))
          break
        }
        case 'header': place(s*1.45,-.99,3.21);break
        case 'spens': case 'clamp':
          place(s*(1.56+.24*air),.47-1.42*strike,3.94+.44*air-.68*press-.95*strike+s*.21)
          break
        case 'rear': place(1.14*s,1.98+s*.23,3.88+s*.48-.34*impact);break
        case 'steal': place(s*.52,s===1?2.05:1.34,3.86);break
        case 'cheer': place(s*.83,1.25-.61*cheer,4.2+(s===1?1.66*cheer:-.72),1);break
        case 'bump': place(s*.68,1.04,4.2+s*.27,brace);break
        case 'whiff': place(s*1.8,-s*(1.47*sweep-.66),4.3+s*.56);break
        case 'dive': place(s*1.04,2.53+s*.4,2.72+s*.43);break
        case 'miss': place(s*.88,1.87,4.52+s*.29);break
        case 'stumble': place(s*.77,1.2,.52);break
        case 'celebrate': place(s*1.03,.07,5.85+s*.24*breath,1);break
      }
      if(style)palm=between(palm,plus(shoulder,style.arms[s===1?1:0]),style.armWeight)
      if(!holding&&hit?.part==='hands'&&impact&&hit.kind==='release'){
        const at=plus(contact,vec(s*.32,-.05,-.04))
        palm=between(palm,at,impact)
      }else if(hit?.action==='block'&&impact){
        const at=vec(clamp(contact.x,-.62,.62)+s*.28,clamp(contact.y,.4,1.37),clamp(contact.z,4.6,6.35))
        palm=between(palm,at,impact)
      }
    }
    const pole=vec(s*.27,-.65,-1)
    const elbow=joint(shoulder,palm,pole,.94)
    return {shoulder,elbow,palm,side:s,curl:s===1&&style?style.wrist:0}
  })

  // Use the actual contacts while the mat bends, even if the torso turns.
  // Carry the launch stance into the first seven ticks, then unfold toward
  // the new footprint in the last seven ticks of flight.
  const age=tick-p.launchTick,[left,right]=p.launch
  const leaving=!p.grounded&&age>=0&&age<7&&Math.hypot(left.x+right.x,left.y+right.y)<=2*COURT.springs
  const pin=p.compress?weight:leaving?1-age/7:!p.grounded&&p.v.z<0?clamp(1-HZ*timeToLand(p)/7):0
  const soles=leaving?p.launch:p.feet
  // The two marks stay fixed through a reversal. Once the hips have
  // turned past them, put each leg on the nearer mark to avoid crossing.
  const mark=pin?local(plus(p.p,times(minus(soles[1],soles[0]),.5))):undefined
  const legs=sides(s=>{
    const upper=plus(hip,vec(.241*s,-twist*s*.7,0))
    const index=s===1?1:0
    let ankle=between(base.legs[index],motion.legs[index],weight)
    let toePitch=mix(base.pitch[index],motion.pitch[index],weight)
    if(mark){
      const side=mark.x<0?-s:s
      ankle=between(ankle,vec(side*mark.x,side*mark.y,.22),pin*pin*(3-2*pin))
      toePitch*=1-pin
    }
    if(pose==='whiff'&&s===1){
      ankle=between(ankle,vec(.69,-.54+2.53*sweep,.63+1.29*sweep),action)
      toePitch=mix(toePitch,.24-.62*sweep,action)
    }
    if(pose==='dive')ankle=between(ankle,vec(s*.43,-1.69+s*.48,1.18+s*.28),action*air)
    if(pose==='rear')ankle=between(ankle,vec(s*.47,-.82+s*.37,.22+air*(.58-s*.24)),action)
    if(pose==='clamp'||pose==='spens') {
      const lift=ball.scoop && holding?clamp((1.56-ball.p.z+p.p.z)/1.08):0
      const grip=vec(s*(.31+.11*lift),-.15-.25*air+.46*lift,.23+.22*air+.1*lift)
      ankle=between(ankle,between(grip,vec(s*.46,1.96,1.81),extension),action)
      toePitch=mix(toePitch,.13-.49*extension,action)
    }
    if(pose==='knee'){
      if(s===1){
        ankle=between(ankle,vec(.14,saving?.72:.39,.89),action)
        toePitch=.19
      }else if(saving)ankle=between(ankle,vec(-.42,-1.1,.22+.35*air),action)
    }
    if(pose==='header') ankle=between(ankle,vec(s*.32,-1.12+s*.4,.84),action)
    if(pose==='kick'&&s===-1){
      ankle=between(ankle,vec(-.42,-.18-air*(.83-.38*extension),.22+air*(.60-.33*extension)),action)
    }
    if(pose==='kick'&&s===1) {
      const at=vec(clamp(target.x-.077,-.17,.47),clamp(target.y-.46,.1,1.75),clamp(target.z-.48,.17,2.07))
      const flex=vec(.52,-.93,.92)
      const follow=vec(.31,1.95,1.92)
      if(dropping)ankle=between(between(ankle,flex,wind),at,swing*action)
      else ankle=between(ankle,between(at,follow,extension),action)
      toePitch=mix(toePitch,-.08+.32*wind-.27*extension,action)
    }
    if(style&&air&&pose!=='spens'&&(pose!=='kick'||s===-1)){
      const target=style.legs[s===1?1:0]
      ankle=between(ankle,target,style.legWeight*air)
    }
    if(pose==='stumble') ankle=between(ankle,vec(s*.43,-1,.24),action)
    let knee=joint(upper,ankle,vec(.19*s,1,0),1.24)
    if(pose==='dive'&&s===1&&hit?.part==='knee')knee=between(knee,vec(.23,1.21,1.93),impact)
    if(pose==='knee'&&s===1){
      const high=vec(.18,1.14,2.04)
      const contactKnee=vec(clamp(contact.x,.08,.54),clamp(contact.y,.44,saving?1.34:1.12),clamp(contact.z-.4,1.46,2.1))
      knee=between(knee,between(high,contactKnee,impact),action)
    }
    if(seat)knee=between(knee,vec(.48*s,.34,1.53),seat)
    const toe=plus(ankle,vec(s*.077,.46,-.083-toePitch))
    return {upper,knee,ankle,toe,side:s}
  })
  return {hip,shoulders,neck,head,arms,legs,twist,tilt,octant,project,cos,sin}
}

export type Rig=ReturnType<typeof rig>
