import { renderScene } from '../art/scene.ts'
import { frame } from '../game/model.ts'
import { nearest } from '../game/replay.ts'
import { restartTeam } from '../game/flow.ts'
import { HZ } from '../preset.ts'
import type { Game } from '../game/model.ts'
import type { Snapshot, Vec } from '../shared.ts'
import { playHud, scoreboard } from './hud.ts'
import { P, box, panel, print, shadow, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import type { View } from './view.ts'
import { area } from './view.ts'

export interface Positions {players:Vec[];ball:Vec;tick:number}
export function positions(g:Game):Positions {
  return {players:g.players.map(p=>({...p.p})),ball:{...g.ball.p},tick:g.tick}
}
function mix(a:Vec,b:Vec,t:number):Vec {
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t}
}
export function between(g:Game,from:Positions|undefined,t:number) {
  const s=frame(g)
  if(!from || from.tick!==g.tick-1 || t>=1 || g.start===g.tick || g.stopped) return s
  s.players=s.players.map((p,i)=>({...p,p:mix(from.players[i],p.p,t)}))
  if(!g.contacts.length) s.ball={...s.ball,p:mix(from.ball,s.ball.p,t)}
  return s
}
function replayCaption(s:Snapshot,now:number) {
  const event=s.events.slice().reverse().find(e=>['score','call','penalty','review'].includes(e.kind) && now-e.tick<180)
  if(event) return event.kind==='score' ? '+'+event.value+'   '+event.text:event.text
  const hit=s.contacts.slice().reverse().find(c=>c.kind==='goal' || c.kind==='bounce' || c.kind==='release' || c.kind==='touch' || c.kind==='catch')
  if(!hit) return (s.phase==='inbound'?'INBOUND':s.status).toUpperCase()
  const label=hit.action==='pop'?hit.part+' POP':hit.action??hit.surface
  return label==='bar'?'OFF THE BAR':(label??'').toUpperCase()
}
export function drawReplay(v:View) {
  const clip=v.clip!
  const c=v.ctx,frames=clip.frames,from=frames[0].tick,end=frames[frames.length-1].tick
  const s=frames[nearest(frames,clip.tick)]
  renderScene(c,s,{training:false,replay:true,debug:v.debug,showMarkers:true,bricks:clip.bricks})
  scoreboard(c,s,'REPLAY',clip.classic)
  panel(c,13,421,614,48,P.night)
  stripe(c,19,426,100,21,P.red)
  print(c,clip.paused?'PAUSED':(clip.speed===1?'PLAY':clip.speed+'X'),72,430,1.8,P.white,'center',89,true,true)
  print(c,replayCaption(s,s.tick),136,431,1.7,P.yellow,'left',205,true)
  print(c,'← → STEP   SPACE PLAY   ESC BACK',614,432,1.4,P.ice,'right',258)
  const x=26+Math.round(586*(clip.tick-from)/Math.max(1,end-from))
  box(c,26,453,588,5,P.steel);box(c,26,453,x-26,5,P.yellow);box(c,x-2,450,5,11,P.white)
  area(v,0,18,449,604,17)
  area(v,1,19,426,100,21)
  area(v,2,522,425,98,23,'back')
}
function lessonBanner(v:View) {
  const lesson=v.lesson!,c=v.ctx
  const win=lesson.result==='success',done=lesson.result!=='playing'
  const lead=done?(win?'COMPLETE':'TRY AGAIN'):lesson.name
  const accent=done?(win?P.mint:P.yellow):P.yellow
  panel(c,11,405,618,66,P.night)
  print(c,lead,24,414,2,accent,'left',265,true,true)
  const extra=done?(win?'ENTER NEXT  •  G RETRY':'ENTER RETRY'):lesson.waiting?lesson.keys:'G RESET   ESC MENU'
  print(c,extra,614,415,1.6,P.ice,'right',300)
  box(c,23,434,590,1,P.steel)
  print(c,done?lesson.message:lesson.waiting?lesson.goal:lesson.hint||lesson.goal,24,443,1.9,P.white,'left',590)
}
function stoppageLine(v:View) {
  const g=v.game,r=g.ref,c=v.ctx
  if(r.phase==='final') return
  const team=restartTeam(g), word=r.freeThrow?'FREE THROW':r.phase==='period'?'BREAK':'INBOUND'
  const hints=r.penalty&&team<g.setup.humans?'K ACCEPT   J PLAY ON':r.freeThrow?'ENTER SHOOTER':
    r.review?'C REVIEW   R REPLAY   K NEXT':'R REPLAY   K NEXT'
  const text=g.teams[team].short+' '+word+'     '+hints
  panel(c,102,398,436,28,P.night)
  print(c,text,320,406,1.55,P.white,'center',412)
}
export function gameView(v:View,from?:Positions,fraction=1){
  const g=v.game,s=between(g,from,fraction)
  const training=v.prefs.training || g.practice!=null
  renderScene(v.ctx,s,{training,replay:false,debug:v.debug,showMarkers:true,bricks:g.ref.config.bricks})
  const pad=g.setup.humans===2 && v.input.pads.length===1?false:v.input.device==='pad'
  playHud(v.ctx,s,g,training,k=>v.input.label(k,0,pad))
  if(v.lesson) lessonBanner(v)
  else if(g.ref.phase==='stoppage'||g.ref.phase==='period') stoppageLine(v)
  if(!v.lesson && g.ref.phase==='opening' && !g.attempting){
    const c=v.ctx
    panel(c,132,55,376,49,P.night)
    print(c,'SHOOT FOR POSSESSION',320,63,2,P.yellow,'center',340,true,true)
    print(c,'LAND OFF THE BACK   •   NO POINTS',320,84,1.45,P.ice,'center',352)
  }
  if(g.setup.humans===2 && g.ref.phase==='inbound' && g.tick-g.start<HZ*2) {
    shadow(v.ctx,'P2  '+(v.input.pads.length?'GAMEPAD':'ARROWS + NUMPAD'),620,53,1.5,P.cyan,'right',184,true)
  }
}
export function tip(c:Ctx,text:string) {
  const w=Math.min(606,Math.max(140,Math.round(text.length*10.5+32)))
  panel(c,(640-w)>>1,380,w,36,P.night)
  print(c,text,320,390,2,P.yellow,'center',w-25,true)
}
