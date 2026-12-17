import { COURT, HZ, PHYSICS } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Pair, Player, Vec } from '../shared.ts'
import { clamp, tau } from './pixels.ts'
import { depth, DOWN, projectWorld, SIDE } from './projection.ts'

const smooth=(v:number)=>clamp(v)**2*(3-2*clamp(v))

// Ground motion in the rig's local feet. The cycle has a fixed clock so
// accelerating changes the reach, never the phase of a foot already down.
export function stridePose(p:Player,tick:number,
    sin=p.face.x*COURT.cos+p.face.y*COURT.sin,cos=depth(p.face.x,p.face.y)){
  const speed=Math.hypot(p.v.x,p.v.y)
  const pace=clamp(speed/PHYSICS.yardSpeed)
  const sprint=smooth((speed-2.3)/5)
  const forward=clamp((p.v.x*p.face.x+p.v.y*p.face.y)/PHYSICS.yardSpeed,-1,1)
  const side=clamp((p.v.x*p.face.y-p.v.y*p.face.x)/PHYSICS.yardSpeed,-1,1)
  const shuffle=Math.abs(side)
  const breath=Math.sin(tick*.047+p.id*2)
  const cycle=58,phase=((tick+p.id*13)%cycle)/cycle
  // Walk through double support, then shorten the planted interval for a
  // run. A shuffle uses a wider stance and short, low lead-and-follow steps.
  const stance=.56-.21*sprint-.11*shuffle
  const shift=Math.cos(tau*(phase-stance*.5))
  const weight=shift*shift
  const edge=smooth(Math.abs(Math.hypot(p.p.x,p.p.y)-COURT.springs)/1.07)
  const origin=projectWorld(p.p)
  const pitch:Pair<number>=[0,0]
  const legs:Pair<Vec>=[vec(),vec()]
  const arms:Pair<Vec>=[vec(),vec()]
  const width=.42+shuffle*.34*edge
  let twist=0
  for(let i=0;i<2;i++){
    const s=i*2-1,t=(phase+i*.5)%1
    const swing=clamp((t-stance)/(1-stance))
    // Linear support cancels the moving root exactly. A cubic return
    // matches both endpoint velocities, letting the heel sweep back up.
    const reach=stance*.5-t+smooth(swing)
    const seconds=reach*cycle/HZ*edge
    const anchor=projectWorld(vec(p.p.x+p.v.x*seconds,p.p.y+p.v.y*seconds,p.p.z))
    const dx=(anchor.x-origin.x)/SIDE,dy=(anchor.y-origin.y)/DOWN
    const x=clamp(-cos*dx+sin*dy,-width+.24,width-.24)
    const y=clamp(sin*dx+cos*dy,-1.19,1.19)
    const arc=Math.sin(Math.PI*swing)**2
    const heel=smooth((t/stance-.71)/.29)*(1-smooth(swing/.37))*.16*pace
    const lift=arc*(.47+.37*sprint-.38*shuffle)*pace
    legs[i]=vec(s*width+x,s*.07+y,.22+heel+lift)
    pitch[i]=heel+lift*(.24+.39*Math.cos(Math.PI*swing))
    // Arm drive opposes the same-side leg. The leading wrist rises, the
    // trailing one passes the hip. Spread both hands on lateral cuts.
    const drive=clamp(-reach*4.9*forward,-1,1)
    twist+=s*.077*drive
    arms[i]=vec(s*(.25+.41*shuffle)-.12*side,.48+drive*.88+s*(.04*breath+.13*side*shift),
      -1.34+.48*pace+.63*drive+s*.04*breath-.12*side*shift)
  }
  const hip=vec(.09*side-.09*pace*shift,-.06-.09*pace-.12*shuffle,
    2.62+.034*breath-pace*(.05+.26*weight)-.21*shuffle)
  // Leave a little knee bend even at the outside of a diagonal step.
  for(let i=0;i<2;i++){
    const s=i*2-1,a=legs[i]
    const x=a.x-hip.x-.241*s,y=a.y-hip.y+twist*s*.7
    hip.z=Math.min(hip.z,a.z+Math.sqrt(2.46**2-x*x-y*y))
  }
  const lean=.19+.33*forward+.19*shuffle
  const tilt=.01*breath+.065*pace*shift+.16*side
  return {hip,lean,tilt,twist,legs,pitch,arms}
}
