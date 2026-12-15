import type { Pair, Player, Pose, Vec } from '../shared.ts'
import { vec } from '../shared.ts'
import { clamp } from './pixels.ts'

function ease(t:number) {
  const x=clamp(t)
  return x*x*(3-2*x)
}

/** Hand targets are relative to each shoulder. Shoes are relative to the
 * original sole anchor. The regular rig owns contact and planted feet. */
export function signature(p:Player,pose:Pose,tick:number,age:number,held:boolean){
  const cheer=pose==='celebrate',charge=pose==='shoot'&&held
  const strike=pose==='header'||pose==='kick'||pose==='spens'
  if(!cheer&&!strike&&pose!=='shoot'&&pose!=='pass')return
  const t=clamp(age/(p.poseTicks||34))
  const follow=ease(t/.3)*ease((1-t)/.44)
  // The scoreboard may hold the final pose for several seconds. Use the
  // recorded game tick so a victory gesture can continue during that hold.
  const beat=Math.sin(tick*.082+p.id*2.04)
  const weight=cheer?1:charge?.25*ease(p.poseAge/11):follow
  if(!weight)return
  const phase=cheer?beat:Math.sin(Math.PI*(t-.36)*1.9)
  let lean=0,tilt=0,twist=0,drop=0,shift=0
  let arms:Pair<Vec>,legs:Pair<Vec>
  switch(p.signature){
    case 'windmill': {
      // The shooting arm sweeps up and over while the other opens wide.
      const a=cheer?1.63+beat*.80:(t-.08)*4.08
      const u=Math.cos(a),v=Math.sin(a)
      arms=[vec(-1.33,-.59,-.8+.48*u),vec(.52,1.7*u,1.7*v)]
      legs=[vec(-.42,-1.27,.81),vec(.47,.42,.97+.28*v)]
      tilt=.16*v;twist=.25*u;lean=-.22*v;shift=.18*u
      break
    }
    case 'scissor': {
      // Opposed arms and a long split stride crossing through on recovery.
      const split=cheer?beat:Math.cos((t-.27)*Math.PI*1.41)
      arms=[vec(-.75,1.22*split,.32+.78*split),vec(.74,-1.22*split,.32-.78*split)]
      legs=[vec(-.59,-1.60*split,1.23-.32*split),vec(.59,1.60*split,1.23+.32*split)]
      twist=-.2*split;tilt=-.18*split;lean=-.31;drop=.13
      break
    }
    case 'arch': {
      // Open chest, both heels tucked and a high two-handed finish.
      const lift=cheer?.5+.5*beat:1-.53*phase
      const height=1.19+.5*lift
      arms=[vec(-.79,-.2,height),vec(.79,-.2,height)]
      legs=[vec(-.39,-1.22,1.52),vec(.39,-.81,1.26)]
      lean=pose==='header'?.53:-.64;tilt=.06*phase;shift=.18
      break
    }
    case 'snap': {
      // Punch out with a tucked guide arm, then snap the wrist down.
      const curl=cheer?beat:ease((t-.2)/.28)*2-1
      arms=[vec(-.32,.45,-.64),cheer?vec(.29,.73,1.05+.62*curl):vec(.19,1.57,.16-.87*curl)]
      legs=[vec(-.33,-.66,.9),vec(.35,.79,1.28-.27*curl)]
      lean=.39+.16*curl;twist=.29;tilt=-.12;drop=.23+.08*curl;shift=-.14
      break
    }
    case 'glide': {
      // A broad, banked glide, with one shoe trailing the other.
      arms=[vec(-1.56,-.94,-.48*phase),vec(1.56,.67,.48*phase)]
      legs=[vec(-.81,-1.39,.81),vec(.63,-.49,.49)]
      lean=.25;tilt=.25*phase;twist=-.13;shift=-.05
      break
    }
  }
  // Keep a pass chest-high and both arms behind the forehead on a header.
  // Preserve the common two-shoe release and the striking shoe on a kick.
  if(pose==='pass'){
    arms[1].y=1.41+.17*arms[1].y
    arms[1].x*=.52
    arms[1].z*=.41
  }else if(pose==='header'){
    for(const hand of arms){
      hand.y=hand.y*.43-.76
      hand.z=hand.z*.72-.36
    }
  }else if(pose==='kick')legs[0].z=Math.min(legs[0].z,.86)
  const style=cheer?1:pose==='pass'?.78:pose==='spens'?.54:strike?.79:.91
  return {
    arms,legs,armWeight:weight*style,legWeight:weight*(pose==='pass'?.6:pose==='header'?.8:1),
    lean:lean*weight,tilt:tilt*weight,twist:twist*weight,drop:drop*weight,shift:shift*weight,
    wrist:p.signature==='snap'&&!cheer?weight*ease((t-.2)/.28):0,
  }
}
