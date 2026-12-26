import { COURT, HZ } from '../preset.ts'
import { timeToLand } from '../physics/index.ts'
import type { Input, MatchInputs, Player } from '../shared.ts'
import { attempt, pose, seatOf } from './model.ts'
import type { Game } from './model.ts'
import { finishWindow } from './shooting.ts'
import { canGroundKick, setGroundKick, takeGroundKick } from './groundKick.ts'
import { preparePop, popHint, walkingOn } from './groundPop.ts'
import { groundTiming } from './meter.ts'
import { specialty } from './specialties.ts'

const aerial=(g:Game,p:Player)=>!p.grounded && timeToLand(p)>.09 &&
  p.p.z>.48 && g.agents[p.id].rack==='alley' && g.tick-g.agents[p.id].got<=40
const closeToDome=(p:Player)=>p.p.y>=2 && Math.hypot(p.p.x,COURT.goalY-p.p.y)<=9

// Only movement and the four gameplay commands cross the input boundary. The host chooses the
// defender's action, including simultaneous presses by opposite teams.
export function actions(g:Game,p:Player,source:Input,previous:MatchInputs,shooting:boolean){
  const t=g.tick,r=g.ref,id=p.id,a=g.agents[id],old=a.previous,seat=seatOf(g,p)
  const controlled=seat>=0,foe=p.team!==r.possession
  const input=a.current={...source,pump:false}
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
      if(controlled){
        input.mod=false
        input.shoot=press && shooting
        input.toss=press && !shooting
      }
      input.pass=input.redirect=false
      const anchor=specialty(p)==='anchor'
      if(input.shoot && !old.shoot){
        a.blockUntil=t+16+2*p.defense+(anchor?6:0)
        pose(p,'block',32)
      }
      if(input.toss && !old.toss && t-a.stealAt>58-2*p.defense-(anchor?7:0)){
        a.stealAt=t
        pose(p,'steal',28)
      }else input.toss=false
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
  if(!set && r.phase==='inbound' && (holding || input.redirect || input.x || input.y || !controlled && t-g.start>HZ*.65))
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
  if(p.team!==r.possession){
    const shooting=!!r.shot || g.ball.holder!=null && g.agents[g.ball.holder].charge>=0
    return ['K',shooting?'BLOCK':'STEAL']
  }
  const pop=popHint(g,p)
  if(pop)return pop
  if(canGroundKick(g,p))return ['L','HOLD FOR A GROUND KICK   3']
  if(g.ball.holder!==p.id)return g.pass && r.status==='live'?['L','HOLD FOR ALLEY OOP']:['MOVE','GET OPEN   AUTO CATCH']
  if(r.mustBobble===p.id)return ['K','PASS OR WAIT FOR THE BOBBLE']
  if(r.status!=='live')return ['E','POP UP   L KICK 3   TWO SPENS 2']
  return ['L','SHOOT 1   TWO HEADER 2   K PASS']
}
