import { bodyPoint, reachRadii, timeToLand } from '../physics/index.ts'
import { COURT } from '../preset.ts'
import type { Player } from '../shared.ts'
import { closeReach, stealAllowed } from './defense.ts'
import { handleFact } from './contacts.ts'
import { human, type Game } from './model.ts'

// Held balls skip loose-ball collisions. Resolve the swipe after motion,
// before a pass or bobble can leave the carrier's hand.
export function stealHeldBall(g:Game,carrier:Player):boolean {
  const {ref:r,ball,tick}=g,owner=g.agents[carrier.id]
  if(!stealAllowed(g) || owner.fire>=0)return false

  let winner:Player|undefined,closest=Infinity
  for(const p of g.players){
    if(!p.active || p.team===carrier.team || g.freeze.includes(p.id))continue
    const swipe=g.agents[p.id],fresh=swipe.stealAt===tick,controlled=human(g,p)
    if(!fresh && swipe.reachingFor!==carrier.id)continue
    const b=ball.p,c=carrier.p,hand=bodyPoint(p,'hands')
    const gap=Math.hypot(hand.x-b.x,hand.y-b.y,hand.z-b.z)
    const landing=p.grounded || (p.v.z<=0 && timeToLand(p)<=.082)
    const close=controlled && g.setup.simpleControls && closeReach(p,carrier)
    delete swipe.reachingFor
    if(close){
      // A swipe started within reach can finish through compression, but
      // only while still beside the same carrier. Never queue a catch.
      if(landing){
        swipe.reachingFor=carrier.id
        continue
      }
    }else{
      // Keep the original fingertip test for longer reaches, CPUs and
      // legacy controls. The CPU's block decision never turns into a steal.
      if(!fresh || landing || owner.charge>=0 || gap>=reachRadii.hands+COURT.ball ||
          !controlled && (!g.setup.simpleControls || !swipe.current.toss))continue
      if((b.x-p.p.x)*p.face.x+(b.y-p.p.y)*p.face.y<=0 ||
          (b.x-c.x)*(p.p.x-c.x)+(b.y-c.y)*(p.p.y-c.y)<=0)continue
    }
    if(gap<closest){closest=gap;winner=p}
  }
  if(!winner)return false

  const p=winner
  handleFact(g,{kind:'catch',action:'steal',part:'hands',player:p.id,tick,sub:1,
    intentional:true,p:{...ball.p},before:{...ball.v},after:{...p.v},feet:p.feet,launch:p.launch})
  if(r.holder!==p.id)return false
  r.groundDeadline=null
  Object.assign(ball,{holder:p.id,p:bodyPoint(p,'hands'),v:{...p.v},crossing:false,
    ignore:p.id,ignoreUntil:tick+6,locks:[],omega:undefined})
  delete ball.scoop
  owner.passUntil=owner.tossUntil=owner.redirectUntil=-1
  if(g.setup.simpleControls){
    g.agents[p.id].blockUntil=-1
    owner.charge=owner.fire=-1
    delete owner.finish
    delete owner.setupReady
    delete owner.rack
    delete owner.gathered
    delete owner.meterVz
    delete owner.meterWindow
    delete owner.lastMeter
    delete owner.mind
    delete ball.rackArm
    delete ball.headerLift
  }
  return true
}
