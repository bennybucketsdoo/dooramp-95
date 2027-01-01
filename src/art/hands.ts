import { vec } from '../shared.ts'
import type { Ball, Contact, Pair, Player, Vec, Windup } from '../shared.ts'
import { arcStrength } from '../game/shooting.ts'
import { clamp, mix } from './pixels.ts'

function ease(t:number) {
  const x=clamp(t)
  return x*x*(3-2*x)
}

const sides=(fn:(s:number)=>Vec):Pair<Vec>=>[fn(-1),fn(1)]
const blend=(a:Vec,b:Vec,t:number)=>vec(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t))

// All targets are in the player's body frame. The shot starts at the
// same hand anchor that the ball left. Lift comes from changing the arm
// path after release, never from moving a held ball above its hitbox.
export function hands(p:Player,tick:number,ball:Ball,hit:Contact|undefined,
    local:(v:Vec)=>Vec,cue?:Windup){
  const held=ball.holder===p.id,pose=p.pose
  const shot=pose==='shoot',pass=pose==='pass',toss=pose==='bobble'
  if(!held&&!shot&&!pass&&!toss)return
  const release=hit?.kind==='release'&&hit.part==='hands'&&hit.tick<=tick?hit:undefined
  const age=release?tick-release.tick:p.poseAge
  const phase=clamp(age/(p.poseTicks||34))
  const restore=ease((phase-.43)/.56)
  const weight=1-restore
  const out={
    lean:0,tilt:0,twist:0,drop:0,shift:0,style:0,curl:0,
    hands:[vec(),vec()] as Pair<Vec>,handWeight:1,elbow:0,
  }
  const sink=clamp(-p.p.z/.54)
  // Overhand rack. The throwing palm tracks the actual ball over the
  // shoulder. The free arm opens for balance and folds on the follow-through.
  if(held && ball.rackArm!=null || shot && release?.rack){
    const arm=held?ball.rackArm!:2
    const load=ease(Math.min(1,arm)),whip=ease(arm-1),follow=held?0:ease(age/13)
    const b=local(held?ball.p:release!.p)
    const power=held?load:weight
    out.twist=(-.58+.97*whip+.17*follow)*power
    out.lean=(-.18+.57*whip+.52*follow)*power
    out.shift=(.03+.23*whip)*power
    out.tilt=(-.15+.45*whip)*power
    out.elbow=.85*power
    out.curl=follow*power
    out.handWeight=held?1:weight
    const wrist=vec(b.x+.12*(1-load),b.y-.1,b.z-.17)
    const guide=vec(b.x-.28,b.y-.03,b.z-.05)
    out.hands=[
      blend(guide,vec(-1.13,1.23-1.41*whip,4.95-1.74*whip),load),
      blend(wrist,vec(-.32,2.28,3.33),follow),
    ]
    return out
  }
  if(held && ball.groundSet!=null && ball.groundSet>.15){
    const lower=ease((ball.groundSet-.15)/.79)
    out.lean=.34*lower
    out.hands=sides(s=>blend(vec(.32*s,.85,3.72),vec(1.47*s,.18,3.42+.3*s),lower))
    return out
  }
  if(held){
    const b=local(ball.p)
    const set=cue?.kind==='charge'?ease(cue.amount):shot?ease(p.poseAge/15):0
    // Give at the elbows on reception. Tuck the shooting elbow beneath
    // the ball as the opposite hand slides up to guide the release.
    const cushion=pose==='catch'?Math.sin(Math.PI*clamp(p.poseAge/13)):0
    out.lean=-.15*set-.22*cushion+.045
    out.tilt=.11*set
    out.twist=-.29*set+.13*cushion
    out.shift=-.13*set-.14*cushion
    out.drop=.16*set+.12*cushion
    out.elbow=set
    out.hands=sides(s=>vec(b.x+s*(.33-.076*set),b.y-.05-.079*s*set,b.z-.06-.16*s*set))
    return out
  }

  const b=release?local(release.p):vec(0,1.03,3.78)
  if(toss && p.grounded && release?.action==='mat'){
    // Bounce the ball off the bed with a single palm. The guide hand
    // leaves first and opens out while the right wrist finishes low.
    const guide=ease(age/7),drive=ease(age/10),push=drive*weight
    out.lean=.47*push
    out.tilt=-.18*push
    out.twist=.23*push
    out.drop=.26*push
    out.shift=.11*push
    out.curl=.86*push
    out.handWeight=weight
    out.hands=[
      blend(vec(b.x-.33,b.y-.05,b.z-.06),vec(-1.51,.33,3.82),guide),
      blend(vec(b.x+.15,b.y-.06,b.z+.16),vec(.35,1.26,2.38),drive),
    ]
    return out
  }
  const origin=blend(b,vec(0,1.06,3.78),ease(age/6))
  const drive=ease(age/(shot?10:8))
  const recoil=ease((phase-.38)/.48)
  const push=drive*(1-recoil)
  out.handWeight=weight
  out.style=(shot?.44:.35)*ease((age-3)/11)
  if(shot){
    // A high finish reaches upward and snaps at the wrist. A flat
    // release drives more horizontally, with the guide hand peeling off.
    const arc=release?.meterVz==null?.54:arcStrength(release.meterVz)
    const side=release?clamp((p.face.y*release.after.x-p.face.x*release.after.y)/14,-1,1):0
    const set=(1-drive)*weight
    out.lean=-.11*set+(.33-.26*arc)*push
    out.twist=-.29*set+.38*push
    out.tilt=.11*set+(.1+.19*arc)*push
    out.drop=.16*set-.06*push
    out.shift=-.13*set+.16*push
    out.elbow=weight
    out.curl=ease((age-4)/7)*(1-ease((phase-.55)/.36))
    out.hands=sides(s=>{
      const grip=vec(origin.x+s*.254,origin.y-.05-.079*s,origin.z-.06-.16*s)
      const reach=s>0?vec(.31+.4*side,2.19-.65*arc,4.81+1.04*arc-.2*out.curl):
        vec(-1.18,.76-.32*arc,4.16+.63*arc)
      const lower=s>0?vec(.51,1.49,4.33):vec(-.94,.24,3.22)
      return blend(grip,blend(reach,lower,recoil),drive)
    })
  }else{
    // A low feed follows the actual launch angle. Mat drops drive
    // downwards, while a bobble or explosion opens the hands upwards.
    const down=toss&&(release?.action==='mat'||release?.action==='drop'||release?.action==='clamp')
    const velocity=release?.after
    const slope=velocity?velocity.z/Math.max(1,Math.hypot(velocity.x,velocity.y)):0
    const rise=pass?clamp(slope*1.48,-.89,.91):down?-1.27:release?.action==='explosion'?1.03:1.34
    out.lean=(down?.49:pass?.24:-.15)*push
    out.shift=(down?.11:pass?.16:-.07)*push
    out.drop=(down?.25:.05)*push
    out.twist=(pass?.15:.06)*push
    out.curl=(down?.76:pass?.34:0)*push
    out.hands=sides(s=>{
      const start=vec(origin.x+s*.33,origin.y-.05,origin.z-.06)
      const reach=vec(s*(pass?.48:.72),pass?2.04:1.17,4.02+rise+s*.09-.48*sink)
      return blend(start,blend(reach,vec(s*.93,.61,3.48),recoil),drive)
    })
  }
  return out
}
