import { COURT, HZ } from '../preset.ts'
import { proportions } from './proportions.ts'
import type { Proportions } from './proportions.ts'
import { vec } from '../shared.ts'
import { timeToLand } from '../physics/motion.ts'
import type { Player, Pair, Ball, Contact, Vec, Windup } from '../shared.ts'
import { clamp, mix } from './pixels.ts'
import { depth, projectWorld, SX, SY, SZ, SIDE, DOWN } from './projection.ts'
import { signature } from './signature.ts'
import { stridePose } from './stride.ts'
import { jumpPose } from './jump.ts'
import { footwork } from './footwork.ts'
import { redirect } from './redirect.ts'
import { hands } from './hands.ts'
import { reception } from './reception.ts'
import { defense } from './defense.ts'
import { dive, sideSplit, splitReach } from './dives.ts'
import { impact as recoil } from './impact.ts'
import type { Hustle } from './hustle.ts'
import { celebration } from './celebrations.ts'
import { manner } from './personality.ts'
import type { Reaction } from './personality.ts'
import type { Act } from './afterPlay.ts'

export interface Expression {
  act?: Act; reaction?: Reaction; hustle?: Hustle; collision?: Contact
}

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

// A swept strike may happen at the very start of a tick. The displayed
// ball has already travelled for the rest of it. Carry the striking shoe
// or forehead through those few pixels, then ease into the regular follow.
// Reconstruct from the contact itself so seeking past a rebound is safe.
function strikePoint(hit:Contact,age:number){
  if(hit.kind!=='touch'||hit.sub==null||age<0||age>=5)return hit.p
  const t=age/5,dt=(1-hit.sub)/HZ*(1-t*t*(3-2*t))
  return plus(hit.p,times(hit.after,dt))
}

