import { HZ, PRESET } from '../preset.ts'
import { other } from '../shared.ts'
import type { Snapshot, TeamId } from '../shared.ts'

export type CrowdState={
  kind:'idle'|'score'|'block'|'steal'|'call'|'review'|'win'
  team:TeamId|null
  age:number
  big:boolean
  level:number
  tension:number
  overturned:boolean
}

function pressure(s:Snapshot){
  if(s.phase!=='play'&&s.phase!=='inbound'&&s.phase!=='freeThrow')return 0
  const [a,b]=s.score
  if(Math.abs(a-b)>3)return 0
  if(s.mode==='classic')return Math.max(a,b)>=PRESET.classicTarget-1?.95:0
  if(s.period<4||s.clock>15*HZ)return 0
  return 1-.65*Math.max(0,s.clock/HZ-3)/12
}

// Read the same journal for the stands, scenery and audio. The team is the
// beneficiary of a decision, which can differ from the player in the log.
export function crowdState(s:Snapshot):CrowdState {
  const tension=pressure(s)
  const reaction=(kind:CrowdState['kind'],team:TeamId|null,age:number,
    peak:number,big=false,overturned=false):CrowdState=>({
      kind,team,age,big,overturned,tension,level:peak*(team===1?.64:1)
    })
  if(s.phase==='final'&&s.winner!=null){
    for(let i=s.events.length-1;i>=0;i--){
      const e=s.events[i]
      if(e.kind==='final'&&e.tick<=s.tick)return reaction('win',s.winner,s.tick-e.tick,1,true)
    }
    return reaction('win',s.winner,s.stopped??0,1,true)
  }
  for(let i=s.events.length-1;i>=0;i--){
    const e=s.events[i],age=s.tick-e.tick
    if(age<0)continue
    if(age>=178||e.kind==='restart'||e.kind==='opening')break
    const side=e.team??(e.player!=null?s.players[e.player]?.team:undefined)
    const opposite=side==null?null:other(side)
    if(e.kind==='review'){
      // Voids debit the original scorer. Other reviews name the challenger.
      const overturned=e.stat==='void'||e.restart!=null
      const team=e.stat==='void'?e.restart??opposite:overturned?side??null:opposite
      return reaction('review',team,age,overturned?1:.65,overturned,overturned)
    }
    if(e.kind==='score'){
      const big=e.value===3||e.rule==='4.5'||(s.mode!=='classic'&&s.clock<=HZ)
      return reaction('score',side??0,age,big?1:e.value===2?.74:.55,big)
    }
    if(e.kind==='stat'&&(e.value??0)>0){
      if(e.stat==='blocks')return reaction('block',side??null,age,.87,true)
      if(e.stat==='steals')return reaction('steal',side??null,age,.64)
    }
    if(e.kind==='penalty'||(e.kind==='call'&&e.rule!=='7'&&e.rule!=='6.3'))
      return reaction('call',e.restart??opposite,age,.72)
  }
  return reaction('idle',null,0,0)
}

export function venueCheer(s:Snapshot) {
  const {kind,level,age}=crowdState(s)
  if(kind!=='score'&&kind!=='win')return 0
  return level*Math.max(0,Math.min(1,age/15,(178-age)/45))
}
