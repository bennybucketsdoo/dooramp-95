import { COURT, HZ, PRESET } from '../preset.ts'
import { other } from '../shared.ts'
import type { RuleEvent, Snapshot, TeamId } from '../shared.ts'

export type CrowdState={
  kind:'idle'|'score'|'block'|'steal'|'call'|'review'|'win'
  team:TeamId|null
  age:number
  big:boolean
  level:number
  tension:number
  overturned:boolean
  swing?:'tie'|'lead'
  close?:{tick:number;intensity:number}
  action?:{
    kind:'load'|'flight'|'bar'|'reach'|'save'|'rebound'
    team:TeamId
    age:number
    amount:number
  }
}

function pressure(s:Snapshot){
  if(s.phase!=='play'&&s.phase!=='inbound'&&s.phase!=='freeThrow')return 0
  const [a,b]=s.score
  if(Math.abs(a-b)>3)return 0
  if(s.mode==='classic')return Math.max(a,b)>=PRESET.classicTarget-1?.95:0
  if(s.period<4||s.clock>15*HZ)return 0
  return 1-.65*Math.max(0,s.clock/HZ-3)/12
}

// Use the *recorded* attempt rather than treating every high pass as a
// shot. Sensor contacts supplement the box score for saves and near misses.
function liveAction(s:Snapshot,after:number,stat?:RuleEvent):CrowdState['action'] {
  if(s.phase!=='play'&&s.phase!=='freeThrow')return
  let action:CrowdState['action']
  if(stat&&(stat.value??0)>0){
    const age=s.tick-stat.tick
    const team=stat.team??s.players[stat.player??-1]?.team??s.possession
    if(stat.stat==='rebounds')action={kind:'rebound',team,age,amount:1}
    else if(s.ball.holder===null){
      const progress=Math.max(0,Math.min(1,s.ball.p.y/COURT.goalY))
      action={kind:'flight',team,age,amount:.64+.36*progress}
    }
  }
  for(let i=s.contacts.length-1;i>=0;i--){
    const c=s.contacts[i],age=s.tick-c.tick
    if(c.tick<=after||age>(action?.age??HZ))break
    if(age<0)continue
    if(c.kind==='touch'&&c.action==='save'){
      action={kind:'save',team:s.players[c.player??-1]?.team??s.possession,age,amount:1}
      break
    }
    if(c.kind==='bounce'&&action?.kind==='flight'){
      action=c.surface==='bar'?{...action,kind:'bar',age,amount:1}:undefined
      break
    }
  }
  if(action&&action.age<(action.kind==='flight'?HZ:77))return action
  if(s.windup||s.hustle)for(const p of s.players){
    if(!p.active)continue
    const effort=s.hustle?.[p.id]
    if(effort?.kind==='save'&&effort.amount>0&&effort.age===0)
      return {kind:'reach',team:p.team,age:0,amount:.87*effort.amount}
    const prep=s.windup?.[p.id]
    if(prep&&prep.kind!=='catch'&&prep.kind!=='knee'&&prep.amount>0)
      return {kind:'load',team:p.team,age:0,amount:.64*prep.amount}
  }
}

// Read the same journal for the stands, scenery and audio. The team is the
// beneficiary of a decision, which can differ from the player in the log.
export function crowdState(s:Snapshot):CrowdState {
  const tension=pressure(s)
  const margin=Math.abs(s.score[0]-s.score[1])
  const close=s.mode==='league'&&s.period>=4&&margin<=3&&
    (s.phase==='play'||s.phase==='inbound'||s.phase==='freeThrow'||s.phase==='stoppage')
  const intensity=close?1-margin*.1-Math.min(1,s.clock/(30*HZ))*.25:0
  const reaction=(kind:CrowdState['kind'],team:TeamId|null,age:number,
    peak:number,big=false,overturned=false):CrowdState=>{
    const state:CrowdState={kind,team,age,big,overturned,tension,level:peak}
    if(close){
      // A stop or even a single point can change a one-possession game.
      // Keep the three-point roar as the ceiling for the sound mix.
      if(kind==='score'||kind==='block'||kind==='steal'){
        state.level+=(1-peak)*.54*intensity
        state.close={tick:s.tick,intensity}
      }else if(kind==='idle'&&s.phase!=='stoppage')state.close={tick:s.tick,intensity}
    }
    if(team===1)state.level*=.64
    return state
  }
  if(s.phase==='final'&&s.winner!=null){
    for(let i=s.events.length-1;i>=0;i--){
      const e=s.events[i]
      if(e.kind==='final'&&e.tick<=s.tick)return reaction('win',s.winner,s.tick-e.tick,1,true)
    }
    return reaction('win',s.winner,s.stopped??0,1,true)
  }
  let after=s.tick-HZ-1,stat:RuleEvent|undefined
  for(let i=s.events.length-1;i>=0;i--){
    const e=s.events[i],age=s.tick-e.tick
    if(age<0)continue
    if(age>=178)break
    if(e.kind==='restart'||e.kind==='opening'){
      after=e.tick
      break
    }
    if((s.phase==='play'||s.phase==='freeThrow')&&e.kind==='stat'&&
        (e.stat==='attempt'||e.stat==='rebounds')){
      // Once play moves on, an older block must not reappear when the
      // more recent rebound has finished animating.
      if(age<=HZ)stat=e
      break
    }
    const side=e.team??(e.player!=null?s.players[e.player]?.team:undefined)
    const opposite=side==null?null:other(side)
    if(e.kind==='review'){
      // Older replay journals can include a correction to the original score.
      const overturned=e.stat==='void'||e.restart!=null
      const team=e.stat==='void'?e.restart??opposite:overturned?side??null:opposite
      return reaction('review',team,age,overturned?1:.65,overturned,overturned)
    }
    if(e.kind==='score'){
      const big=e.value===3||e.rule==='4.5'||(s.mode!=='classic'&&s.clock<=HZ)
      const result=reaction('score',side??0,age,big?1:e.value===2?.74:.55,big)
      if(side!=null&&opposite!=null&&e.value&&s.score[opposite]>0){
        const gap=s.score[side]-s.score[opposite]
        if(gap===0)result.swing='tie'
        else if(gap>0&&gap<=e.value)result.swing='lead'
      }
      return result
    }
    if(e.kind==='stat'&&(e.value??0)>0){
      if(e.stat==='blocks')return reaction('block',side??null,age,.87,true)
      if(e.stat==='steals')return reaction('steal',side??null,age,.64)
    }
    if(e.kind==='penalty'||(e.kind==='call'&&e.rule!=='7'&&e.rule!=='6.3'))
      return reaction('call',e.restart??opposite,age,.72)
  }
  const idle=reaction('idle',null,0,0)
  idle.action=liveAction(s,after,stat)
  return idle
}

export function venueCheer(s:Snapshot,state=crowdState(s)) {
  const {kind,level,age}=state
  if(kind!=='score'&&kind!=='win')return 0
  return level*Math.max(0,Math.min(1,age/15,(178-age)/45))
}