export function rig(p:Player,tick:number,ball:Ball,hit?:Contact,ready=false,cue?:Windup,expression?:Expression,
    size:Proportions=proportions.standard) {
  const holding=ball.holder===p.id,setup=holding&&ball.setupFoot===true
  const pose=setup?'kick':p.pose,dir=p.face
  const hitAge=hit?tick-hit.tick:99
  const act=expression?.act,reaction=expression?.reaction
  const dance=act&&!holding?celebration(act.kind,act.t,act.side):undefined
  const orientation=(x:number,y:number)=>Math.atan2(x*COURT.cos+y*COURT.sin,depth(x,y))
  let angle=orientation(dir.x,dir.y)
  const hustle=expression?.hustle
  const contest=!holding&&!dance&&(!cue||cue.kind==='catch'||hitAge===0)
  const split=contest?splitReach(p,tick,hit,hustle):undefined
  let leading=1
  if(split){
    // Turn the shoulders perpendicular to the reach, accounting for
    // the different horizontal and depth scales of the player sprite.
    const {x,y}=split.ray
    const across=(x*COURT.cos+y*COURT.sin)*SX/SIDE
    leading=across>0?-1:1
    const turn=Math.atan2(across,depth(x,y)*SY/DOWN)+leading*Math.PI/2-angle
    angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*split.weight
  }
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
    return vec((v.y*sin-v.x*cos)*SIDE,planar*DOWN-(v.z+(dance?.lift??0))*SZ,planar*SZ+v.z*DOWN)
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
  const action=p.poseTicks?clamp((1-elapsed)*1.8):1
  const air=p.grounded?0:clamp(p.p.z/.8)
  const breath=Math.sin(tick*.047+p.id*2)
  const landing=pose==='land'||pose==='pump'
  const jump=jumpPose(p,tick)
  // Interpolate absolute foot targets before solving the knees and elbows.
  // The contact poses below can still take ownership of individual limbs.
  const base=jump?.weight===1?jump:stridePose(p,tick,sin,cos)
  const weight=jump?.weight??0
  const motion=jump??base
  const root=between(base.hip,motion.hip,weight)
  let hipY=root.y,hipZ=root.z,lean=mix(base.lean,motion.lean,weight)
  let twist=mix(base.twist,motion.twist,weight),tilt=mix(base.tilt,motion.tilt,weight),headReach=.04
  // Only one specialist can own a contact. The recorded stance and
  // locomotion remain underneath the moving arms and legs throughout.
  const stance={hip:root,lean,tilt,twist}
  const rescue=split?sideSplit(stance,split.weight,split.age,leading,
    local(hit&&split.age>=0?strikePoint(hit,hitAge):ball.p)):
    contest?dive(p,tick,ball,hit,local,hustle,stance):undefined
  const guard=contest&&!rescue?defense(p,tick,ball,hit,local,hustle,stance):undefined
  // The knee follows through while the hands open around the returning ball.
  // Track only a ball still close to the chest, never a redirected flight.
  const recovering=p.grounded && pose==='knee' && hit?.action==='pop' && hit.part==='knee'
  const gather=recovering && hitAge>10 && ball.p.z-p.p.z>3 &&
    Math.hypot(ball.p.x-p.p.x,ball.p.y-p.p.y)<1.6?clamp((hitAge-10)/21):0
  const catchCue=cue?.kind==='catch' || gather?
    {kind:'catch' as const,amount:cue?.kind==='catch'?cue.amount:gather,age:0}:hustle
  const receive=guard||rescue||dance||setup?undefined:reception(p,tick,ball,hit,local,catchCue)
  const play=rescue??guard??receive
  const shoe=hit?.part==='foot'&&hitAge<5?{...hit,p:strikePoint(hit,hitAge)}:hit
  const foot=play?undefined:footwork(p,tick,ball,shoe,local,cue?.kind==='kick'?cue.amount:undefined)
  const aim=cue?.kind==='header'||cue?.kind==='rear'||cue?.kind==='knee'||cue?.kind==='tip'?
    {kind:cue.kind,amount:cue.amount}:undefined
  const body=foot || play && !(receive && recovering)?undefined:redirect(p,tick,ball,hit,local,aim)
  const hand=play||foot||body?undefined:hands(p,tick,ball,hit,local,cue)
  const finish=foot??body??hand
  const brace=!dance&&!reaction?.stopped&&(!play||play.handWeight<1)&&(!finish||finish.handWeight<1)?
    recoil(p,tick,ball,hit,local,expression?.collision,stance):undefined
  const gesture=play??brace
  const balance=brace?1-(play?.handWeight??finish?.handWeight??0):0
  const seat=foot?.seat??0
  const mood=!holding&&!cue&&!dance&&!gesture&&(!finish||reaction?.stopped||hand&&pose==='shoot')?
    manner(p,tick,hit,reaction):undefined
  if(finish){
    lean+=finish.lean;hipY+=finish.shift;hipZ-=finish.drop
    tilt+=finish.tilt;twist+=finish.twist
    headReach+=body?.headReach??0
  }
  if(brace){
    lean+=balance*brace.lean;tilt+=balance*brace.tilt;twist+=balance*brace.twist
    hipY+=balance*brace.shift;hipZ-=balance*brace.drop
  }
  if(play){
    lean+=play.lean;tilt+=play.tilt;twist+=play.twist
    hipY+=play.shift;hipZ-=play.drop
  }
  const cheer=.5+.5*Math.sin(tick*.108+p.id*2)
  switch(pose){
    case 'cheer': lean=-.17;tilt=.16*cheer;hipZ-=.19*(1-cheer);break
    case 'miss': if(!gesture){lean+=.44*action;twist=.14*action;hipZ-=.22*action}break
  }
  const styleWeight=gesture?0:finish?.style??1
  const style=styleWeight?signature(p,pose,tick,Math.min(p.poseAge,hitAge),holding):undefined
  if(style){
    lean+=style.lean*styleWeight;tilt+=style.tilt*styleWeight;twist+=style.twist*styleWeight
    hipY+=style.shift*styleWeight;hipZ-=style.drop*styleWeight
  }
  if(mood){
    lean+=mood.lean;tilt+=mood.tilt;twist+=mood.twist
    hipY+=mood.shift;hipZ-=mood.drop
  }
  if(dance){
    const f=dance.weight
    lean=mix(lean,dance.lean,f);tilt=mix(tilt,dance.tilt,f);twist=mix(twist,dance.twist,f)
    hipY=mix(hipY,dance.shift,f);hipZ=mix(hipZ,2.62-dance.drop,f)
  }
  lean=clamp(lean,-1.29,split?1.51:1.38)
  // Shorten the frame before solving the joints. Sole positions and absolute
  // ball targets stay in world units. Let small players stretch up for headers.
  const stretch=Math.max(body?.headWeight??0,gesture?.headWeight??0,hit?.part==='head'?impact:0)
  const length=mix(size.length,1,stretch)
  if(length!==1)hipZ=.22+(hipZ-.22)*length
  const plant=body?.plant??0
  const hip=vec(root.x*(1-(dance?.weight??0))-.17*plant,hipY,hipZ)
  const shoulders=vec(hip.x+.35*tilt,hipY+lean*length,hipZ+length*Math.sqrt(Math.max(.15,1.63**2-lean**2)))
  const neck=plus(shoulders,vec(.1*tilt,.04,.19))
  let head=plus(neck,vec(.5*tilt,.05+headReach,.60))
  if(gesture?.head)head=between(head,gesture.head,gesture.headWeight??0)
  else if(body?.head){
    const reach=body.headWeight??0
    head=between(head,body.head,reach)
    // Extend the trunk with the forehead on high feeds. Preserve the
    // usual neck length, leaving the feet and the recorded ball alone.
    const b=local(hit?.part==='head'&&pose==='header'?strikePoint(hit,hitAge):ball.p)
    const a=project(head),target=project(b)
    const gap=Math.hypot(target.x-a.x,target.y-a.y)
    if(gap>12&&reach>0){
      const delta=minus(b,head)
      const t=Math.min(1-12/gap,.24/Math.max(.01,Math.hypot(delta.x,delta.y,delta.z)))*reach
      for(const key of ['x','y','z'] as const){
        const move=delta[key]*t
        head[key]+=move
        neck[key]+=.85*move
        shoulders[key]+=.85*move
        hip[key]+=.48*move
      }
    }
  }
  else if(!body&&hit?.part==='head'&&impact) {
    head.x+=clamp(contact.x-head.x,-.28,.28)*impact
    head.y+=clamp(contact.y-head.y,-.24,.24)*impact
    head.z+=clamp(contact.z-head.z,-.08,.14)*impact
  }
  // Call for the pass with one arm away from the flight path. Lower it
  // before the ball arrives, so a clean header never reads as a catch.
  let signal=0,away=0,raised=0
  if(ready&&!holding&&!gesture&&(pose==='idle'||pose==='run'||pose==='rise'||pose==='fall'||landing)){
    const b=project(local(ball.p)),h=project(head)
    signal=clamp((Math.hypot(b.x-h.x,b.y-h.y)-23)/33)*clamp(1-2*(cue?.amount??0))
    away=b.x>h.x?-1:1
    raised=Math.abs(cos)<.4?-Math.sign(sin):-Math.sign(cos)*away
  }
  const arms=sides(s=>{
    const shoulder=plus(shoulders,vec(s*.565*size.shoulders,s*twist,s*tilt-.05))
    const index=s===1?1:0
    const arm=between(base.arms[index],motion.arms[index],weight)
    if(mood)arm.y*=mood.armSwing
    const natural=plus(shoulder,length===1?arm:times(arm,length))
    // Poses scale with the wearer. A pass, a save or a shared high five
    // still uses its original target so the hands meet the intended point.
    const idle=mood?.hands?.[index]
    const relaxed=idle&&length!==1?times(idle,length):idle
    let palm=relaxed&&mood&&!reaction?.stopped?between(natural,relaxed,mood.handWeight):natural
    const place=(x:number,y:number,z:number,t=action)=>{palm=between(natural,vec(x,y,z),t)}
    if(signal&&s===raised){
      const wave=Math.sin(tick*.127+p.id*2.9)
      const hand=plus(shoulder,vec(s*(.53+.21*wave),away*sin*(.87+.18*wave),1.59-.12*wave))
      palm=between(natural,hand,signal)
    }
    switch(pose){
      case 'cheer': place(s*.83,1.25-.61*cheer,4.2+(s===1?1.66*cheer:-.72),1);break
      case 'miss': if(!gesture)place(s*.88,1.87,4.52+s*.29);break
      case 'celebrate': place(s*1.03,.07,5.85+s*.24*breath,1);break
    }
    if(brace&&play)palm=between(palm,brace.hands[index],brace.handWeight)
    if(finish)palm=between(palm,finish.hands[index],finish.handWeight)
    if(style)palm=between(palm,plus(shoulder,style.arms[index]),style.armWeight*styleWeight)
    if(gesture){
      const target=gesture.hands[index]
      const delta=minus(target,shoulder)
      const reach=dot(delta,delta)>1.88**2?plus(shoulder,times(norm(delta),1.88)):target
      palm=between(palm,reach,gesture.handWeight*(play?1:balance))
    }
    if(relaxed&&mood&&reaction?.stopped&&(!signal||s!==raised))
      palm=between(palm,relaxed,mood.handWeight)
    if(dance){
      const hands=dance.hands[index]
      const target=length===1||act?.kind==='five'?hands:vec(hands.x*length,hands.y,hands.z*length)
      palm=between(palm,target,dance.weight)
    }
    const tuck=hand?.elbow??0
    const pole=vec(s*(.27+tuck*(s===1?-.38:.32)),-.65+.76*tuck,-1)
    const bend=gesture?.poles?between(pole,gesture.poles[index],gesture.handWeight):
      dance?.poles?between(pole,dance.poles[index],dance.weight):
      reaction?.kind==='miss'&&mood?between(pole,vec(s*1.3,-.33,0),mood.emotion):pole
    const elbow=joint(shoulder,palm,bend,.94*length)
    const curl=gesture?.curl?.[index]??(s===1?Math.max(hand?.curl??0,(style?.wrist??0)*styleWeight):0)
    const active=s===(act?.side??1)
    const open=gesture?.open?.[index]??(dance&&(act?.kind!=='five'||active)?dance.open*dance.weight:0)
    const pointing=dance&&act?.kind==='point'&&active?dance.weight:dance?.doublePoint??0
    return {shoulder,elbow,palm,side:s,curl,open,pointing,forwardPoint:act?.kind==='doublePoint',
      directional:!!gesture,plant:split?.weight??0}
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
  const mark=pin||plant?local(plus(p.p,times(minus(soles[1],soles[0]),.5))):undefined
  const legs=sides(s=>{
    const upper=plus(hip,vec(.241*s*size.hips,-twist*s*.7,0))
    const index=s===1?1:0
    let ankle=between(base.legs[index],motion.legs[index],weight)
    let toePitch=mix(base.pitch[index],motion.pitch[index],weight)
    if(mood&&ankle.z>.22)ankle.z=.22+(ankle.z-.22)*mood.stride
    if(mark){
      const side=mark.x<0?-s:s
      const planted=Math.max(pin,plant)
      ankle=between(ankle,vec(side*mark.x,side*mark.y,.22),planted*planted*(3-2*planted))
      toePitch*=1-planted
    }
    const strike=foot??body
    if(strike && !plant){
      const t=strike.legWeight[index]
      ankle=between(ankle,strike.legs[index],t)
      toePitch=mix(toePitch,strike.pitch[index],t)
    }
    const effort=(gesture?.legWeight?.[index]??0)*(play?1:balance)
    if(gesture?.legs&&effort){
      ankle=between(ankle,gesture.legs[index],effort)
      toePitch=mix(toePitch,gesture.pitch?.[index]??0,effort)
    }
    if(style&&air&&pose!=='spens'&&(pose!=='kick'||s===-1)){
      const target=style.legs[s===1?1:0]
      ankle=between(ankle,target,style.legWeight*air*styleWeight)
    }
    if(dance){
      ankle=between(ankle,dance.legs[index],dance.weight)
      toePitch=mix(toePitch,dance.pitch[index],dance.weight)
    }
    // A split trailing leg counterbalances the overarm throw. The landing
    // blend returns each foot to its physical mark before first contact.
    const rack=holding?Math.min(1,ball.rackArm??0):hit?.rack && pose==='shoot'?clamp(1-hitAge/30):0
    if(rack && air){
      const extension=rack*air*(1-pin)
      ankle=between(ankle,s===1?vec(.52,-.53,.38):vec(-.5,-1.73,1.17),extension)
      toePitch=mix(toePitch,.27,extension)
    }
    // Ben opens his knees to the sides while his shins hang below them.
    const flare=act?.kind==='doublePump'&&dance?clamp(dance.lift/.76):0
    const pole=vec((.19+.62*flare)*s,1,0)
    const bend=gesture?.kneePoles?between(pole,gesture.kneePoles[index],effort):pole
    let knee=joint(upper,ankle,bend,1.24*length)
    if(gesture?.knee&&s===1)knee=between(knee,gesture.knee,gesture.kneeWeight??0)
    const lift=s===1 && plant?body?.kneeWeight??0:0
    if(lift && body?.knee){
      // Rotate the two bones independently. Blending ankle positions
      // directly would shorten the shin halfway up or drag the pointed toe.
      const shin=minus(ankle,knee),trailing=minus(body.legs[1],body.knee)
      const thigh=norm(minus(between(knee,body.knee,lift),upper))
      knee=plus(upper,times(thigh,1.24*length))
      ankle=plus(knee,times(norm(between(shin,trailing,lift)),1.24*length))
      toePitch=Math.min(Math.max(0,ankle.z-.22),body.pitch[1]*lift)
    }else if(body?.knee&&s===1)knee=between(knee,body.knee,body.kneeWeight??0)
    if(seat)knee=between(knee,vec(.48*s,.34,1.53),seat)
    const turnOut=split?.weight??0
    const toe=plus(ankle,vec(s*(.077+.26*turnOut),.46-.15*turnOut-.24*lift,-.083-toePitch))
    return {upper,knee,ankle,toe,side:s}
  })
  return {hip,shoulders,neck,head,arms,legs,twist,tilt,octant,project,cos,sin}
}

export type Rig=ReturnType<typeof rig>
