import type { Hustle, Player, Windup } from '../shared.ts'
import type { Game } from './model.ts'
import { toward } from './model.ts'

const unit=(n:number)=>Math.max(0,Math.min(1,n))

// Capture defensive intent at the input rate, including ticks that won't
// be kept on the tape. Nothing here can add a reach or change the ball.
export function effort(g:Game,p:Player,wind?:Windup,last?:Hustle):Hustle|undefined {
  const {ball,tick,ref}=g,a=g.agents[p.id]
  if(!p.active||ball.holder===p.id||g.freeze.includes(p.id)||ref.attempt||
    ref.phase==='final'||ref.phase==='period'||ref.phase==='stoppage')return
  if(wind&&wind.kind!=='catch')return
  const holder=ball.holder==null?undefined:g.players[ball.holder]
  const foe=(holder?.team??ref.possession)!==p.team
  const dx=ball.p.x-p.p.x,dy=ball.p.y-p.p.y,z=ball.p.z-p.p.z
  const range=Math.hypot(dx,dy)
  const distance=(height:number)=>Math.hypot(range,z-height)
  const closing=dx*(ball.v.x-p.v.x)+dy*(ball.v.y-p.v.y)<0
  const free=p.pose==='idle'||p.pose==='run'||p.pose==='rise'||p.pose==='fall'||
    p.pose==='land'||p.pose==='pump'||p.pose==='bump'
  const age=tick-a.stealAt
  if(free&&a.want==='huntsman'&&!holder&&ref.out){
    const amount=Math.min((last?.huntsman?last.amount:0)+.12,unit((3.45-z)/2.42))
    return {kind:'save',amount,age:0,huntsman:toward(p.p,ball.p)}
  }
  if(last?.huntsman&&free&&!a.want&&last.age<17&&last.amount>0)return {...last,age:last.age+1}
  const previous=last?.huntsman?undefined:last
  if(holder&&free&&(previous?.kind==='save'||previous?.kind==='retrieve')&&previous.age<30)
    return {...previous,age:previous.age+1}
  if(foe&&age>=0&&age<49&&(p.pose==='steal'||p.pose==='miss'))
    return {kind:'steal',age,amount:unit((5-distance(3.8))/3.6)}
  if(foe&&(p.pose==='block'||a.current.shoot||a.blockUntil>=tick||!holder&&a.want==='block'))
    return {kind:'block',age:previous?.kind==='block'?previous.age+1:Math.max(0,p.poseAge-1),
      amount:unit((5-distance(4.7))/3.7)}
  if(!free)return

  // A nearby defender can flinch at the start of a shot charge. A pass
  // out of the gather leaves them recovering, a real shot takes priority.
  if(holder&&foe&&ref.status==='live'){
    const shot=g.agents[holder.id],elapsed=tick-shot.charge
    if(shot.charge>=0&&elapsed>=0&&elapsed<25&&shot.fire<0&&range<4.8)
      return {kind:'fake',age:elapsed,amount:unit((5.4-range)/3.2)}
  }
  if(previous?.kind==='fake'&&previous.age<24&&g.pass&&g.pass.from!==p.id&&foe)
    return {...previous,age:previous.age+1}
  if(holder)return

  const reaching=a.want==='hands'||a.want==='steal'||a.tossUntil>=tick||a.current.toss
  const low=z<2.75&&Math.hypot(p.v.x,p.v.y)>3.2&&p.p.z<1.1
  const saving=a.want==='save'
  const chasing=low&&reaching&&!g.pass&&!ref.inbound&&g.releaseAt<tick-3
  const recovering=previous?.kind==='save'||previous?.kind==='retrieve'
  if(saving||chasing||recovering){
    const kind=saving?'save':'retrieve'
    const level=z>3.5&&saving?5.15:1.8
    const power=unit((4-distance(level))/2.55)
    const approach=(saving||chasing)&&power>0&&(closing||ball.v.z<p.v.z&&z>level)
    if(recovering&&previous.age<30&&previous.amount>.15&&
      (!approach||!saving&&(previous.age>0||power<previous.amount-.035))){
      if(!g.contacts.some(c=>c.player===p.id&&c.action==='save'))
        return {...previous,age:previous.age+1}
    }
    if(approach){
      const start=previous?.kind===kind?previous.amount:0
      return {kind,amount:Math.min(power,start+.14),age:0}
    }
  }
  if(foe&&a.want==='steal'&&range<3.6)
    return {kind:'steal',age:previous?.kind==='steal'?previous.age+1:0,
      amount:unit((4-distance(3.7))/2.75)}
  // A CPU player may press catch or block on the contact tick itself.
  // Open the arms as the loose ball approaches, using only the current
  // trajectory. A ball that passes by never triggers a strike or a tuck.
  if(!wind&&!a.want&&!a.drop&&a.mind&&!g.pass&&!ref.out&&ref.status==='live'&&
      !g.controlled.includes(p.id)&&ref.shot?.player!==p.id&&
      (a.mind.role==='rebound'||a.mind.role==='chase'||foe&&ref.shot)){
    const guard=foe&&ref.shot&&z>4.86
    const kind=guard?'block':'catch'
    const past=previous?.kind===kind?previous.amount:0
    const ready=closing&&z>.5&&z<7.4?unit((3.55-range)/1.95):0
    const amount=Math.min(.88,Math.max(past-.12,Math.min(past+.12,ready)))
    if(amount>0)return {kind,amount,age:0}
  }
  if(!wind&&a.want==='hands'&&range<3.4&&(closing||z<3.1)){
    const active=previous?.kind==='catch'
    const power=unit((3.5-range)/2.45)
    return {kind:'catch',amount:Math.min(power,(active?previous.amount:0)+.14),age:active?previous.age+1:0}
  }
}
