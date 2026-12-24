import { COURT, HZ, PHYSICS } from '../preset.ts'
import type { Player } from '../shared.ts'
import type { Look } from './appearance.ts'
import { clamp, tau } from './pixels.ts'
import type { Color } from './pixels.ts'
import type { Expression } from './rig.ts'

export type Paint=(x:number,y:number,color:Color,layer:number)=>void
export type HeadPose={player:Player;expression?:Expression;mirrored:boolean}

// Secondary motion uses the recorded velocity, stride and last landing.
// No previous frame is needed when a replay is stepped or rewound.
export function hairMotion({player:p,expression,mirrored}:HeadPose,tick:number){
  const speed=clamp(Math.hypot(p.v.x,p.v.y)/PHYSICS.yardSpeed)
  const across=clamp((COURT.cos*p.v.x+COURT.sin*p.v.y)/PHYSICS.yardSpeed,-1,1)
  const phase=tau*(tick+p.id*13)/58
  const breeze=Math.sin(tick*.033+p.number*2.1)
  const stride=p.grounded&&!p.compress?speed:0
  let load=0
  if(!p.grounded)load=clamp(-p.v.z/COURT.pump,-1,1)
  else if(p.landTick>0&&p.landTick>p.launchTick){
    const age=tick-p.landTick
    if(age>=0&&age<34){
      const fall=p.impactSpeed??(p.landTick-p.launchTick)*COURT.gravity/(2*HZ)
      load=clamp(fall/COURT.pump)*Math.exp(-age/13)*Math.cos(age*.23)
    }
  }
  const act=expression?.act
  let turn=0
  if(act){
    const t=act.t,envelope=Math.sin(Math.PI*t)
    turn=Math.sin(t*tau*1.5)*envelope
    load+=act.kind==='doublePump'?clamp((t-.5)*4,-1,1)*envelope:Math.sin(t*tau*3)*envelope*.48
  }
  const wave=Math.sin(tick*.139+p.number)*(.15+speed+Math.abs(load)*.6)
  const drag=(mirrored?1:-1)*across
  return {
    trail:6.8*drag+1.6*stride*Math.sin(phase)+1.1*breeze+wave+2.4*turn,
    spread:4*load+1.2*speed+wave,
    lift:clamp(load+.32*speed+.21*stride*Math.sin(2*phase)+.12*wave),
    sweep:1.65*drag+.64*stride*Math.sin(phase)+.38*wave+.85*turn,
    bounce:1.55*load+.87*stride*Math.sin(phase*2-.4)+.15*wave,
  }
}
type Motion=ReturnType<typeof hairMotion>

// Keep the roots in place. Shift the silhouette and its dyed accents
// together. A lifted row stretches the one below it to avoid pinholes.
export function crown(put:Paint,cut:Look['cut'],motion?:Motion):Paint {
  if(!motion||cut==='short'||cut==='bald'||cut==='receding')return put
  const spring=cut==='brush'||cut==='crop'||cut==='coils'||cut==='side'||cut==='bowl'||cut==='slick'||cut==='parted'?.55:1
  const dx=motion.sweep*spring,dy=motion.bounce*spring
  return (x,y,color,layer)=>{
    const w=clamp((3-y)/5)
    const u=x+Math.round(dx*w),v=y-Math.round(dy*w)
    put(u,v,color,layer)
    if(dy>0&&v<y-Math.round(dy*clamp((2-y)/5)))put(u,v+1,color,layer)
  }
}

// A hanging section curves away from the direction of travel. Tip lift
// foreshortens it on descent, then the ends settle as the player plants.
export function hanging(put:Paint,m:Motion|undefined,end:number,dir:number,cloth=false):Paint {
  if(!m)return put
  const root=cloth?8:9
  const gain=cloth?.66:clamp((end-root)/16,.4,1)
  // Front locks fall on either side of the face. In back views the hair
  // is a continuous sheet, so all pixels in a row travel together.
  const spread=dir===0?m.spread:0
  return (x,y,color,layer)=>{
    if(y<=root){put(x,y,color,layer);return}
    const f=clamp((y-root)/(end-root))
    const bend=f*f*(2-f)*gain
    const dx=Math.round(bend*(m.trail+(x<6?-spread:spread)))
    const lift=Math.round(bend*(m.lift*4.8+Math.abs(m.trail)*.12))
    // Preserve the original strand depth even as it swings away from the
    // curved skull, so crossing hands can occlude the ends naturally.
    const depth=dx*(2*x-11+dx)+lift*(lift-2*y+13)
    put(x+dx,y-lift,color,layer+.45*depth)
  }
}
