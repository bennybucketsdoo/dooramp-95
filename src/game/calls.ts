import { HZ, PRESET, TIMING } from '../preset.ts'
import type { RuleEvent } from '../shared.ts'
import { shortPlayerName } from '../shared.ts'
import type { Game } from './model.ts'

export interface BroadcastCall {
  tick:number; duration:number; player:number; title:string; detail:string
}

// A successful review adds a correction to the journal. Walk it backwards
// so a voided basket neither extends a run nor interrupts the opponent's run.
function run(g:Game,team:number){
  let points=0,voids=0
  const events=g.ref.events
  for(let i=events.length-1;i>=0;i--){
    const e=events[i]
    if(e.kind==='review'&&e.stat==='void')voids++
    if(e.kind!=='score')continue
    if(voids){voids--;continue}
    if(e.team!==team)break
    points+=e.value??0
  }
  return points
}

function scoreCall(g:Game):BroadcastCall|undefined {
  const r=g.ref,review=r.review,shot=review?.shot
  if(!shot)return
  const {player,team,value}=shot,tick=review.callTick
  const duration=Math.round(HZ*(g.setup.humans?TIMING.whistleSeconds:TIMING.exhibitionSeconds))
  if(g.tick<tick||g.tick>=tick+duration||tick<g.start)return
  // A review can also contain a missed shot. Require a matching award.
  let goal:RuleEvent|undefined
  for(let i=r.events.length-1;i>=0;i--){
    const e=r.events[i]
    if(e.tick<tick||e.kind==='restart'||e.stat==='void')return
    if(e.kind==='score'&&e.tick===tick&&e.player===player&&e.value===value){
      goal=e
      break
    }
  }
  if(!goal)return
  const p=g.players[player],points=r.stats[player].points
  const us=r.score[team],them=r.score[1-team],lead=us-them
  const total=shortPlayerName(p.name)+'  '+points+(points===1?' PT':' PTS')
  const club=g.teams[team].name
  const label=club.length>21?club.split(' ').at(-1)!:club
  const call=(title:string,detail=total)=>({tick,duration,player,title,detail})
  if(us+them===value)return call('FIRST POINTS',shot.assist==null?total:
    'AST  '+shortPlayerName(g.players[shot.assist].name))
  if(r.config.mode==='classic'&&us>=PRESET.classicTarget-1&&lead>=PRESET.margin-1)
    return call('GAME POINT',label)
  if(lead>0&&lead<value)return call('LEAD CHANGE')
  if(lead===0)return call('TIED AT '+us)
  if(lead===value&&r.period>=4)return call('TAKES THE LEAD')
  const mark=10*Math.floor(points/10)
  if(points-value<mark)return call(mark+'-POINT MARK',p.name)
  const unanswered=run(g,team)
  if(Math.floor(unanswered/5)>Math.floor((unanswered-value)/5))
    return call(unanswered+'-0 RUN',label)
  if(goal.rule==='9.1'||goal.rule==='8.6')return
  if(shot.action==='spens')return call('SPENS FOR TWO')
  if(shot.action==='rear')return call('BUTT IN')
  if(value===3){
    const threes=r.stats[player].made[2]
    if(threes===1||threes%3===0)return call(threes===1?'FIRST THREE':threes+' THREES',p.name)
  }
  if(shot.assist!=null&&r.stats[shot.assist].assists>0&&r.stats[shot.assist].assists%5===0)
    return {...call(r.stats[shot.assist].assists+' ASSISTS',g.players[shot.assist].name),player:shot.assist}
}

function highlightStat(e:RuleEvent){
  return e.kind==='stat'&&e.player!=null&&(e.value??0)>0&&
    (e.stat==='blocks'||e.stat==='steals'||e.stat==='rebounds')
}

export function broadcastCall(g:Game):BroadcastCall|undefined {
  const r=g.ref
  if(g.practice!=null||r.timeout!=null||r.penalty||r.freeThrow)return
  if(r.phase==='stoppage')return scoreCall(g)
  if(r.phase!=='play'||r.block)return
  // On a quick exchange choose the first defensive play, leaving space
  // between calls. Never reach back across a whistle or new possession.
  const duration=HZ,quiet=HZ*3
  let chosen:BroadcastCall|undefined
  for(let i=r.events.length-1;i>=0;i--){
    const e=r.events[i]
    if(e.tick<g.start||e.kind==='restart'||e.kind==='call'||e.kind==='period'||e.kind==='score'||
        e.kind==='sub'||e.kind==='timeout'||e.kind==='penalty')break
    if(e.tick<g.tick-duration-quiet)break
    if(!highlightStat(e)||e.tick>g.tick)continue
    const player=e.player!,row=r.stats[player],name=g.players[player].name
    if(e.stat==='rebounds'&&(!row.rebounds||row.rebounds%5!==0))continue
    if(chosen&&chosen.tick-e.tick>=quiet)break
    if(g.tick-e.tick>=duration)return
    const title=e.stat==='blocks'?'BLOCKED!':e.stat==='steals'?'PICKED OFF!':row.rebounds+' REBOUNDS'
    chosen={tick:e.tick,duration,player,title,detail:name}
  }
  return chosen
}
