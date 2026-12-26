import type { Player, Windup } from '../shared.ts'
import { COURT, HZ } from '../preset.ts'
import { kneeReach, plantedPop, popRebounded } from './groundPop.ts'
import { kickTiming } from './kicking.ts'
import type { Game } from './model.ts'

const unit=(n:number)=>Math.max(0,Math.min(1,n))

// Wind-ups read only the current command, predicted arrival and ball.
// Store the result alongside the facing so scrubbing never needs future
// frames or a second simulation of the inputs.
export function windup(g:Game,p:Player):Windup|undefined {
  if(!p.active)return
  const {tick,ball}=g,a=g.agents[p.id]
  if(ball.holder!=null){
    if(ball.holder===p.id && a.charge>=0 && !ball.setupFoot && g.ref.clamp!==p.id)
      return {kind:'charge',amount:unit((tick-a.charge+1)/15)}
    return
  }
  if(g.setup.simpleControls && p.grounded && plantedPop(g,p.id) && g.ref.status!=='live'){
    if(!popRebounded(g,p))return
    // Estimate when the descending rebound will meet the raised knee.
    const reach=kneeReach(p),gravity=COURT.gravity
    const height=ball.p.z-p.p.z-reach.offset.z-reach.radius-COURT.ball
    const discriminant=ball.v.z**2+2*gravity*height
    if(discriminant<0)return
    const remaining=(ball.v.z+Math.sqrt(discriminant))/gravity
    const amount=unit(1-remaining*HZ/25)
    if(amount>0)return {kind:'knee',amount}
    return
  }
  const pass=g.pass?.to===p.id?g.pass:null
  if(pass?.low){
    const left=pass.arrive-tick
    const timed=pass.kickAt!=null && kickTiming(g,pass,pass.kickAt).grade==='ON TIME'
    const load=unit((28-left)/24)
    // A receiver can set the leg for an incoming feed, but the full
    // swing depends on an actual tap inside the timing window.
    const swing=timed?unit((tick-pass.kickAt!+1)/4):0
    const amount=Math.min(load,.54+.46*swing)*unit((left+13)/11)
    if(amount>0)return {kind:'kick',amount}
    return
  }
  if(p.pose!=='rise'&&p.pose!=='fall'&&p.pose!=='land'&&p.pose!=='pump'&&
    p.pose!=='idle'&&p.pose!=='run'&&p.pose!=='bump')return
  // A rear redirect often meets the pass after its predicted arrival.
  // Track the actual ball for that move, without first winding up a header.
  if(pass&&a.want!=='rear'){
    const left=pass.arrive-tick
    const amount=unit((31-left)/(pass.tip?16:21))*unit((left+14)/14)
    if(amount<=0)return
    if(pass.tip)return {kind:'tip',amount}
    if(pass.redirect)return a.current.mod?undefined:{kind:'header',amount}
    if(a.want==='hands')return {kind:'catch',amount}
  }
  // Loose balls have no predicted pass time. Anticipate only an active
  // reach into a closing ball, never a bobble that is still leaving.
  const kind=a.want==='hands'?'catch':a.want
  if(kind!=='knee'&&kind!=='header'&&kind!=='tip'&&kind!=='rear'&&kind!=='catch')return
  const z=kind==='knee'?1.44:kind==='rear'?2.52:kind==='catch'?3.78:5.12
  const x=ball.p.x-p.p.x,y=ball.p.y-p.p.y,h=ball.p.z-p.p.z-z
  if(x*(ball.v.x-p.v.x)+y*(ball.v.y-p.v.y)+h*(ball.v.z-p.v.z)>=0)return
  const amount=unit((3.8-Math.hypot(x,y,h))/2.8)
  if(amount>0)return {kind,amount}
}
