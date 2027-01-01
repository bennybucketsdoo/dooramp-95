import { COURT, HZ } from '../preset.ts'
import { timeToLand } from '../physics/index.ts'
import type { Input, MatchInputs, Player } from '../shared.ts'
import { attempt, pose, seatOf } from './model.ts'
import type { Game } from './model.ts'
import { finishWindow } from './shooting.ts'
import { canGroundKick, setGroundKick, takeGroundKick } from './groundKick.ts'
import { preparePop, popHint, walkingOn } from './groundPop.ts'
import { groundTiming } from './meter.ts'
import { closeReach, defenseAction, stealAllowed } from './defense.ts'
import { specialty } from './specialties.ts'

const aerial=(g:Game,p:Player)=>!p.grounded && timeToLand(p)>.09 &&
  p.p.z>.48 && g.agents[p.id].rack==='alley' && g.tick-g.agents[p.id].got<=40
const closeToDome=(p:Player)=>p.p.y>=2 && Math.hypot(p.p.x,COURT.goalY-p.p.y)<=9

// Resolve a human defensive press after both teams have chosen their actions.
// This distinguishes winding up from releasing, regardless of seat order.
export function defend(g:Game,p:Player,controlled:boolean){
  const t=g.tick,a=g.agents[p.id],input=a.current,old=a.previous
  if(controlled){
    input.shoot=defenseAction(g,p)==='BLOCK'
    input.toss=!input.shoot
  }
  const anchor=specialty(p)==='anchor'
  if(input.shoot && !old.shoot){
    a.blockUntil=t+16+2*p.defense+(anchor?6:0)
    pose(p,'block',32)
  }
  const id=g.ball.holder
  // The inbound pass can be intercepted. Once on court, tapping before
  // the pop shouldn't spend the cooldown for a legal swipe.
  if(!input.toss || controlled && id!=null && !g.ref.inbound && !stealAllowed(g))return
  const close=controlled && id!=null && closeReach(p,g.players[id])
  const cooldown=(58-2*p.defense-(anchor?7:0))*(close?.5:1)
  if(!old.toss && t-a.stealAt>cooldown){
    a.stealAt=t
    pose(p,'steal',28)
  }else input.toss=false
}

