import { P, box, clockText, panel, periodText, print, shadow, stripe } from './pixel.ts'
import { badge } from './badges.ts'
import type { Ctx } from './pixel.ts'
import type { Snapshot, TeamId } from '../shared.ts'
import type { Game } from '../game/model.ts'
import type { MatchInjury } from '../injury.ts'
import { ballPrompt } from '../rules/index.ts'
import { touchHint } from './touchActions.ts'
import type { TouchActions } from './touchActions.ts'
import { nextHint } from '../game/controls.ts'
import { attempt } from '../game/model.ts'
import { HZ, PRESET } from '../preset.ts'

// A ceiling in tenths keeps 0.0 reserved for the actual horn.
export function gameClock(ticks:number){
  if(ticks>=10*HZ)return clockText(ticks)
  return (Math.max(0,Math.ceil(ticks*10/HZ))/10).toFixed(1)
}

export function scoreboard(c:Ctx,s:Snapshot,status:string,classic=false) {
  // Leave the top right clear for the dome, including on long status calls.
  panel(c,11,10,290,35,P.night)
  for(const t of [0,1] as const){
    const team=s.teams[t], x=17+t*90
    stripe(c,x-1,15,47,24,team.color)
    print(c,team.short,x+22,20,2,team.ink,'center',38,true,true)
    print(c,s.score[t],x+68,17,3,P.white,'center',31,true)
    if(s.possession===t) box(c,x,38,46,2,P.white)
    box(c,x+86,15,1,24,P.steel)
  }
  if(classic) {
    print(c,'TO '+PRESET.classicTarget,247,20,2,P.yellow,'center',78,true)
  } else {
    print(c,periodText(s.period),211,21,1.6,P.ice,'center',26)
    print(c,gameClock(s.clock),260,18,2.5,s.clock<10*HZ?P.yellow:P.white,'center',65,true)
  }
  const tint=status==='LIVE'?P.mint:P.yellow
  panel(c,304,10,106,35,P.night)
  box(c,309,15,4,24,tint)
  const split=status.length>9?status.indexOf(' '):-1
  if(split>0){
    print(c,status.slice(0,split),359,15,1.5,tint,'center',86,true,true)
    print(c,status.slice(split+1),359,28,1.5,tint,'center',86,true,true)
  }else print(c,status,359,20,2,tint,'center',86,true,true)
}
// Keep both badges, the match clock and ball eligibility in the same
// footprint as the standard HUD. Never paint over the dome or shot meter.
function broadcastScore(c:Ctx,s:Snapshot,g:Game,status:string) {
  const r=g.ref
  const goal=r.phase==='stoppage'?
    s.events.slice().reverse().find(e=>e.kind==='score'&&e.tick===r.review?.callTick):undefined
  const flash=goal?Math.max(0,1-(s.tick-goal.tick)/54):0
  box(c,10,10,388,36,P.black)
  box(c,11,9,386,33,P.edge);box(c,12,10,384,31,P.night)
  for(const t of [0,1] as const){
    const side=s.teams[t],x=13+t*102
    const scored=goal?.team===t&&flash>0
    box(c,x,11,66,29,side.color)
    stripe(c,x+60,11,6,29,side.color,.2)
    box(c,x,11,71,1,side.trim)
    badge(c,side,x+14,25,.60)
    print(c,side.short,x+47,19,2,side.ink,'center',32,true,true)
    if(s.possession===t){
      box(c,x+28,35,35,3,P.black)
      box(c,x+29,35,33,2,P.white)
    }
    if(scored){
      c.save();c.globalAlpha=flash*.65
      stripe(c,x+66,11,29,29,P.red,.20);c.restore()
    }
    print(c,s.score[t],x+83,16,2.95,scored?P.yellow:P.white,'center',30,true)
    box(c,x+100,11,1,29,P.steel)
  }
  const classic=r.config.mode==='classic'
  const ending=!classic&&s.clock>0&&s.clock<=10*HZ
  box(c,218,11,91,29,P.navy)
  box(c,218,11,91,12,ending?'#713348':P.steel)
  if(ending)box(c,218,38,Math.ceil(91*s.clock/(10*HZ)),2,P.yellow)
  print(c,classic?'CLASSIC':periodText(s.period),234,21,1.6,P.ice,'center',31,true)
  if(classic)print(c,'TO '+PRESET.classicTarget,280,18,2.12,P.yellow,'center',51,true)
  else print(c,gameClock(s.clock),279,17,2.42,s.clock<=10*HZ?P.yellow:P.white,'center',56,true)
  const tint=status==='LIVE'?P.mint:P.yellow
  stripe(c,311,11,4,29,tint,.2)
  const split=status.length>9?status.indexOf(' '):-1
  if(split>0){
    print(c,status.slice(0,split),356,14,1.5,tint,'center',80,true,true)
    print(c,status.slice(split+1),356,27,1.5,tint,'center',80,true,true)
  }else print(c,status,356,19,2,tint,'center',74,true,true)
}
export function lower(c:Ctx,lead:string,text:string,ink=P.yellow) {
  const first=Math.min(210,Math.max(44,lead.length*11+22)), w=first+Math.min(582-first,text.length*11+35)
  const x=Math.floor((640-w)*.5)
  panel(c,x,433,w,36,P.night)
  stripe(c,x+4,437,first-7,26,ink)
  print(c,lead,x+first/2+4,443,2,P.night,'center',first-15,true,true)
  print(c,text,x+first+13,443,2,P.white,'left',w-first-21)
}
export function injuryStatus(games:MatchInjury['games']){
  if(typeof games==='string')return games==='career'?'CAREER ENDED':'OUT FOR SEASON'
  return games===0?'LIMITED':games===1?'OUT NEXT GAME':'OUT NEXT '+games+' GAMES'
}
function injuryAlert(c:Ctx,g:Game){
  const notice=g.injuryNotice,injury=g.injuries?.at(-1)
  if(!notice || !injury || g.tick>=notice.until)return
  const team=g.teams[notice.team],games=injury.games
  const color=games?P.orange:P.yellow
  const duration=injuryStatus(games)
  const detail=games?'IN   '+notice.replacement:'-1 SPD / JMP THROUGH NEXT GAME'
  panel(c,11,49,234,54,P.night)
  box(c,15,53,4,44,color)
  print(c,team.short+'   /   '+injury.name,25,55,1.65,P.white,'left',211,true)
  print(c,injury.kind+'   •   '+duration,25,71,1.42,color,'left',211,true)
  print(c,detail,25,86,1.33,P.ice,'left',211)
}
function seatHint(g:Game,t:TeamId,button:(k:string,t:TeamId)=>string,touch?:TouchActions):[string,string]{
  const player=g.players[g.controlled[t]!],r=g.ref,a=g.agents[player.id]
  if(attempt(g) && r.shooter!==player.id) return [g.teams[t].short,'WAIT FOR SHOT']
  if(r.attempt?.released && attempt(g))return ['NDL',r.phase==='opening'?'SHOT FOR POSSESSION':'FREE THROW']
  if(r.openingRebound && player.id!==r.shooter)return ['NDL','PROTECTED REBOUND']
  if(touch && !t)return touchHint(g,touch)
  if(g.ball.holder==null && a.want && a.want!=='hands' && a.want!=='steal')return ['QUEUED',a.want.toUpperCase()]
  const [key,note]=nextHint(g,player)
  const label=(text:string)=>text.replace(/\b(K|I|L|J|U|SPACE|SHIFT)\b/g,m=>button(m,t))
  return [label(key),label(note)]
}
export function playHud(c:Ctx,s:Snapshot,g:Game,training:boolean,button:(k:string,t:TeamId)=>string=(k)=>k,broadcast=false,touch?:TouchActions) {
  const r=g.ref
  const status=r.phase==='final'?'FINAL':r.phase==='period'?'BREAK':
    r.phase==='stoppage'?r.penalty?'CALL':r.freeThrow?'FREE THROW':'WHISTLE':ballPrompt(r)
  const prompt=status==='BEN RULE'?'INBOUND':status
  if(broadcast)broadcastScore(c,s,g,prompt)
  else scoreboard(c,s,prompt,r.config.mode==='classic')
  // Let the call linger through a quick CPU inbound. Keep the regular
  // ball status and input hints visible as soon as the ball is in play.
  if(status==='BEN RULE' || (r.phase==='play' && s.tick-g.start<1.5*HZ &&
    s.events.some(e=>e.tick===g.start && e.kind==='restart' && e.text==='BEN RULE' &&
      e.player!=null && g.players[e.player].active))){
    const x=broadcast?249:262
    stripe(c,x-2,45,138,28,P.black,.26)
    stripe(c,x,45,134,25,P.yellow,.26)
    stripe(c,x,45,6,25,P.red,.26)
    print(c,'BEN RULE',x+72,49,2.4,P.night,'center',113,true,true)
  }
  const id=g.controlled[0]
  if(g.practice!=null)return
  if(g.injuryNotice)injuryAlert(c,g)
  if(g.stopped || r.phase==='final' || r.phase==='period' || r.phase==='stoppage') {
    const event=r.events.slice().reverse().find(e=>!['status','stat','timeout','sub'].includes(e.kind))
    const scored=event?.kind==='score'
    const side=event?.team??r.possession
    const shot=r.review?.shot
    const method=shot?.action==='shot'?'HAND SHOT':shot?.action==='tip'?'HAND TIP':
      shot?.action==='header'&&shot.value===2?'SELF HEADER':shot?.action==='spens'?'SPENS 2':shot?.action
    const title=scored && shot && method && r.review?.rule!=='9.1' && r.review?.rule!=='8.6'?
      g.players[shot.player].name+'   /   '+method:event?.text??'WHISTLE'
    const prefix=r.phase==='period'?periodText(r.period):scored?'+'+event.value:g.teams[side].short
    lower(c,prefix,title,scored?P.mint:P.yellow)
    return
  }
  if(!training && !attempt(g) && s.phase!=='inbound') {
    if(g.noteUntil>g.tick) shadow(c,g.note,320,444,2,P.yellow,'center',460,true,true)
    return
  }
  if(id==null) {lower(c,'CPU','EXHIBITION    ESC PAUSE');return}
  const duo=g.setup.humans===2
  for(const t of [0,1] as const) {
    const playerId=g.controlled[t]
    if(playerId==null)continue
    const x=11+t*312
    const [key,note]=seatHint(g,t,button,touch)
    if(duo){
      panel(c,x,433,306,36,P.night)
      stripe(c,x+5,438,40,24,t?P.cyan:P.yellow)
      print(c,'P'+(t+1),x+29,443,1.8,P.night,'center',32,true,true)
      print(c,key+' '+note,x+58,444,1.55,P.white,'left',238)
    }else{
      // Keep the next action in view while a brief alert is active.
      // The left edge of the meter row is clear in single-player games.
      if(g.noteUntil>g.tick && g.note!=='LIVE'){
        panel(c,11,407,178,22,P.night)
        print(c,g.note,100,412,1.55,P.yellow,'center',160,true,true)
      }
      lower(c,key,note,key==='QUEUED'?P.mint:P.yellow)
    }
  }
}
