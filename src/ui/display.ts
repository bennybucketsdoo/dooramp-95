import { projectWorld, renderScene } from '../art/scene.ts'
import { goalDrop, shotPoint } from '../art/projection.ts'
import { projectBall } from '../physics/flight.ts'
import { afterPlay, scored, showLength } from '../art/afterPlay.ts'
import { frame } from '../game/model.ts'
import { nearest } from '../game/replay.ts'
import { restartTeam } from '../game/flow.ts'
import { COURT, HZ } from '../preset.ts'
import { touchCode } from './input.ts'
import { touchActions, touchLessonButton, touchLessonKeys } from './touchActions.ts'
import type { TouchActions } from './touchActions.ts'
import { lessonText } from '../practice/index.ts'
import { rallyCue, rallyIndex } from '../practice/rally.ts'
import type { Game } from '../game/model.ts'
import type { Snapshot, Vec } from '../shared.ts'
import { playHud, scoreboard } from './hud.ts'
import { playerCues } from './onCourt.ts'
import { P, box, clockText, panel, print, shadow, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import type { View } from './view.ts'
import { showcase } from './showcase.ts'
import { badge } from './badges.ts'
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
  if(!g.contacts.length){
    const b=s.ball
    // The shot camera predicts the crossing from both position and
    // velocity. Sample them at the same instant between physics ticks.
    const dt=(t-1)/HZ
    s.ball=b.shotFrom?{...b,p:projectBall(b,dt),v:{...b.v,z:b.v.z-COURT.gravity*dt}}:
      {...b,p:mix(from.ball,b.p,t)}
  }
  return s
}
function replayCaption(s:Snapshot,now:number) {
  const event=s.events.slice().reverse().find(e=>['score','call','penalty','review'].includes(e.kind) && now-e.tick<=showLength)
  if(event) {
    if(event.kind!=='score')return event.text
    if(event.player!=null&&now-event.tick>24){
      const act=afterPlay(s)?.get(event.player)?.act
      const move=act&&showcase.find(m=>m.kind===act.kind)
      if(move)return move.title
    }
    const finish=s.contacts.slice().reverse().find(c=>c.player===event.player && (c.kind==='touch'||c.kind==='release'))
    const name=finish?.action==='shot'?'HAND SHOT':finish?.action==='tip'?'HAND TIP':finish?.action
    return '+'+event.value+'   '+(name?.toUpperCase()??'GOOD')
  }
  // A bar strike is often followed by a ground skip just a few ticks later.
  // Hold the call while the bar is still visibly flexing.
  if(s.contacts.some(c=>c.surface==='bar' && c.kind==='bounce' && now-c.tick<62))return 'OFF THE BAR'
  const hit=s.contacts.slice().reverse().find(c=>c.kind==='goal' || c.kind==='bounce' || c.kind==='release' || c.kind==='touch' || c.kind==='catch')
  if(!hit && s.phase==='inbound')return s.events.slice().reverse().find(e=>e.kind==='restart')?.text??'INBOUND'
  if(!hit)return s.status.toUpperCase()
  const label=hit.action==='pop'?hit.part+' POP':hit.action??hit.surface
  if(hit.kind==='goal')return 'THROUGH'
  if(label==='bar')return 'OFF THE BAR'
  if(label==='wall')return 'OFF THE WALL'
  return (label??'').toUpperCase()
}
function drawHighlight(v:View,s:Snapshot){
  const clip=v.clip!,play=clip.highlight!,c=v.ctx
  const start=clip.frames[0].tick,end=clip.frames.at(-1)!.tick
  const p=s.players[play.player],team=s.teams[p.team]
  const progress=Math.min(1,(clip.tick-start)/(end-start))
  const frame=clip.tick>end?{...s,tick:Math.floor(clip.tick)}:s
  renderScene(c,frame,{training:v.prefs.training,replay:true,debug:false,showMarkers:false})
  // Keep the goal and shooter in the crop as the ball moves downcourt.
  const focus=goalDrop(frame)?.center??shotPoint(s.ball)
  // Ease the crop to the top-right before the scoring touch. The entire
  // goal stays inside the frame and clear of the replay banner.
  const t=Math.max(0,Math.min(1,(clip.tick-start)/Math.max(1,end-start-20)))
  const finish=t*t*(3-2*t)
  const x=Math.round(96*finish+Math.max(0,Math.min(96,48+(focus.x-320)*.32))*(1-finish))
  const y=Math.round(Math.max(0,Math.min(72,36+(focus.y-226)*.32))*(1-finish))
  c.imageSmoothingEnabled=false
  c.drawImage(c.canvas,x,y,544,408,0,0,640,480)
  panel(c,17,15,293,30,P.night)
  stripe(c,21,19,178,22,P.red)
  print(c,'INSTANT REPLAY',110,23,1.95,P.white,'center',158,true,true)
  print(c,'1/2 SPEED',253,24,1.72,P.yellow,'center',92,true)
  panel(c,18,398,604,66,P.night)
  box(c,22,402,67,53,P.steel)
  badge(c,team,55,429,1.24)
  print(c,'#'+p.number+'  '+p.name,100,409,2.65,P.white,'left',365,true,true)
  const feed=play.assist!=null?'   /   ASSIST  '+s.players[play.assist].name:''
  print(c,play.title+feed,101,437,1.65,P.yellow,'left',362,true)
  stripe(c,475,404,57,46,P.blue)
  print(c,'+'+play.value,503,416,3.15,P.white,'center',48,true,true)
  print(c,v.input.device==='touch'?'SKIP':v.input.device==='pad'?'A SKIP':'ESC SKIP',575,422,1.55,P.ice,'center',74)
  box(c,22,456,596,4,P.steel)
  box(c,22,456,Math.round(progress*596),4,P.yellow)
  area(v,1,0,0,640,480,'back')
}
export function drawReplay(v:View) {
  const clip=v.clip!
  const c=v.ctx,frames=clip.frames,from=frames[0].tick,end=frames[frames.length-1].tick
  const s=clip.full?.at(clip.tick)??frames[nearest(frames,clip.tick)]
  if(clip.highlight)return drawHighlight(v,s)
  renderScene(c,s,{training:v.prefs.training || !!v.lesson,replay:true,debug:v.debug,showMarkers:true})
  if(clip.zoom){
    // Follow the ball through the call, then pan to the scorer.
    const focus=goalDrop(s)?.center??shotPoint(s.ball)
    const event=scored(s)
    if(event?.player!=null&&s.tick>event.tick){
      const player=afterPlay(s)?.get(event.player)?.player
      if(player){
        const target=projectWorld(player.p),t=Math.min(1,(s.tick-event.tick)/36)
        const pan=t*t*(3-2*t)
        focus.x+=(target.x-focus.x)*pan
        focus.y+=(target.y-43-focus.y)*pan
      }
    }
    const x=Math.max(0,Math.min(240,Math.round(focus.x-200)))
    const y=Math.max(0,Math.min(180,Math.round(focus.y-135)))
    c.imageSmoothingEnabled=false
    c.drawImage(c.canvas,x,y,400,300,0,0,640,480)
  }
  scoreboard(c,s,clip.full&&s.phase==='final'?'FINAL':clip.name==='INSTANT REPLAY'?'REPLAY':clip.name,clip.classic)
  if(clip.full){
    panel(c,13,392,614,29,P.night)
    print(c,clockText(s.tick)+' / '+clockText(end),25,400,1.65,P.white,'left',185,true)
    const jump=v.input.device==='pad'?'LB / RB  SKIP 10 SEC':v.input.device==='touch'?'FULL GAME':'Q / E  SKIP 10 SEC'
    print(c,jump,612,401,1.5,P.ice,'right',373)
  }
  panel(c,13,421,614,48,P.night)
  stripe(c,19,426,100,21,P.red)
  print(c,clip.paused?'PAUSED':(clip.speed===1?'PLAY':clip.speed+'X'),72,430,1.8,P.white,'center',89,true,true)
  print(c,replayCaption(s,s.tick),136,431,1.75,P.yellow,'left',153,true)
  const pad=v.input.device==='pad'
  const controls=v.input.device==='touch'?'← → STEP  ↑ ↓ SPEED  TAP TIMELINE TO SEEK':
    pad?'← → STEP  ↑ ↓ SPEED  A PLAY  X ZOOM  B BACK':
    '← → STEP  ↑ ↓ SPEED  SPACE PLAY  Z ZOOM  ESC'
  print(c,controls,611,432,1.38,P.ice,'right',307)
  const x=26+Math.round(586*Math.min(1,Math.max(0,(clip.tick-from)/Math.max(1,end-from))))
  box(c,26,453,588,5,P.steel);box(c,26,453,x-26,5,P.yellow);box(c,x-2,450,5,11,P.white)
  area(v,0,18,449,604,17)
  area(v,1,19,426,100,21)
  area(v,2,508,425,68,23,'extra')
  area(v,3,578,425,40,23,'back')
}
function lessonBanner(v:View,actions?:TouchActions) {
  const lesson=v.lesson!,c=v.ctx
  const win=lesson.result==='success',done=lesson.result!=='playing'
  const lead=done?(win?'COMPLETE':'TRY AGAIN'):lesson.name
  const accent=done?(win?P.mint:P.yellow):P.yellow
  const drill=v.game.practice!
  const label=(text:string)=>{
    if(!actions)return lessonText(text,key=>v.input.label(key))
    if(text===lesson.keys && touchLessonKeys[drill])return touchLessonKeys[drill]
    return lessonText(text,key=>touchLessonButton(drill,key,done?undefined:actions))
  }
  const pad=v.input.device==='pad',top=done?388:405
  const cue=v.game.practice===rallyIndex && lesson.waiting?rallyCue(v.game,!!actions):null
  panel(c,11,top,618,471-top,P.night)
  print(c,lead,24,top+9,2,accent,'left',246,true,true)
  const next=pad?'A':'ENTER',retry=pad?'X':'G'
  const touch=v.input.device==='touch'
  const extra=done?(touch?(win?'NEXT   •   RETRY':'TAP TO RETRY'):win?next+' NEXT  •  '+retry+' RETRY':next+' RETRY'):
    lesson.waiting?label(cue?.keys??lesson.keys):touch?'RESET   •   PAUSE':pad?'START MENU':'G RESET   ESC MENU'
  print(c,extra,614,top+10,1.6,P.ice,'right',321)
  box(c,23,top+29,590,1,P.steel)
  print(c,done?lesson.message:lesson.waiting?label(cue?.text??lesson.goal):label(lesson.hint||lesson.goal),24,top+38,1.9,P.white,'left',590)
  if(done){
    print(c,label(lesson.hint),24,top+59,1.6,P.ice,'left',590)
    area(v,0,11,top,618,471-top)
  }
}
function stoppageLine(v:View) {
  const g=v.game,r=g.ref,c=v.ctx
  if(r.phase==='final') return
  const team=restartTeam(g), word=r.freeThrow?'FREE THROW':r.phase==='period'?'BREAK':'INBOUND'
  const pad=usesPad(v,team)
  const button=(k:string)=>v.input.label(k,team,pad)
  const touch=v.input.device==='touch'
  const choices=touch && team===0?'ACCEPT OR PLAY ON':button('K')+' ACCEPT   '+button('J')+' PLAY ON'
  const hints=r.penalty?(team<g.setup.humans?choices:'CPU DECISION'):
    r.freeThrow?(team<g.setup.humans?'CHOOSE SHOOTER':'CPU SHOOTER'):g.setup.humans?
      touch?'TAP NEXT':(pad?'VIEW REPLAY   ':'R REPLAY   ')+v.input.label('K',0,usesPad(v,0))+' NEXT':'CPU EXHIBITION'
  const text=g.teams[team].short+(r.penalty?' CHOICE':' '+word)+'     '+hints
  panel(c,67,398,506,28,P.night)
  print(c,text,320,406,1.55,P.white,'center',486)
}
function usesPad(v:View,side:0|1) {
  return v.game.setup.humans===2?(v.input.pads.length===2 || side===1 && v.input.pads.length===1):v.input.device==='pad'
}
export function gameView(v:View,from?:Positions,fraction=1){
  const g=v.game,s=v.tape.present(between(g,from,fraction))
  if(v.lesson?.end!=null&&scored(s)){
    const age=Math.min(showLength,Math.floor((v.now-v.lesson.end)*HZ/1000))
    s.tick+=age;s.stopped=age
  }
  const training=v.prefs.training || g.practice!=null
  renderScene(v.ctx,s,{training,replay:false,debug:v.debug,showMarkers:true,landing:v.prefs.landing})
  if(!v.lesson || v.lesson.result==='playing')playerCues(v.ctx,s,g,v.prefs.nameplates,v.prefs.meter)
  const actions=v.input.device==='touch'?touchActions(g,v.input.held.has(touchCode('mod'))):undefined
  playHud(v.ctx,s,g,training,(k,t=0)=>v.input.label(k,t,usesPad(v,t)),!v.lesson&&v.prefs.broadcast,actions)
  if(v.lesson) lessonBanner(v,actions)
  else if(g.ref.phase==='stoppage'||g.ref.phase==='period' && !g.setup.humans) stoppageLine(v)
  if(!v.lesson && g.ref.phase==='opening' && !g.attempting){
    const c=v.ctx
    panel(c,40,407,560,23,P.night)
    print(c,'SHOOT FOR POSSESSION',56,412,1.8,P.yellow,'left',216,true,true)
    print(c,'LAND OFF THE BACK   •   NO POINTS',583,413,1.45,P.ice,'right',295)
  }
  if(!v.lesson && g.setup.humans===2 && g.ref.phase==='inbound' && g.tick-g.start<HZ*2) {
    shadow(v.ctx,'P2  '+(v.input.pads.length?'GAMEPAD':'ARROWS + NUMPAD'),16,53,1.5,P.cyan,'left',184,true)
  }
}
export function tip(c:Ctx,text:string) {
  const w=Math.min(606,Math.max(140,Math.round(text.length*10.5+32)))
  panel(c,(640-w)>>1,380,w,36,P.night)
  print(c,text,320,390,2,P.yellow,'center',w-25,true)
}
