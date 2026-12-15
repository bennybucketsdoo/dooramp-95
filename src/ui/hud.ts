import { P, box, clockText, panel, periodText, print, shadow, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import type { Snapshot, TeamId } from '../shared.ts'
import type { Game } from '../game/model.ts'
import { ballPrompt } from '../rules/index.ts'
import { nextHint } from '../game/controls.ts'
import { attempt } from '../game/model.ts'
import { HZ, PRESET } from '../preset.ts'

export function scoreboard(c:Ctx,s:Snapshot,status:string,classic=false) {
  panel(c,11,10,351,35,P.night)
  for(const t of [0,1] as const){
    const team=s.teams[t], x=17+t*110
    stripe(c,x-1,15,61,24,team.color)
    print(c,team.short,x+32,20,2,team.ink,'center',44,true,true)
    print(c,s.score[t],x+85,17,3,P.white,'center',36,true)
    if(s.possession===t) box(c,x,38,61,2,P.white)
    box(c,x+105,15,1,24,P.steel)
  }
  if(classic) {
    print(c,'TO '+PRESET.classicTarget,298,19,2,P.yellow,'center',78,true)
  } else {
    print(c,periodText(s.period),255,21,1.6,P.ice,'center',28)
    print(c,clockText(s.clock),314,18,2.5,s.clock<10*HZ?P.yellow:P.white,'center',70,true)
  }
  const tint=status==='LIVE'?P.mint:P.yellow
  const w=Math.max(92,Math.min(214,status.length*11+26))
  panel(c,629-w,10,w,32,P.night)
  box(c,633-w,15,4,21,tint)
  print(c,status,632-w/2,19,2,tint,'center',w-22,true,true)
}
export function lower(c:Ctx,lead:string,text:string,ink=P.yellow) {
  const first=Math.min(210,Math.max(44,lead.length*11+22)), w=first+Math.min(582-first,text.length*11+35)
  const x=Math.floor((640-w)*.5)
  panel(c,x,433,w,36,P.night)
  stripe(c,x+4,437,first-7,26,ink)
  print(c,lead,x+first/2+4,443,2,P.night,'center',first-15,true,true)
  print(c,text,x+first+13,443,2,P.white,'left',w-first-21)
}
function releaseMeter(c:Ctx,x:number,y:number,velocity:number){
  box(c,x-2,y-2,168,9,P.black)
  box(c,x,y,164,5,P.steel);box(c,x+67,y,30,5,P.mint)
  const cursor=Math.max(0,Math.min(160,80-velocity*6))
  box(c,x+cursor,y-3,4,11,P.white)
}
function seatHint(g:Game,t:TeamId,button:(k:string,t:TeamId)=>string):[string,string]{
  const player=g.players[g.controlled[t]!],r=g.ref,a=g.agents[player.id]
  if(attempt(g) && r.shooter!==player.id) return [g.teams[t].short,'WAIT FOR SHOT']
  if(r.attempt?.released && attempt(g))return ['NDL',r.phase==='opening'?'SHOT FOR POSSESSION':'FREE THROW']
  if(r.openingRebound && player.id!==r.shooter)return ['NDL','PROTECTED REBOUND']
  if(g.ball.holder==null && a.want && a.want!=='hands' && a.want!=='steal')return ['QUEUED',a.want.toUpperCase()]
  const [key,note]=nextHint(g,player)
  return [button(key,t),note.replace(/\b(K|I|L|J|SPACE)\b/g,m=>button(m,t))]
}
export function playHud(c:Ctx,s:Snapshot,g:Game,training:boolean,button:(k:string,t:TeamId)=>string=(k)=>k) {
  const r=g.ref
  const status=r.phase==='final'?'FINAL':r.phase==='period'?'BREAK':
    r.phase==='stoppage'?r.penalty?'CALL':r.freeThrow?'FREE THROW':'WHISTLE':ballPrompt(r)
  scoreboard(c,s,status,r.config.mode==='classic')
  const id=g.controlled[0]
  if(g.practice!=null){
    if(id!=null && s.ball.holder===id && !g.players[id].grounded)releaseMeter(c,238,390,g.players[id].v.z)
    return
  }
  if(g.stopped || r.phase==='final' || r.phase==='period' || r.phase==='stoppage') {
    const event=r.events.slice().reverse().find(e=>!['status','stat','timeout','sub'].includes(e.kind))
    const scored=event?.kind==='score'
    const side=event?.team??r.possession
    const shot=r.review?.shot
    const method=shot?.action==='shot'?'HAND SHOT':shot?.action==='tip'?'HAND TIP':
      shot?.action==='dropkick'?'DROP-KICK':shot?.action==='spens'?'SPENS 2':shot?.action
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
    const player=g.players[playerId],x=11+t*312
    const [key,note]=seatHint(g,t,button)
    if(duo){
      panel(c,x,433,306,36,P.night)
      stripe(c,x+5,438,40,24,t?P.cyan:P.yellow)
      print(c,'P'+(t+1),x+29,443,1.8,P.night,'center',32,true,true)
      print(c,key+' '+note,x+58,444,1.55,P.white,'left',238)
    }else if(g.noteUntil>g.tick && g.note==='OFF THE BAR') lower(c,'REBOUND',g.note)
    else if(g.noteUntil>g.tick && g.note!=='LIVE' && key!=='QUEUED') lower(c,player.name,g.note)
    else lower(c,key,note,key==='QUEUED'?P.mint:P.yellow)
    if(player.active && !player.grounded && training && (s.ball.holder===playerId || g.agents[playerId].charge>=0)) {
      releaseMeter(c,duo?x+70:238,420,player.v.z)
    }
  }
}