// Only movement and the four gameplay commands cross the input boundary. The host chooses the
// defender's action, including simultaneous presses by opposite teams.
export function actions(g:Game,p:Player,source:Input,previous:MatchInputs){
  const t=g.tick,r=g.ref,id=p.id,a=g.agents[id],old=a.previous,seat=seatOf(g,p)
  const controlled=seat>=0,foe=p.team!==r.possession
  const input=a.current={...source,pump:false}
  if(a.reachingFor!=null && (g.ball.holder!==a.reachingFor || !controlled || !foe ||
      t-a.stealAt>26 || g.agents[a.reachingFor].fire>=0))delete a.reachingFor
  // A single press is either a drop or a pop. Holding the same button
  // through the rebound or a change of control cannot trigger the other.
  if(controlled && previous[seat]?.redirect)input.redirect=false
  if(preparePop(g,p)){
    input.pass=input.shoot=input.mod=input.toss=false
    return
  }
  if(!input.shoot)delete a.lostKick
  if(input.shoot && !input.mod && canGroundKick(g,p))takeGroundKick(g,p)
  const held=g.ball.holder===id
  const press=input.pass && !(controlled?previous[seat]?.pass:old.pass)
  if(!held){
    delete a.popping
    if(foe){
      input.pass=input.redirect=false
      if(controlled){
        input.mod=input.shoot=input.toss=false
        return press
      }
      defend(g,p,false)
    }else{
      input.toss=false
      if(r.status==='live')input.redirect=false
    }
    return
  }
  input.toss=false
  const set=attempt(g)
  if(a.popping && !set && r.status!=='live'){
    input.pass=input.shoot=input.mod=false
    return
  }
  // A button owns its shot until release. E never upgrades a shot to two.
  const two=!set && (a.finish==='spens' || a.finish==='header' || a.charge<0 && input.mod)
  const holding=two?input.mod:input.shoot
  // A pass must be legal on this press. Don't carry a press during
  // compression over to the jump or a fresh possession.
  input.pass=!set && press && r.clamp!==id && !g.ball.groundSpot && (r.phase==='inbound' || !p.grounded)
  // Left/right circle on the grass. Only a deliberate inward step or
  // a ball action commits the inbounder to entering the trampoline.
  if(!set && r.phase==='inbound' && (holding || input.redirect || input.y>Math.abs(input.x)))
    g.attempting=true
  if(set && input.shoot)g.attempting=true
  if(r.mustBobble===id)return
  if(!set && r.status!=='live' && input.redirect && !holding && a.charge<0 && r.clamp!==id){
    a.popping=true
    if(walkingOn(g,p) && r.groundDeadline!=null)r.groundDeadline=p.landTick+Math.round(HZ*.5)
  }
  if(holding && a.fire<0){
    if(a.charge<0)a.charge=t
    delete a.popping
    if(!a.finish)a.finish=set?'shot':r.status==='live'?(two?'header':'shot'):(two?'spens':'kick')
    if(a.finish==='kick')setGroundKick(g,p)
    a.setupReady=a.finish!=='spens'||r.clamp===id
    if(a.finish==='shot' && !set && !p.grounded && closeToDome(p)){
      const amount=Math.min(1,(t-a.charge+1)/21,Math.max(0,(11-p.v.z)/6))
      g.ball.rackArm=amount
    }else delete g.ball.rackArm
  }
  if(!holding && a.finish==='spens' && a.setupReady===false){
    a.charge=-1
    delete a.finish
    delete a.setupReady
  }
  if(!holding && a.charge>=0 && a.fire<0 && a.finish && a.setupReady!==false){
    a.fire=t
    a.meterVz=a.finish==='kick'?groundTiming(t-a.charge-1):p.grounded?COURT.launch:p.v.z
    a.meterWindow=finishWindow(a.finish,p.p)
    const alley=aerial(g,p)
    if(a.finish==='shot' && !set && closeToDome(p) && !p.grounded){
      a.finish='rack'
      a.rack=alley?'alley':'solo'
      a.gathered=g.ball.rackArm??0
    }
  }
  if(a.finish==='header' && a.charge>=0){
    // A quick tap still has to bring the ball up. Keep the meter reading
    // from the release edge while the hands complete that short motion.
    const lift=Math.min(1,(t-a.charge+1)/17)
    const nod=a.fire<0?0:Math.min(1,(t-a.fire+1)/5)
    // Shorten the gather on a late tap to make contact before landing.
    const late=a.fire<0 || p.grounded?0:Math.min(1,Math.max(0,(.11-timeToLand(p))/.06))
    g.ball.headerLift=Math.max(lift*lift*(3-2*lift)*(1+nod),2*late)
  }
  if(a.finish==='rack' && a.fire>=0){
    const age=t-a.fire,load=a.gathered??0
    g.ball.rackArm=age<5?load+(1-load)*age/5:1+Math.min(1,(age-5)/7)
  }
  if(a.finish==='kick' && a.fire>=0)setGroundKick(g,p)
}

export function actionHint(g:Game,p:Player):[string,string]{
  const a=g.agents[p.id],r=g.ref
  if(a.finish==='rack')return ['RACK',a.rack==='alley'?'ALLEY OOP':'OVERHAND']
  if(a.fire>=0)return ['SHOT',a.finish==='kick'?'KICK FROM THE MAT':'RELEASED']
  if(a.charge>=0)return [a.finish==='spens'||a.finish==='header'?'TWO':'L',a.setupReady===false?'HOLD FOR THE LEG CATCH':
    (a.finish==='spens'?'SPENS 2':a.finish==='kick'?'KICK 3':a.finish==='header'?'HEADER 2':'SHOT 1')+'   RELEASE IN GREEN']
  if(attempt(g))return ['L','HOLD TO LEAP   RELEASE IN GREEN']
  if(r.phase==='inbound' && g.ball.holder===p.id && !g.attempting)
    return ['MOVE','A/D CIRCLE   W STEP IN   E POP   K PASS']
  if(p.team!==r.possession){
    const action=defenseAction(g,p)
    return ['K',action==='STEAL' && !r.inbound && r.status!=='live' && g.ball.holder!=null?'STEAL WHEN LIVE':action]
  }
  const pop=popHint(g,p)
  if(pop)return pop
  if(canGroundKick(g,p))return ['L','HOLD FOR A GROUND KICK   3']
  if(g.ball.holder!==p.id)return g.pass && r.status==='live'?['L','HOLD FOR ALLEY OOP']:['MOVE','GET OPEN   AUTO CATCH']
  if(r.mustBobble===p.id)return ['K','PASS OR WAIT FOR THE BOBBLE']
  if(r.status!=='live')return ['E','POP UP   L KICK 3   TWO SPENS 2']
  return ['L','SHOOT 1   TWO HEADER 2   K PASS   E DROP']
}
