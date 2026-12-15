import { P, box, clockText, panel, periodText, print, shadow, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import type { Snapshot } from '../shared.ts'
import type { Game } from '../game/model.ts'
import { ballPrompt } from '../rules/index.ts'
import { nextHint } from '../game/controls.ts'
import { attempt } from '../game/model.ts'
import { HZ } from '../preset.ts'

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
    print(c,'TO 7',298,19,2,P.yellow,'center',78,true)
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
export function playHud(c:Ctx,s:Snapshot,g:Game,training:boolean,button:(k:string)=>string=(k)=>k) {
  const r=g.ref
  scoreboard(c,s,ballPrompt(r),r.config.mode==='classic')
  const id=g.controlled[0]
  if(g.stopped || r.phase==='final' || r.phase==='period' || r.phase==='stoppage') {
    const event=r.events.slice().reverse().find(e=>!['status','stat','timeout','sub'].includes(e.kind))
    const scored=event?.kind==='score'
    const side=event?.team??r.possession
    const title=event?.text??'WHISTLE'
    const prefix=r.phase==='period'?periodText(r.period):scored?'+'+event.value:g.teams[side].short
    lower(c,prefix,title,scored?P.mint:P.yellow)
    return
  }
  if(!training && !attempt(g) && s.phase!=='inbound') {
    if(g.noteUntil>g.tick) shadow(c,g.note,320,444,2,P.yellow,'center',460,true,true)
    return
  }
  if(id==null) {lower(c,'CPU','EXHIBITION    ESC PAUSE');return}
  const player=g.players[id]
  const [key,note]=nextHint(g,player)
  const agent=g.agents[id]
  if(s.phase==='opening' && r.attempt?.released) lower(c,'NDL','SHOT FOR POSSESSION')
  else if(attempt(g) && r.shooter!==player.id) lower(c,'AWAY','SHOOTING FOR POSSESSION',P.cyan)
  else if(agent.want && agent.want!=='hands' && agent.want!=='steal' && !s.ball.holder && s.ball.holder!==0) {
    lower(c,'QUEUED',agent.want.toUpperCase(),P.mint)
  } else if(g.noteUntil>g.tick && g.note!=='LIVE') lower(c,player.name,g.note)
  else lower(c,button(key),note.replace(/\b(K|I|L|J|SPACE)\b/g,m=>button(m)))
  if(player.active && !player.grounded && training && (s.ball.holder===id || agent.charge>=0)) {
    const x=238, y=420
    box(c,x-2,y-2,168,9,P.black)
    box(c,x,y,164,5,P.steel);box(c,x+67,y,30,5,P.mint)
    const cursor=Math.max(0,Math.min(160,80-player.v.z*6))
    box(c,x+cursor,y-3,4,11,P.white)
  }
}
