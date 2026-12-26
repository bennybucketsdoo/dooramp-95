import { bodyPoint, reachRadii, timeToLand } from '../physics/index.ts'
import { COURT } from '../preset.ts'
import type { Player } from '../shared.ts'
import { handleFact } from './contacts.ts'
import { human, type Game } from './model.ts'

// While the carrier has possession the ball follows their hands and the
// loose-ball sweeps are skipped. Test the actual hand positions after motion,
// before a buffered pass or bobble could leave the carrier's hand.
export function stealHeldBall(g:Game,carrier:Player):boolean {
  const {ref:r,ball,tick}=g,owner=g.agents[carrier.id]
  if(r.phase!=='play' || r.status!=='live' || r.inbound || r.openingRebound || r.attempt ||
      r.penalty || r.shot || r.out || r.entitled!=null || r.clamp!=null || ball.setupFoot ||
      (r.config.mode==='league' && !r.clock) || owner.charge>=0 || owner.fire>=0)return false

  let winner:Player|undefined,closest=reachRadii.hands+COURT.ball
  for(const p of g.players){
    // A CPU stand-in also needs a fresh, cooldown-approved reach. Historical
    // games predate CPU strips and must keep their recorded possession.
    const swipe=g.agents[p.id]
    if(!p.active || p.team===carrier.team || swipe.stealAt!==tick ||
        !human(g,p) && (!g.setup.simpleControls || !swipe.current.toss) ||
        g.freeze.includes(p.id) || p.grounded || (p.v.z<=0 && timeToLand(p)<=.082))continue
    const b=ball.p,c=carrier.p
    // Neither a backwards swipe nor a reach through the carrier's back counts.
    if((b.x-p.p.x)*p.face.x+(b.y-p.p.y)*p.face.y<=0 ||
        (b.x-c.x)*(p.p.x-c.x)+(b.y-c.y)*(p.p.y-c.y)<=0)continue
    const hand=bodyPoint(p,'hands')
    const gap=Math.hypot(hand.x-b.x,hand.y-b.y,hand.z-b.z)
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
  return true
}
