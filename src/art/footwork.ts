import { vec } from '../shared.ts'
import type { Ball, Contact, Pair, Player, Vec } from '../shared.ts'
import { clamp, mix } from './pixels.ts'

const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
const blend=(a:Vec,b:Vec,t:number)=>vec(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t))

// Shoes extend .46 ft in front of the ankle. Put the laces immediately
// under the recorded ball center and stay within a bent leg's reach.
function instep(b:Vec,pitch:number){
  return vec(clamp(b.x-.077,-.23,.76),clamp(b.y-.46,-.1,1.85),clamp(b.z-.39+pitch,.22,2.12))
}

/** Absolute local targets for the rig, all reconstructed from this frame.
 * On an incoming pass the first half of prepare loads the heel. Only an
 * on-time tap advances through the second half. A swing never awards a hit. */
export function footwork(p:Player,tick:number,ball:Ball,hit:Contact|undefined,
    local:(v:Vec)=>Vec,prepare?:number){
  const held=ball.holder===p.id,setup=held&&ball.setupFoot
  const pose=setup?'kick':p.pose
  const release=pose==='spens',clampPose=pose==='clamp'
  const miss=pose==='whiff',kicking=pose==='kick'
  const receive=!kicking&&!held&&!miss&&!clampPose&&!release&&(prepare??0)>0
  if(!(receive||miss||kicking||clampPose||release))return

  const dropping=kicking&&!held&&hit?.kind==='release'&&hit.action==='bobble'
  const feed=clampPose&&!held&&hit?.kind==='release'&&hit.action==='clamp'
  // A standalone strike in the pose viewer has no preceding release.
  const age=hit&&!miss?Math.max(0,tick-hit.tick):!p.poseTicks&&(release||kicking)?11:Math.max(0,p.poseAge-1)
  const progress=p.poseTicks?clamp(p.poseAge/p.poseTicks):miss?.43:0
  const recover=1-ease((progress-.47)/.53)
  const air=p.grounded?0:clamp(p.p.z/.64)
  const sink=clamp(-p.p.z/.54)
  const out={
    lean:0,tilt:0,twist:0,drop:0,shift:0,seat:0,style:0,
    hands:[vec(),vec()] as Pair<Vec>,handWeight:1,
    legs:[vec(),vec()] as Pair<Vec>,legWeight:[0,0] as Pair<number>,pitch:[0,0] as Pair<number>,
  }

  if(clampPose||release){
    // Ground Spens starts around the ball at the ankles. As the actual
    // scoop raises it, bring the feet under and close the knees around it.
    const b=local(ball.p)
    const lift=held?ease((b.z-.44)/1.08):1
    const catchIn=feed?ease(age/17):1
    const weight=release?recover:catchIn
    const push=release?ease(age/10):0
    const fold=release?ease((age-14)/12):0
    const stretch=push*(1-fold)
    out.seat=weight*(1-push)
    out.style=release?.56:0
    out.lean=weight*(.26+.18*(1-lift)-1.06*push+.63*fold)
    out.drop=weight*(.18+.13*(1-lift)-.12*push)
    out.shift=weight*(.14*push-.12*(1-lift))
    out.handWeight=feed?1:weight
    const spread=1.52+.26*air-.28*stretch
    for(const i of [0,1]){
      const s=2*i-1
      const open=vec(s*spread,.49-1.78*stretch,3.92+.47*air-.74*sink-1.05*stretch+s*.12)
      const palm=feed?vec(b.x+s*.33,b.y-.05,Math.max(3.25,b.z-.06)):open
      out.hands[i]=blend(palm,open,ease(age/11))
      const grip=vec(s*(.45-.12*lift)+clamp(b.x,-.18,.18)*(1-lift),
        mix(clamp(b.y-.46,-.25,.25),-.12-.38*air,lift),.22+air*(.12+.28*lift))
      const reach=blend(vec(s*.42,2.01,2.09),vec(s*.54,.64,1.36),fold)
      out.legs[i]=blend(grip,reach,push)
      out.pitch[i]=mix(.11*air,-.27+.48*fold,push)
      out.legWeight[i]=weight
    }
    return out
  }

  // Compression already pins both feet in the rig. On a running approach,
  // override the stride's raised heel on the supporting side of a kick.
  const plant=(weight:number)=>{
    if(!p.grounded || p.compress || !(p.v.x || p.v.y))return
    const l=local(p.feet[0]),r=local(p.feet[1])
    const mark=l.x<r.x?l:r
    out.legs[0]=vec(mark.x,mark.y,.22)
    out.pitch[0]=0
    out.legWeight[0]=weight
  }

  // An untimed swing is deliberately wide of the ball. The arms carry the
  // player through its overshoot, then the bent knee returns under the hips.
  if(miss){
    const sweep=ease((progress-.04)/.38),fold=ease((progress-.45)/.39)
    const weight=recover*ease(progress/.16)
    out.lean=(.12-.94*sweep+.64*fold)*weight
    out.twist=(.31-.69*sweep)*weight
    out.tilt=-.22*weight
    out.drop=.22*weight
    out.hands=[vec(-1.78,-1.33*sweep,4.51),vec(1.67,1.25*sweep,3.32)]
    out.handWeight=weight
    out.legs[1]=vec(.72,-.7+2.58*sweep-1.31*fold,.75+1.07*sweep-.98*fold)
    out.pitch[1]=.19-.43*sweep+.36*fold
    out.legWeight[1]=weight
    plant(weight)
    return out
  }

  // A falling self-drop winds up from hand height. The incoming low pass
  // uses the receiver's stored timing instead. A free throw is already
  // cradled on top of the instep and skips the backswing entirely.
  const flick=setup||hit?.kind==='release'&&hit.action==='kick'
  const drop=dropping||hit?.action==='dropkick'
  const loading=receive||dropping
  const target=loading||setup?local(ball.p):hit?local(hit.p):vec(.08,1.12,1.14)
  const phase=loading?prepare??clamp((3.78-target.z)/2.33):1
  const load=ease(phase/.48)
  const swing=ease((phase-.53)/.47)
  const wind=load*(1-swing)
  const weight=loading?load*(dropping?1-ease((age-32)/13):1):setup?1:recover
  const extend=loading||setup?0:ease(age/(flick?10:drop?8:9))
  const fold=loading||setup?0:ease((age-14)/14)
  const drive=extend*(1-fold)
  out.style=loading||setup?0:.6
  out.lean=(.34*wind-.18-.18*air-(drop?.47:.59)*drive)*weight
  out.twist=(.29+.14*wind-.58*extend)*weight
  out.tilt=(-.17+.11*drive)*weight
  out.shift=(.16*drive-.11*wind)*weight
  out.drop=(.16*(1-air)+.08*wind)*weight

  const spread=1.53+.29*air
  const h=4.01+.38*air-.66*sink
  const counter=.78+.18*wind-1.77*extend
  out.hands=[vec(-spread,-counter,h+.24+.41*drive),vec(spread,counter,h-.24-.5*drive)]
  out.handWeight=weight
  if(dropping){
    // Leave the palms on the ball at release, then open the arms as it
    // falls. Do not reach for a passing or already kicked ball.
    const open=ease(age/13)
    for(const i of [0,1])out.hands[i]=blend(vec(target.x+(2*i-1)*.33,target.y-.05,
      Math.max(3.19,target.z-.06)),out.hands[i],open)
    out.handWeight=1-ease((age-32)/13)
  }
  // A planted supporting shoe stays under the real mat contact. In the
  // air the opposite heel trails and counters the striking leg.
  out.legs[0]=vec(-.45,-.56-.62*drive+.52*wind,.57+.29*drive)
  out.legWeight=[air*weight,weight]
  out.pitch[0]=.11
  plant(weight)
  const pitch=flick?-.105:drop?-.09:-.03
  const heel=vec(.57,drop?-1.31:-1.05,drop?1.28:1.08)
  const at=instep(target,pitch)
  const follow=vec(drop?.46:.34,drop?2.08:1.96,flick?2.25:drop?1.82:2.08)
  const recoil=vec(.55,.39,.94)
  out.legs[1]=blend(blend(heel,at,swing),blend(follow,recoil,fold),extend)
  out.pitch[1]=mix(mix(.24,pitch,swing),-.31+.52*fold,extend)
  return out
}
