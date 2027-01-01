import { defenseAction } from '../game/defense.ts'
import { alleyHint } from '../game/alley.ts'
import { restartTeam, stopped } from '../game/flow.ts'
import { attempt, fixedTeam } from '../game/model.ts'
import type { Game } from '../game/model.ts'
import { canGroundKick } from '../game/groundKick.ts'
import { canDrop, canGroundPop, plantedPop, popHint } from '../game/groundPop.ts'
import { meterSample } from '../game/meter.ts'
import { timedRelease } from '../game/shooting.ts'

export const actionSlots=['pass','two','redirect','shoot'] as const
export type TouchActions=Record<typeof actionSlots[number],string>
const idle:TouchActions={pass:'-',two:'-',redirect:'-',shoot:'-'}

// The device has one control layout. Its online seat can belong to either team.
function touchPlayer(g:Game,seat:number){
  if(!g.seats)return seat===0?g.controlled[0]:null
  const slot=g.seats[seat]
  return slot?.connected?slot.player:null
}
export function touchActions(g:Game,seat=0):TouchActions{
  const id=touchPlayer(g,seat),r=g.ref,ball=g.ball
  if(id==null)return idle
  const p=g.players[id],a=g.agents[id],defense=r.possession!==p.team
  if(stopped(g)){
    if(r.penalty)return restartTeam(g)===p.team?{...idle,redirect:'PLAY ON',pass:'ACCEPT'}:idle
    if(r.phase==='final'||r.freeThrow && r.freeThrow.team!==p.team)return idle
    return {...idle,pass:'NEXT'}
  }
  const held=ball.holder===id,live=r.status==='live',set=attempt(g)
  const charging=a.charge>=0 && a.fire<0
  if((set && (r.shooter!==id || !held)) || (r.openingRebound && defense))return idle
  if(defense)return {...idle,pass:defenseAction(g,p)}
  if(a.popping || plantedPop(g,id))return idle
  const receiver=g.pass && (fixedTeam(g,p.team)?g.pass.to===id:g.players[g.pass.to].team===p.team)
  if(!held && receiver && live)return {...idle,shoot:a.current.shoot?'HOLD':'RACK'}
  if(charging){
    const key=a.finish==='header'||a.finish==='spens'?'two':'shoot'
    return {...idle,[key]:a.setupReady===false?'HOLD':'RELEASE'}
  }
  if(!held){
    const shoot=canGroundKick(g,p)?'KICK 3':'-'
    return {...idle,shoot,two:!live && shoot==='KICK 3'?'SPENS 2':'-',
      redirect:canGroundPop(g,p)?'POP UP':'-'}
  }
  if(set)return {...idle,shoot:'SHOOT'}
  return {pass:'PASS',redirect:live?(canDrop(g,p)?'DROP':'-'):'POP UP',
    two:live?'HEADER 2':'SPENS 2',shoot:live?'SHOOT':'KICK 3'}
}

export function touchTiming(g:Game,keys:TouchActions,seat=0):'shoot'|'two'|undefined{
  const id=touchPlayer(g,seat)
  if(id==null || stopped(g) || g.ref.mustBobble===id)return
  const sample=meterSample(g,g.players[id])
  if(!sample || !timedRelease(sample.vz,sample.window).green)return
  const key=sample.points===2?'two':'shoot'
  if(keys[key]==='RELEASE')return key
}

export function touchHint(g:Game,keys:TouchActions,seat=0):[string,string]{
  const id=touchPlayer(g,seat)
  if(id==null)return ['CPU','WAIT FOR CONTROL']
  if(keys.shoot==='RELEASE' || keys.two==='RELEASE')return ['RELEASE','LET GO IN GREEN']
  if(keys.two==='HOLD')return ['HOLD','WAIT FOR THE LEG CATCH']
  if(keys.shoot==='HOLD')return ['HOLD',g.pass?'KEEP HOLDING THROUGH THE CATCH':'WAIT FOR THE SHOT METER']
  if(attempt(g))return ['SHOOT','HOLD AND RELEASE IN GREEN']
  if(g.ref.phase==='inbound' && g.ball.holder===id && !g.attempting)
    return ['MOVE','← → CIRCLE   ↑ STEP IN   OR TAP POP UP']
  if(keys.pass==='STEAL')return ['STEAL',g.ref.phase==='play' && g.ref.status!=='live' && g.ball.holder!=null?'WAIT FOR LIVE':'REACH FOR THE OPEN BALL']
  if(keys.pass==='BLOCK')return ['BLOCK','MEET THE SHOT']
  if(keys.shoot==='RACK')return ['RACK','HOLD THROUGH THE CATCH FOR AN ALLEY OOP']
  if(keys.pass==='ACCEPT')return ['ACCEPT','OR TAP PLAY ON']
  const pop=popHint(g,g.players[id])
  if(pop)return pop[0]==='E'?['POP UP',pop[1]]:pop
  if(g.ball.holder===id){
    if(g.ref.mustBobble===id)return ['PASS','OR WAIT FOR THE AUTOMATIC BOBBLE']
    if(g.ref.status!=='live')return ['POP UP','TAP ONCE FOR A KNEE POP']
    return alleyHint(g,'PASS','SHOOT','HEADER')??['SHOOT','HOLD FOR ONE   DROP TO POP AGAIN']
  }
  if(keys.shoot==='KICK 3')return ['KICK 3','HOLD TO SET UP A GROUND KICK']
  if(keys.redirect==='POP UP')return ['POP UP','TAP ONCE FOR A KNEE POP']
  return ['MOVE','GET OPEN FOR A PASS']
}
