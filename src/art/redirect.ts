import { vec } from '../shared.ts'
import type { Ball, Contact, Pair, Player, Vec } from '../shared.ts'
import { clamp, mix } from './pixels.ts'

export type RedirectKind='header'|'tip'|'knee'|'rear'
export interface RedirectPreparation { kind:RedirectKind; amount:number }
export interface RedirectMotion {
  lean:number; tilt:number; twist:number; drop:number; shift:number; headReach:number
  hands:Pair<Vec>; handWeight:number
  legs:Pair<Vec>; legWeight:Pair<number>; pitch:Pair<number>
  style:number
  head?:Vec; headWeight?:number
  knee?:Vec; kneeWeight?:number; plant?:number
}

function ease(t:number) {
  const x=clamp(t)
  return x*x*(3-2*x)
}

// Step onto the left shoe before the right thigh drives upward. A short
// follow-through carries the knee past the ball, then sets the foot back
// on the mat before the next bounce. All timing comes from the snapshot.
function plantedPop(point:Vec,amount:number,age:number):RedirectMotion{
  const settle=ease((age-4)/16)
  const plant=ease(amount/.38)*(1-settle)
  const lift=ease((amount-.12)/.88)*(1-settle)
  const spread=ease(amount/.74)*(1-ease((age-6)/15))
  const through=ease(age/6)
  const x=clamp(point.x,.18,.55)
  const y=clamp(point.y,1.05,1.38)-.05*through
  const z=clamp(point.z-.38,2.05,2.79)+.19*through
  const knee=vec(x,y,z)
  return {
    plant,style:0,lean:-.35*lift,shift:.06*lift,headReach:-.025*lift,
    tilt:-.11*plant,twist:-.18*lift,drop:.12*plant-.08*lift,
    hands:[vec(-1.73,.51+.42*lift,3.47-.11*lift),
      vec(1.18,-.50-.90*lift,3.11+.22*through)],
    handWeight:spread,
    knee,kneeWeight:lift,legWeight:[0,lift],pitch:[0,.36],
    legs:[vec(-.42,0,.22),vec(x+.07,y-.44-.15*through,z-1.16)],
  }
}

// Two hands bring the ball up with the jumper. Through contact his chest
// travels past the hips, his hands part below the ball and the trailing
// feet swing through into a split landing. Age starts on forehead contact.
function closeHeader(p:Player,point:Vec,amount:number,age:number):RedirectMotion {
  const lift=Math.min(1,amount),nod=ease(amount-1)
  const drive=ease(age/10),open=ease((age+1.4*nod)/7),stride=ease((age-3)/15)
  const recover=1-ease((age-17)/20)
  const forward=lift*recover
  const air=forward*ease(p.p.z/.78)
  const step=air*(1-ease((age-18)/14))
  const cradle=(side:number)=>vec(point.x+side*.36,point.y-.04,point.z-.05-.10*nod)
  const palm=(side:number)=>{
    const hold=cradle(side)
    const lead=side===1
    // Keep the guide hand in front as the other arm swings back.
    const reach=lead?2.03+.19*stride:.78-1.28*stride
    const height=lead?4.05-.68*stride:3.82-.65*stride
    return vec(mix(hold.x,side*(.85+.25*drive),open),
      mix(hold.y,reach,open),mix(hold.z,height,open))
  }
  return {
    style:0,lean:forward*(.04+.16*nod+.53*drive),shift:air*(.06+.15*nod+.32*drive),
    headReach:forward*(.01+.13*nod+.12*drive),headWeight:forward,
    drop:forward*(.03+.24*drive),
    tilt:forward*(.03-.12*drive),twist:forward*(.06+.24*drive),
    hands:[palm(-1),palm(1)],handWeight:recover,
    // Both shoes trail the push-off. One knee comes up first, then its
    // foot extends to catch the player's weight in front of the other.
    legs:[vec(-.34,-1.12+.42*stride,.73+.36*drive),
      vec(.35,-.91+2.06*stride,.61+.83*drive-.96*stride)],
    legWeight:[step,step],pitch:[.31-.1*stride,.29-.35*stride],
  }
}

