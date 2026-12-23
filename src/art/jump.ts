import { COURT, HZ, PHYSICS } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Pair, Player } from '../shared.ts'
import { clamp, mix } from './pixels.ts'

const sides=<T>(fn:(s:number)=>T):Pair<T>=>[fn(-1),fn(1)]

function ease(t:number){
  const v=clamp(t)
  return v*v*(3-2*v)
}

// Derive the motion entirely from the recorded player state. A replay
// can enter this sequence anywhere, even halfway through a stolen bounce.
export function jumpPose(p:Player,tick:number){
  let weight=1,load=0,drive=0,gather=0,reach=0
  let swing=-.18,spread=.81
  const landingAge=tick-p.landTick
  if(p.grounded&&p.compress){
    const phase=1-clamp(p.compress/COURT.compressionTicks)
    const impact=clamp((p.impactSpeed??0)/COURT.pump)
    const sink=clamp(-p.p.z*Math.PI*HZ/(COURT.compressionTicks*COURT.pump))
    // Hips go back as the cloth gives. Start the arm swing just before
    // the low point, then keep it moving after both soles leave the bed.
    const bend=Math.sin(phase*Math.PI)
    const pull=ease(phase/.37)
    const push=ease((phase-.37)/.67)
    load=.24*impact*(1-pull)+.58*bend+.46*sink
    swing-=.75*pull
    swing=mix(swing,1.18,push)
    spread-=.17*pull+.16*push
    drive=ease((phase-.6)/.4)
    // Coil a little deeper as the jump charges. Blend the extra knee bend
    // and backswing out during push-off, keeping both feet on the mat.
    if(p.jumpCharge){
      const effort=ease(p.jumpCharge/PHYSICS.jumpChargeTicks)*(1-ease((phase-.5)*2))
      load+=.48*effort
      swing-=.52*effort
    }
    // At the first step onto the mat there was no preceding fall.
    if(!impact)weight=ease(phase/.38)
  }else if(!p.grounded){
    // Energy gives the original takeoff speed and the relative position
    // within a flight, including short hops off the springs.
    const speed=Math.sqrt(p.v.z*p.v.z+2*COURT.gravity*Math.max(0,p.p.z))
    const phase=clamp(.5-.5*p.v.z/Math.max(.01,speed))
    const force=clamp(speed/COURT.pump)
    const lift=ease(phase/.19)
    const open=ease((phase-.18)/.44)
    const brace=ease((phase-.63)/.37)
    drive=1-open
    reach=ease(phase/.31)*(1-ease((phase-.56)/.44))
    gather=ease((phase-.08)/.39)*(1-ease((phase-.52)/.42))*force
    load=.24*force*brace
    swing=mix(1.18,1.46+.49*force,lift)
    swing=mix(mix(swing,.48,open),-.18,brace)
    spread=.48+.73*open-.40*brace

    // A yard launch has no compression step. Crossfade from the running
    // stride for the first instant, instead of snapping to a mat push-off.
    const [l,r]=p.launch
    if(Math.hypot(l.x+r.x,l.y+r.y)>2*COURT.springs)weight=ease(phase/.16)
  }else if(p.launchTick>=0&&p.landTick>p.launchTick&&landingAge>=0&&landingAge<.25*HZ){
    // Yard impacts zero vertical velocity immediately. Recover its magnitude
    // from the flight duration, then absorb it without moving the soles.
    const force=clamp((p.landTick-p.launchTick)*COURT.gravity/(2*HZ*COURT.pump))
    const phase=landingAge/(.25*HZ)
    const settle=ease(phase/.31)*(1-ease((phase-.31)/.69))
    load=force*(.24*(1-phase)+.68*settle)
    swing+=1.04*settle
    spread-=.27*settle
    weight=1-ease((phase-.28)/.72)
  }else if(p.launchTick<0&&(p.pose==='land'||p.pose==='pump')){
    // A standalone pose can be displayed without a recorded flight.
    load=p.pose==='pump'?.84:.56
    swing=p.pose==='pump'?-.83:.52
  }else return

  // Bias the tuck toward travel and lead with opposite hand and knee.
  const lateral=clamp((p.face.y*p.v.x-p.face.x*p.v.y)/PHYSICS.matSpeed,-1,1)
  const forward=clamp((p.face.x*p.v.x+p.face.y*p.v.y)/PHYSICS.matSpeed,-1,1)
  const lead=p.id%2?-1:1
  const hip=vec(.09*lateral*reach,-.05-.42*load,2.62-.74*load+.036*drive-.13*gather)
  const lean=.16+.52*load-.09*drive+.15*forward*reach+.13*gather
  const tilt=-.14*lateral*reach+.043*lead*gather
  const twist=-.13*lead*gather
  const split=gather*(.29+.36*forward)
  const legs=sides(s=>vec(.42*s-.37*lateral*gather,
    .07*s-.41*gather+lead*s*split,.22+gather*(.74+.15*lead*s)))
  const pitch=sides(s=>gather*(.15-.13*lead*s))
  const radius=1.65-.45*clamp((spread-.65)/.56)
  const arms=sides(s=>{
    const arc=swing-.34*lead*s*gather
    return vec(s*spread,radius*Math.sin(arc),-radius*Math.cos(arc))
  })
  return {weight,hip,lean,tilt,twist,legs,pitch,arms}
}
