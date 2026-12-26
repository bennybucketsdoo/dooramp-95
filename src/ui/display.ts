import { projectWorld, renderScene } from '../art/scene.ts'
import { goalDrop, shotPoint } from '../art/projection.ts'
import { projectBall } from '../physics/flight.ts'
import { afterPlay, scored, showLength } from '../art/afterPlay.ts'
import { frame, teamHuman } from '../game/model.ts'
import { nearest } from '../game/replay.ts'
import { restartTeam } from '../game/flow.ts'
import { COURT, HZ } from '../preset.ts'
import { attemptSeconds } from '../online/match.ts'
import { touchActions } from './touchActions.ts'
import type { TouchActions } from './touchActions.ts'
import { practiceText } from '../practice/simple.ts'
import type { Game } from '../game/model.ts'
import type { Ball, Snapshot, Vec } from '../shared.ts'
import { playHud, scoreboard } from './hud.ts'
import { playerCues } from './onCourt.ts'
import { P, box, clockText, panel, print, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import type { View } from './view.ts'
import { showcase } from './showcase.ts'
import { badge } from './badges.ts'
import { area } from './view.ts'

export interface Positions {players:Vec[];ball:Vec;tick:number;shotFrom?:Ball['shotFrom']}
export function positions(g:Game):Positions {
  return {players:g.players.map(p=>({...p.p})),ball:{...g.ball.p},tick:g.tick,shotFrom:g.ball.shotFrom}
}
function mix(a:Vec,b:Vec,t:number):Vec {
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t}
}
// The shot camera predicts the crossing from both position and velocity.
// Sample them at the same instant, using the server's contact points to
// avoid interpolating straight through a bounce between network updates.
function inFlight(ball:Ball,dt:number):Ball{
  return {...ball,p:projectBall(ball,dt),v:{...ball.v,z:ball.v.z-COURT.gravity*dt}}
}
function networkBall(g:Game,from:Positions,t:number):Ball{
  const tick=from.tick+(g.tick-from.tick)*t
  if(tick>=g.tick)return g.ball
  let start=from.tick,p=from.ball
  for(const hit of g.recent){
    if(hit.tick<=from.tick || !['bounce','touch','catch','release'].includes(hit.kind))continue
    const at=hit.tick-1+(hit.sub??1)
    if(at>tick){
      const b={...g.ball,p:hit.p,v:hit.before,shotFrom:start===from.tick?from.shotFrom:undefined}
      if(hit.kind==='release')return {...b,holder:hit.player??null,p:mix(p,hit.p,(tick-start)/(at-start))}
      return inFlight({...b,holder:null},(tick-at)/HZ)
    }
    start=at;p=hit.p
  }
  if(g.ball.holder==null)return inFlight(g.ball,(tick-g.tick)/HZ)
  return {...g.ball,p:mix(p,g.ball.p,(tick-start)/(g.tick-start))}
}
export function between(g:Game,from:Positions|undefined,t:number) {
  const s=frame(g)
  if(!from || from.tick>=g.tick || g.tick-from.tick>HZ/8 || t>=1 || g.start>from.tick || g.stopped) return s
  t=Math.max(0,t)
  s.players=s.players.map((p,i)=>({...p,p:mix(from.players[i],p.p,t)}))
  if(g.tick-from.tick>1)s.ball=networkBall(g,from,t)
  else if(!g.contacts.length)s.ball=s.ball.shotFrom?inFlight(s.ball,(t-1)/HZ):{...s.ball,p:mix(from.ball,s.ball.p,t)}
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
  const label=(text:string)=>practiceText(text,key=>{
    if(actions && lesson.waiting){
      const action=key==='K'?actions.pass:key==='E'?actions.redirect:key==='Q'?actions.two:actions.shoot
      if(action!=='-')return action
    }
    return v.input.label(key)
  })
  const pad=v.input.device==='pad',top=done?388:405
  panel(c,11,top,618,471-top,P.night)
  print(c,lead,24,top+9,2,accent,'left',246,true,true)
  const next=pad?'A':'ENTER',retry=pad?'X':'G'
  const touch=v.input.device==='touch'
  const extra=done?(touch?(win?'NEXT   •   RETRY':'TAP TO RETRY'):win?next+' NEXT  •  '+retry+' RETRY':next+' RETRY'):
    lesson.waiting?label(lesson.keys):touch?'RESET   •   PAUSE':pad?'START MENU':'G RESET   ESC MENU'
  print(c,extra,614,top+10,1.6,P.ice,'right',321)
  box(c,23,top+29,590,1,P.steel)
  print(c,done?lesson.message:lesson.waiting?label(lesson.goal):label(lesson.hint||lesson.goal),24,top+38,1.9,P.white,'left',590)
  if(done){
    print(c,label(lesson.hint),24,top+59,1.6,P.ice,'left',590)
    area(v,0,11,top,618,471-top)
  }
}
function stoppageHint(v:View){
  const g=v.game,r=g.ref,team=restartTeam(g)
  if(v.remoteSeat!=null){
    const own=g.seats?.[v.remoteSeat]?.team
    const touch=v.input.device==='touch'
    if(r.penalty){
      if(own!==team)return teamHuman(g,team)?'AWAITING DECISION':'CPU DECISION'
      return touch?'ACCEPT OR PLAY ON':v.input.label('K')+' ACCEPT   '+v.input.label('E')+' PLAY ON'
    }
    if(r.freeThrow && r.freeThrow.team!==own)return 'WAIT FOR SHOOTER'
    return touch?'TAP NEXT':v.input.label('K')+' NEXT'
  }
  const pad=v.input.device==='pad',touch=v.input.device==='touch'
  const button=(k:string)=>v.input.label(k)
  const choices=touch?'ACCEPT OR PLAY ON':button('K')+' ACCEPT   '+button('E')+' PLAY ON'
  return r.penalty?(teamHuman(g,team)?choices:'CPU DECISION'):
    r.freeThrow?(teamHuman(g,team)?'CHOOSE SHOOTER':'CPU SHOOTER'):g.setup.humans?
      touch?'TAP NEXT':(pad?'VIEW REPLAY   ':'R REPLAY   ')+button('K')+' NEXT':'CPU EXHIBITION'
}
function stoppageLine(v:View) {
  const g=v.game,r=g.ref,c=v.ctx
  const team=restartTeam(g),word=r.freeThrow?'FREE THROW':r.phase==='period'?'BREAK':'INBOUND'
  const text=g.teams[team].short+(r.penalty?' CHOICE':' '+word)+'     '+stoppageHint(v)
  panel(c,67,398,506,28,P.night)
  print(c,text,320,406,1.55,P.white,'center',486)
}
export function gameView(v:View,from?:Positions,fraction=1){
  const g=v.game,s=v.tape.present(between(g,from,fraction))
  if(v.lesson?.end!=null&&scored(s)){
    const age=Math.min(showLength,Math.floor((v.now-v.lesson.end)*HZ/1000))
    s.tick+=age;s.stopped=age
  }
  const training=v.prefs.training || g.practice!=null
  renderScene(v.ctx,s,{training,replay:false,debug:v.debug,showMarkers:true,landing:v.prefs.landing})
  if(!v.lesson || v.lesson.result==='playing')playerCues(v.ctx,s,g,v.prefs.nameplates,v.prefs.meter,v.remoteSeat)
  const actions=v.input.device==='touch'?touchActions(g,v.remoteSeat):undefined
  playHud(v.ctx,s,g,training,k=>v.input.label(k),!v.lesson&&v.prefs.broadcast,actions,v.remoteSeat)
  if(v.lesson) lessonBanner(v,actions)
  else if(g.ref.phase==='stoppage'||g.ref.phase==='period' && (v.remoteSeat!=null || !teamHuman(g,0) && !teamHuman(g,1))) stoppageLine(v)
  if(v.remoteSeat!=null && g.ref.attempt && !g.ref.attempt.released && !g.attempting){
    const shooter=g.seats?.findIndex(seat=>seat.connected && seat.player===g.ref.shooter)??-1
    const who=shooter===v.remoteSeat?'YOUR SHOT':shooter<0?'CPU SHOT':'P'+(shooter+1)+' SHOOTS'
    const seconds=Math.max(0,Math.ceil(attemptSeconds-(g.tick-g.start)/HZ))
    panel(v.ctx,53,405,534,25,P.night)
    print(v.ctx,who,67,411,1.7,P.yellow,'left',116,true)
    print(v.ctx,g.ref.phase==='opening'?'FOR POSSESSION  •  LAND OFF THE BACK':'FREE THROW',345,412,1.45,P.ice,'center',304)
    print(v.ctx,seconds+'S',566,411,1.7,seconds<=3?P.orange:P.white,'right',47,true)
  }else if(v.remoteSeat==null && !v.lesson && g.ref.phase==='opening' && !g.attempting){
    const c=v.ctx
    const y=g.seats?.length===4?399:407
    panel(c,40,y,560,23,P.night)
    print(c,'SHOOT FOR POSSESSION',56,y+5,1.8,P.yellow,'left',216,true,true)
    print(c,'LAND OFF THE BACK   •   NO POINTS',583,y+5,1.45,P.ice,'right',295)
  }
}
export function tip(c:Ctx,text:string) {
  const w=Math.min(606,Math.max(140,Math.round(text.length*10.5+32)))
  panel(c,(640-w)>>1,380,w,36,P.night)
  print(c,text,320,390,2,P.yellow,'center',w-25,true)
}