// A queued touch winds up as the ball approaches. Once the ball changes
// course, let the strike finish from the recorded contact, even on rewind.
export function redirect(p:Player,tick:number,ball:Ball,hit:Contact|undefined,
    local:(v:Vec)=>Vec,prepare?:RedirectPreparation):RedirectMotion|undefined {
  if(ball.holder===p.id){
    if(ball.headerLift!=null)return closeHeader(p,local(ball.p),ball.headerLift,0)
    return
  }
  const pose=p.pose
  if(hit?.selfHeader && hit.player===p.id && hit.tick<=tick &&
    (pose==='header' && hit.kind==='touch' || hit.kind==='release' && hit.tick===tick))
    return closeHeader(p,local(hit.p),2,tick-hit.tick)
  const touch=hit?.kind==='touch'&&hit.player===p.id&&hit.tick<=tick?hit:undefined
  if(p.grounded && pose==='knee' && touch?.part==='knee' && touch.action==='pop')
    return plantedPop(local(touch.p),1,tick-touch.tick)
  if(p.grounded && prepare?.kind==='knee' && prepare.amount>0)
    return plantedPop(local(ball.p),prepare.amount,0)
  const active=pose==='header'||pose==='knee'||pose==='rear'?pose:
    pose==='shoot'&&touch?.action==='tip'?'tip':undefined
  // Contact with another player can start a short bump during the final
  // approach. Keep tracking the ball through that body check.
  const free=pose==='idle'||pose==='run'||pose==='rise'||pose==='fall'||pose==='pump'||pose==='land'||pose==='bump'
  const kind=active??(free&&prepare?.amount?prepare.kind:undefined)
  if(!kind)return
  const part=kind==='tip'?'hands':kind==='header'?'head':kind
  const strike=active&&touch?.part===part?touch:undefined
  const age=strike?tick-strike.tick:p.poseAge
  const phase=active?clamp(age/(p.poseTicks||34)):0
  const approach=active?1:clamp(prepare!.amount)
  const weight=ease(approach/.65)*(1-ease((phase-.38)/.57))
  // First open the chest, then transfer through contact. The follow-through
  // continues past impact before the normal jump or stride takes over.
  const load=approach===1?0:Math.sin(Math.PI*approach)
  const drive=ease((approach-.42)/.58)
  const follow=ease(phase/.31)
  const meet=drive*(1-follow)
  const point=strike?local(strike.p):!active?local(ball.p):undefined
  const air=p.grounded?0:ease(p.p.z/.82)
  const sink=clamp(-p.p.z/.54)
  const lateral=point?clamp(point.x,-1,1):0
  const common={
    handWeight:weight,legWeight:[air*weight,air*weight] as Pair<number>,
    style:.58*follow*weight,
  }
  if(kind==='header'){
    // Let both hands sweep behind the shoulders so the forehead is the
    // only leading point. A pop goes up, a shot drives forward and down.
    const pop=strike?.action==='pop'
    const nod=(pop?-.24:.43)*follow
    const spread=1.31+.38*load+.29*follow
    const sweep=.49*load-.80*drive-.22*follow
    const z=3.81+.37*load-.55*drive+.58*follow-.56*sink
    return {
      ...common,
      lean:weight*(-.54*load+.41*drive+nod),shift:weight*(-.13*drive+.08*follow),
      tilt:weight*(.24*lateral*meet-.08*load),twist:weight*(.22*load-.18*follow),
      drop:weight*(.10*load+(pop?-.04:.24)*follow),
      headReach:weight*(-.11*load+.18*drive+.10*follow),
      head:point?vec(.26*lateral,clamp(.72*point.y,.12,.94),
        clamp(point.z-.40,4.72,5.23)-.56*sink):undefined,
      headWeight:point?meet:0,
      hands:[vec(-spread,sweep+.15,z-.09),vec(spread,sweep-.15,z+.09)],
      legs:[vec(-.43,-1.24+.48*follow,1.09+.32*load),
        vec(.41,.38*load-.53*drive-.75*follow,.71+.54*follow)],
      pitch:[.19,.14],
    }
  }
  if(kind==='tip'){
    // A single reaching hand with the guide arm flared below the pass.
    // The wrist travels forward after contact, then drops with the elbow.
    const reach=point?vec(clamp(point.x+.07,-.36,.92),clamp(point.y-.19,.49,1.69),
      clamp(point.z-.23,3.65,5.81)):vec(.22,1.23,5.46)
    return {
      ...common,style:.21*follow*weight,
      lean:weight*(-.24*load+.20*drive+.30*follow),shift:.12*drive*weight,
      tilt:weight*(.19*drive-.32*follow),twist:weight*(-.24*load+.26*drive),
      drop:.14*follow*weight,headReach:0,
      hands:[vec(-1.63,.38*load-.66*drive,3.62-.26*follow),
        vec(mix(.89,reach.x,drive),mix(.35,reach.y,drive)+follow*(1.94-reach.y),
          mix(4.75,reach.z,drive)+follow*(4.54-reach.z))],
      legs:[vec(-.49,-1.16,.94),vec(.43,.55-.78*follow,.71)],
      pitch:[.14,.08],
    }
  }
  if(kind==='rear'){
    // Hinge at the hips and send the arms forward to counterbalance the
    // backward impulse. Match the seat to the height of the incoming ball.
    const back=point?clamp(-point.y-.28,.40,.88):.55
    const lower=point?clamp(2.94-point.z,-.13,.36):.11
    const reach=1.12*load+1.88*drive-.54*follow
    const z=4.49-.84*drive+.38*follow-.54*sink
    return {
      ...common,lean:weight*(.36*load+1.02*drive+.13*follow),
      shift:-weight*(.18*load+back*meet+.69*follow),
      tilt:weight*(.17*lateral*meet+.09*follow),twist:weight*(.18*load-.16*follow),
      drop:weight*(.29*load+lower*meet+.16*follow),headReach:.08*weight,
      hands:[vec(-1.13,reach,z+.17),vec(1.13,reach,z-.17)],
      legs:[vec(-.48,-1.22+.49*follow,.82+.27*follow),
        vec(.45,-.36-.86*follow,1.17-.36*follow)],
      pitch:[.07,.19],
    }
  }
  // The right thigh lifts under the ball. The hand on the opposite side
  // drives forward, while the standing leg keeps its original footprint.
  const saving=strike?.action==='save'
  const knee=point?vec(clamp(point.x,.07,.51),clamp(point.y,.54,saving?1.34:1.16),
    clamp(point.z-.38,1.47,2.12)):vec(.16,.81,1.84)
  const forward=mix(.55,knee.y,drive)+follow*((saving?1.45:1.18)-knee.y)
  const height=mix(1.35,knee.z,drive)+follow*(2.46-knee.z)
  return {
    ...common,legWeight:[air*weight,weight],
    lean:-weight*(.13*load+(saving?.54:.34)*drive+.18*follow),
    shift:weight*(saving?.15:-.08),twist:-.21*weight*drive,
    tilt:weight*(-.13*drive+.17*follow),drop:.16*weight*(1-follow),headReach:0,
    hands:[vec(-1.46,.74*drive,4.43-.59*sink+.39*follow),
      vec(1.48,-.86*drive,3.65-.59*sink-.23*follow)],
    knee:vec(knee.x,forward,height),kneeWeight:weight,
    legs:[vec(-.42,-.92,.65),vec(.27,forward-.69+.47*follow,Math.max(.28,height-1.07))],
    pitch:[.08,.13+.13*follow],
  }
}
