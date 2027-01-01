import { createGame, command, restartTeam } from './game/flow.ts'
import { planName } from './game/coach.ts'
import { frame, teamHuman } from './game/model.ts'
import { cameras, crowdFrame } from './ui/crowdCam.ts'
import { boothLength, saluteCrossed, scoreSalute, victoryDelay, victoryLength, withReactions } from './art/afterPlay.ts'
import { showcase } from './ui/showcase.ts'
import { stepGame } from './game/step.ts'
import { Replay, highlight, nearest } from './game/replay.ts'
import { GamePlayback, GameRecorder, ReplayArchive } from './game/archive.ts'
import { courtChoices, previewCourt, quickCourts, selectCourt } from './courts.ts'
import type { Court } from './courts.ts'
import { teams } from './fixture.ts'
import { HZ, TIMING } from './preset.ts'
import { neutral, type MatchInputs, type Snapshot } from './shared.ts'
import { OnlineClient } from './online/client.ts'
import { readFrame } from './online/match.ts'
import { canCoach, type ServerMessage } from './online/protocol.ts'
import { networkOverlay, roomScreen } from './ui/rooms.ts'
import { openingShow, openingLength } from './ui/opening.ts'
import { breakShow, breakLength, quarterBreak, showLength, winterStage, winterTime, showWinterStage } from './ui/breaks.ts'
import { onAir, replayWipe } from './ui/onAir.ts'
import { area } from './ui/view.ts'
import { Controls } from './ui/input.ts'
import type { Nav } from './ui/input.ts'
import { loadPrefs, matchSettings, plans, practiceSettings, savePrefs } from './ui/settings.ts'
import type { Layer, Page, View } from './ui/view.ts'
import { drawReplay, gameView, positions, tip } from './ui/display.ts'
import type { Positions } from './ui/display.ts'
import { previewId } from './ui/courtPicker.ts'
import { Sound } from './audio/index.ts'
import { course, ready, Tutorial } from './practice/tutorial.ts'
import { createSimpleLesson, inspectSimpleLesson, simpleLessons } from './practice/simple.ts'
import { drawMenu, nameScreen } from './ui/menu.ts'
import { benWarning, breakMenu, choices, pauseMenu, result, stats } from './ui/overlay.ts'
import { guide } from './ui/guide.ts'
import { navigate, bind } from './ui/navigation.ts'
import { SeasonBook } from './seasonSaves.ts'
import { drawSeasonMode } from './ui/seasonMode.ts'
import { drawPaper } from './ui/paper.ts'
import { formats } from './ui/multiplayer.ts'
import { draftStageMs } from './ui/draftStage.ts'
import { chairBounce, chairLength, jackDelay } from './art/chair.ts'

export function layer(page:Page,row=0,tab=0,note=''):Layer {
  return {page,row,tab,note}
}
export function startView(canvas:HTMLCanvasElement,cover:HTMLImageElement):View {
  const prefs=loadPrefs(),input=new Controls(prefs.bindings)
  const seasons=new SeasonBook()
  if(prefs.court==='winterdome'&&!seasons.winterdomeUnlocked)prefs.court='home'
  const root=layer('home')
  return {ctx:canvas.getContext('2d',{alpha:false})!,cover,prefs,input,online:new OnlineClient(()=>seasons.winterdomeUnlocked),seasons,now:0,intro:0,humans:1,
    stack:[root],layer:root,targets:[],game:createGame(),tape:new Replay(),archive:new ReplayArchive(),clip:null,debug:false,lesson:null,
    tip:'',tipUntil:0,names:[],editing:'',binding:false,tutorial:new Tutorial()}
}

export class App {
  v:View
  last=0
  previous?:Positions
  private recording?:GameRecorder
  private receivedAt=0
  onPageChange?:()=>void
  accumulator=0
  sound=new Sound()
  soundStart=-1
  menuOn=false
  introStart=-1
  constructor(canvas:HTMLCanvasElement,cover:HTMLImageElement){
    this.v=startView(canvas,cover)
    this.v.online.onMessage=msg=>this.receiveOnline(msg)
    const {music,effects,mute}=this.v.prefs
    this.sound.set(music,effects,mute)
    this.pageChanged()
  }
  leaveRoom(){
    const v=this.v
    v.online.close()
    v.remoteSeat=undefined
    this.root('home');v.layer.row=1;this.go('online')
  }
  private receiveOnline(msg:ServerMessage){
    const v=this.v,o=v.online
    if(msg.type==='error'){
      if(msg.fatal && (v.remoteSeat!=null || v.stack[0].page==='room')){
        this.leaveRoom()
        o.error=msg.message
      }else if(!msg.fatal)this.notify(msg.message)
      return
    }
    if(msg.type==='room'){
      if(msg.room.migrating){
        v.input.clear()
        this.previous=undefined
      }
      if(msg.room.phase==='lobby'){
        if(v.stack[0].page!=='room'){
          v.remoteSeat=undefined
          this.root('room')
        }
        if(msg.notice)this.notify(msg.notice,4000)
      }
      return
    }
    if(msg.type==='count' && !msg.seconds)v.input.clear()
    if(msg.type!=='frame'||!o.member)return
    const first=v.remoteSeat==null || v.game.ref.phase==='final' && o.room?.phase==='countdown'
    const old=first?undefined:v.game
    const g=readFrame(old,msg.data)
    o.latest=g
    if(first){
      this.recording=undefined
      v.remoteSeat=o.member.seat
      v.lesson=null;v.clip=null;v.tape.reset()
      v.game=g
      this.root('game')
    }else{
      this.previous=positions(v.game)
      v.game=g
    }
    this.receivedAt=performance.now()
    v.tape.animate(g)
    if(old && !document.hidden){
      this.sound.play(g.recent.filter(c=>c.tick>old.tick),g.ref.events.slice(old.ref.events.length))
    }
    const stopped=g.onlineTimeout!=null || g.onlineBreak!=null
    const wasStopped=old?.onlineTimeout!=null || old?.onlineBreak!=null
    if(g.ref.phase==='final')this.root('remoteResult')
    else if(stopped && !wasStopped){
      o.input(neutral())
      if(v.layer.page==='game')this.go('remotePause')
      else v.input.clear()
      this.sound.cue('whistle')
    }else if(wasStopped && !stopped){
      // Don't interrupt a local rebind when another player resumes play.
      if(v.layer.page==='options'||v.layer.page==='remap')this.notify('PLAY HAS RESUMED')
      else this.root('game')
    }
    if((v.layer.page==='remotePlans'||v.layer.page==='remoteSubs') && o.room && !canCoach(o.room,o.id,g)){
      this.back()
      this.notify('CAPTAIN BACK IN CONTROL')
    }
    const mine=g.seats![o.member.seat]
    if(old && old.tactics[mine.team]!==g.tactics[mine.team])
      this.notify('GAME PLAN   /   '+planName(g.tactics[mine.team]))
    if(old && old.seats![o.member.seat].player!==mine.player && (stopped||wasStopped))
      this.notify('YOU CONTROL   /   '+g.players[mine.player].name)
  }
  unlock(){
    this.sound.unlock()
    if(this.soundStart<0) {
      this.soundStart=this.v.now
      if(this.v.layer.page==='home')this.sound.cue('sting')
    }
  }
  pageChanged() {
    const v=this.v
    // Penalty decisions can change whether the horn ends a
    // quarter. Reconcile the report with the ruling before resuming play.
    if(v.stack.at(-1)?.page==='interval' && !quarterBreak(v.game))v.stack.pop()
    const free=v.game.ref.freeThrow
    if(v.stack.at(-1)?.page==='throws' && free && !teamHuman(v.game,free.team))v.stack.pop()
    if(v.remoteSeat==null && v.stack.at(-1)?.page==='game' && quarterBreak(v.game))v.stack.push(layer('interval'))
    v.layer=v.stack.at(-1)!
    if(v.layer.page!=='lessons')v.tutorial.demo=undefined
    if(v.layer.page==='game' && this.recording)this.recording.changed=true
    if(v.layer.page==='home' || v.layer.page==='seasonHub')this.recording=undefined
    v.layer.entered=v.now
    if(v.layer.page==='paper')this.sound.cue('paper')
    if(['pause','result','throws','sub','quit'].includes(v.layer.page))
      v.layer.row=Math.min(v.layer.row,Math.max(0,choices(v).length-1))
    v.input.clear();v.targets=[]
    v.tipUntil=0;v.binding=false
    this.previous=undefined;this.accumulator=0
    v.ctx.canvas.dataset.screen=v.layer.page
    document.getElementById('state')!.textContent='Dooramp 95 • '+v.layer.page
    this.onPageChange?.()
  }
  go(page:Page,row=0,tab=0,note='') {this.v.stack.push(layer(page,row,tab,note));this.pageChanged()}
  root(page:Page) {this.v.stack=[layer(page)];this.pageChanged()}
  back() {
    const v=this.v
    if(v.layer.page==='lineup')v.seasons.active=undefined
    if(v.layer.page==='sub' && v.game.ref.timeout!==null) command(v.game,{kind:'resume'})
    if(v.stack.length>1) v.stack.pop()
    if(v.layer.page==='replay') v.clip=null
    this.pageChanged()
  }
  notify(text:string,duration=1850){this.v.tip=text;this.v.tipUntil=this.v.now+duration}
  persist() {
    if(!savePrefs(this.v.prefs)) this.notify('OPTIONS KEPT FOR THIS SESSION')
  }
  saveTeam(){
    if(!this.v.seasons.active){this.persist();return}
    this.v.seasons.saveTeam()
    if(!this.v.seasons.saved)this.notify('LINEUP KEPT FOR THIS SESSION')
  }
  newGame(rematchCourt?:Court){
    const v=this.v,{court:choice,home,away}=v.prefs
    if(v.seasons.active)v.game=createGame(v.seasons.setup())
    else{
      const courts=quickCourts(v.seasons.winterdomeUnlocked)
      const court=selectCourt(rematchCourt??choice,teams[home],teams[away],Math.random,courts)
      // Vary CPU inbound routes between games. Replays keep the chosen seed.
      v.game=createGame({...matchSettings(v.prefs),humans:v.humans,court,seed:Math.floor(Math.random()*0x100000000)})
    }
    v.lesson=null;v.tape.reset();v.tape.record(v.game)
    this.recording=new GameRecorder()
    this.root('game')
    if(v.prefs.broadcast)v.layer.opening=0
  }
  openPaper(destination='result'){
    const {layer,prefs}=this.v
    if(layer.page!=='result'||!prefs.ndlNews||layer.paperRead)return false
    layer.paperRead=true
    this.go('paper',0,0,destination)
    return true
  }
  // The opener owns a presentation clock on the game layer. Pausing
  // suspends that clock. Exhibition reports use the dead ball clock.
  segment(){
    if(this.v.remoteSeat!=null)return
    const {prefs,lesson,game,layer,clip}=this.v
    if(!prefs.broadcast||lesson)return
    if(layer.page==='interval')return 'interval'
    if(layer.page==='game'){
      if(layer.opening!=null)return 'pregame'
      if(game.ref.phase==='period'&&!game.ref.penalty&&!game.ref.freeThrow)return 'interval'
    }
    if(layer.page==='result')return 'victory'
    if(layer.page==='replay'&&clip?.highlight)return 'replay'
  }
  skipShow(){
    if(winterStage(this.v)){
      if(this.v.layer.page==='interval')this.v.layer.elapsed=showLength
      else this.advance()
      this.v.input.clear(true)
      return true
    }
    const part=this.segment()
    if(part==='pregame')this.v.layer.opening=undefined
    else if(part==='interval' && this.v.layer.page==='game')this.advance()
    else return false
    this.v.input.clear(part==='pregame')
    return true
  }
  private advance(){
    if(command(this.v.game,{kind:'next'}) && this.recording)this.recording.changed=true
  }
  // A regular opening lets the player go straight into the possession
  // shot. Ben starts with an inbound, where that same shot is a turnover.
  openingInput(){
    const {layer,game}=this.v
    if(layer.opening==null)return
    if(game.ref.phase==='inbound')this.skipShow()
    // Let an explicit skip arriving before the next frame take priority.
    else layer.opening=openingLength
  }
  lessonMenu(index?:number){
    const v=this.v
    v.lesson=null
    this.root('home')
    this.go('lessons',index==null?v.tutorial.resumeRow:course.indexOf(index))
  }
  practice(index:number) {
    const v=this.v
    this.recording=undefined
    if(!simpleLessons[index]){this.lessonMenu();return}
    v.game=createSimpleLesson(index,practiceSettings(v.prefs))
    v.lesson={...simpleLessons[index],...inspectSimpleLesson(v.game),waiting:true}
    v.tape.reset();v.tape.record(v.game)
    this.root('game')
  }
  openGuide() {
    const g=this.v.game
    this.go('controls',0,g.ref.possession===0?0:1)
  }
  openPlans(side=0){
    const p=this.v.seasons.active?.prefs??this.v.prefs
    this.go('plans',plans.indexOf(p.tactics[side][side?p.away:p.home]),side)
  }
  timeout(){
    const g=this.v.game,r=g.ref
    if(this.v.remoteSeat!=null){
      this.v.online.send({type:'coach',action:{kind:'timeout'}})
      return
    }
    if(!teamHuman(g,r.possession) || !command(g,{kind:'timeout',team:r.possession})){
      this.notify('NEED POSSESSION BETWEEN PLAYS');return
    }
    this.sound.cue('whistle')
    this.go('sub',0,r.possession)
  }
  manualReplay(){
    const v=this.v,frames=v.tape.available()
    this.clip(withReactions(frames),'INSTANT REPLAY')
  }
  clip(frames:Snapshot[],name:string,repeat=false,pauseAt?:number){
    if(frames.length<3){this.notify('PLAY A FEW SECONDS FIRST');return}
    const v=this.v
    v.clip={frames:frames.slice(),tick:pauseAt??frames[0].tick,speed:.5,paused:pauseAt!=null,name,
      repeat,zoom:false,classic:repeat?false:v.game.ref.config.mode==='classic'}
    this.go('replay')
  }
  watchGame(index:number){
    const v=this.v,recording=v.archive.games[index]
    if(!recording){
      this.notify(v.archive.loading?'LOADING REPLAYS':'FINISH A GAME TO SAVE A REPLAY')
      return
    }
    const full=new GamePlayback(recording)
    v.clip={frames:[full.at(0),recording.final],full,tick:0,speed:1,paused:false,name:'REPLAY',
      repeat:false,zoom:false,classic:recording.final.mode==='classic'}
    this.go('replay')
  }
  nav(key:Nav){
    const v=this.v, {layer:l,clip}=v
    if(l.page==='home')v.intro=1
    if(l.page==='interval' && winterStage(v)){
      if(key==='ok'){this.skipShow();return}
      if(key==='extra')l.elapsed=showLength
      else if(key!=='back' && key!=='start' && key!=='view')return
    }
    if(l.page==='game'){
      if(v.remoteSeat!=null){
        if(key==='start'||key==='back'){
          v.online.input(neutral())
          this.go('remotePause')
        }else if(key==='ok' && ['period','stoppage'].includes(v.game.ref.phase)){
          v.online.input({...neutral(),pass:true});v.online.input(neutral())
        }
        return
      }
      if(key==='ok'&&this.skipShow())return
      if(v.lesson && v.lesson.result!=='playing'){
        const index=v.game.practice!
        if(key==='extra'||key==='view'){this.lessonMenu(index);return}
        if(key==='prev'||key==='ok'){
          const next=key==='ok' && v.lesson.result==='success'
          const target=next?course[course.indexOf(index)+1]:index
          if(target==null)this.lessonMenu()
          else this.practice(target)
          return
        }
      }
      if(key==='back'||key==='start')this.go('pause')
      if(key==='view')this.manualReplay()
      return
    }
    if(l.page==='replay' && clip){
      if(clip.highlight){
        if(['back','start','view','ok'].includes(key))this.back()
        return
      }
      const from=clip.frames[0].tick,to=clip.frames.at(-1)!.tick
      if(key==='back'||key==='start'||key==='view') {this.back();return}
      if(key==='extra')clip.zoom=!clip.zoom
      if(key==='ok') {
        if(clip.tick>=to){clip.tick=from;clip.paused=false}
        else clip.paused=!clip.paused
      }
      if(key==='left'||key==='right'){
        if(clip.full){
          clip.paused=true;clip.tick=Math.max(from,Math.min(to,Math.round(clip.tick)+(key==='left'?-2:2)))
          return
        }
        const i=nearest(clip.frames,clip.tick)+(key==='left'?-1:1)
        clip.paused=true;clip.tick=clip.frames[Math.min(clip.frames.length-1,Math.max(0,i))].tick
      }
      if(clip.full && (key==='prev'||key==='next'))
        clip.tick=Math.max(from,Math.min(to,clip.tick+(key==='prev'?-10:10)*HZ))
      if(key==='up'||key==='down'){clip.speed=Math.min(2,Math.max(.25,clip.speed*(key==='up'?2:.5)))}
      return
    }
    this.sound.cue(key==='back'?'back':key==='ok'||key==='start'?'confirm':'move')
    navigate(this,key)
  }
  key(code:string,nav:Nav|undefined,raw:string){
    const v=this.v
    if(v.layer.page==='join'){
      if(nav==='ok'||nav==='back')this.nav(nav)
      return
    }
    if(v.remoteSeat!=null && v.layer.page==='game' && code!=='KeyM' && code!=='KeyF'){
      if(v.input.blocked.has(code))return
      if(code==='Escape'||code==='KeyP')this.nav('back')
      if(code==='Enter'||code==='NumpadEnter')this.nav('ok')
      if(v.online.room?.phase==='playing' && !v.input.bindings.keys.includes(code)){
        if(code==='KeyT')this.timeout()
        if(code==='KeyB'){v.online.input(neutral());this.go('stats')}
        if(code==='F4' && canCoach(v.online.room,v.online.id,v.game)){
          this.nav('start')
          v.layer.row=3
          this.nav('ok')
        }
      }
      return
    }
    if(v.binding){bind(this,code);return}
    if((v.layer.page==='interval'||v.layer.page==='game') && v.input.blocked.has(code))return
    if(v.layer.page==='rename'){
      if(code==='Enter'||code==='Escape')this.nav(code==='Enter'?'ok':'back')
      else if(code==='Backspace'){v.editing=v.editing.slice(0,-1);v.layer.note=''}
      else if(/^[a-z0-9 .'&-]$/i.test(raw)){
        if(v.layer.note==='replace'){v.editing='';v.layer.note=''}
        v.editing=(v.editing+raw).slice(0,18)
      }
      return
    }
    if(code==='F2' && v.layer.page==='sub' && v.game.ref.timeout==='injury'){
      command(v.game,{kind:'false injury'});this.back();this.notify('FALSE INJURY   SCORES STAND');return
    }
    if(code==='KeyT' && ['seasonHub','seasonDraft'].includes(v.layer.page)){this.nav('trade');return}
    if(code==='KeyR' && ['home','courts','tour','seasonDraft','seasonTrade','lessons'].includes(v.layer.page)){this.nav('view');return}
    if(code==='KeyC' && v.layer.page==='matchup'){this.nav('courts');return}
    if(code==='F2' && v.layer.page==='matchup'){this.nav('extra');return}
    if(code==='F4' && !v.lesson && ['lineup','matchup','game','interval','pause'].includes(v.layer.page)){
      this.openPlans(v.layer.page==='lineup'?v.layer.tab:v.layer.page==='matchup' && v.layer.row===1?1:0)
      return
    }
    if(v.layer.page==='replay') {
      if(code==='KeyZ'){this.nav('extra');return}
      if(code==='KeyE' && v.clip?.full){this.nav('next');return}
      if(code==='KeyR'){this.back();return}
    }
    if(code==='KeyF'){this.fullscreen();return}
    if(code==='KeyM'){
      v.prefs.mute=!v.prefs.mute;this.persist()
      this.sound.set(v.prefs.music,v.prefs.effects,v.prefs.mute)
      this.notify(v.prefs.mute?'SOUND OFF':'SOUND ON');return
    }
    if(v.layer.page==='interval'){
      if(code==='KeyT'){this.nav('extra');return}
      if(code==='KeyR'){this.manualReplay();return}
      if(code==='KeyB'){this.go('stats');return}
      if(code==='F1'){this.openGuide();return}
    }
    if(v.layer.page==='game'){
      if((code==='Enter'||code==='NumpadEnter')&&this.skipShow())return
      if(v.layer.opening!=null&&v.input.bindings.keys.includes(code))this.openingInput()
      if(code==='F3'){v.debug=!v.debug;return}
      if(code==='KeyR'){this.nav('view');return}
      if(code==='F1'){this.openGuide();return}
      if(v.lesson){
        if(code==='KeyG'){this.practice(v.game.practice!);return}
        if(v.lesson.result!=='playing'){
          if(code==='Enter'||code==='NumpadEnter'){this.nav('ok');return}
          if(code==='Tab'){this.nav('extra');return}
        }
      }else{
        if(code==='KeyT'){this.timeout();return}
        if(code==='KeyB'){this.go('stats');return}
        if(code==='Enter'){
          const g=v.game
          if(g.ref.freeThrow && teamHuman(g,g.ref.freeThrow.team)){this.go('throws');return}
          if(!g.ref.penalty || teamHuman(g,restartTeam(g))) this.advance()
          if(quarterBreak(g))this.go('interval')
          return
        }
      }
      if(code!=='KeyP' && code!=='Escape') return
    }
    if(nav) this.nav(nav)
  }
  fullscreen() {
    const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
    action?.catch(()=>this.notify('FULLSCREEN UNAVAILABLE'))
  }
  pauseOnLoss(text:string){
    if(this.v.remoteSeat!=null){
      this.v.online.input(neutral())
      this.v.input.blur()
      this.sound.court(undefined,this.v.prefs.ambience)
      return
    }
    // A timed highlight can otherwise return to live play in the background.
    if(this.v.clip?.highlight)this.back()
    if(this.v.layer.page==='game' && this.v.game.ref.phase!=='final') {this.go('pause');this.notify(text,4000)}
    this.sound.broadcast()
    this.sound.atmosphere()
    this.sound.court(undefined,this.v.prefs.ambience)
    this.v.input.blur()
  }
  tick(){
    const v=this.v,g=v.game
    const inputs:MatchInputs=[g.setup.humans?v.input.sample(g):neutral(),neutral()]
    const lesson=v.lesson
    if(lesson){
      if(lesson.result!=='playing')return
      if(!ready(g,lesson,inputs[0],v.tutorial.assist,v.now)){
        this.previous=undefined
        return
      }
    }
    if(g.ref.penalty){
      const t=restartTeam(g)
      const decline=t===0 && teamHuman(g,t) && inputs[0].toss && !g.inputs[0].toss
      if(decline) {
        if(command(g,{kind:'decline'}) && this.recording)this.recording.changed=true
        v.input.clear()
        if(quarterBreak(g))this.go('interval')
        return
      }
    }
    this.previous=positions(g)
    const index=g.ref.events.length
    this.recording?.before(g,inputs,v.tape)
    stepGame(g,inputs)
    v.tape.record(g)
    this.sound.play(g.contacts,g.ref.events.slice(index))
    if(lesson){
      Object.assign(lesson,inspectSimpleLesson(g))
      if(lesson.result!=='playing'){
        this.previous=undefined
        lesson.end=v.now
        if(lesson.result==='success')v.tutorial.mark(g.practice!)
      }
    }else if(g.ref.phase==='final'){
      const recording=this.recording?.finish(g,v.tape,v.seasons.active?.season.franchise?.year)
      this.recording=undefined
      if(recording)void v.archive.add(recording)
      if(v.seasons.active)v.seasons.record(g.ref.score,g.ref.winner,g.injuries,g.forfeit)
      this.go('result')
    }
    else if(quarterBreak(g))this.go('interval')
    else if(g.ref.freeThrow && teamHuman(g,g.ref.freeThrow.team) && !g.ref.penalty) this.go('throws')
    if(!lesson && v.prefs.highlights && g.stopped===0 && g.ref.review?.callTick===g.tick){
      const play=highlight(g,v.tape)
      if(play){
        this.clip(play.frames,'INSTANT REPLAY')
        v.clip!.highlight=play
      }
    }
  }
  // Physical button edges can reach the host between animation frames.
  // Keep polling for controllers and touch, with the same menu guards.
  sendOnlineInput(){
    const v=this.v,o=v.online,room=o.room
    if(v.remoteSeat==null || v.layer.page!=='game' || room?.phase!=='playing' ||
       room.migrating || o.reconnecting || document.hidden ||
       v.game.onlineTimeout!=null || v.game.onlineBreak!=null)return
    o.input(v.input.sample(v.game))
  }
  update(now:number){
    const v=this.v,dt=Math.min(.12,Math.max(0,(now-(this.last||now))/1000))
    v.now=now;this.last=now
    if(v.layer.page==='seasonStage' && now-(v.layer.entered??now)>=draftStageMs)this.back()
    if(this.introStart<0)this.introStart=now
    v.intro=Math.max(v.intro,Math.min(1,(now-this.introStart)/720))
    v.input.poll((key,id)=>{
      this.unlock()
      if(v.binding){bind(this,id);return}
      if(v.layer.page==='game'){
        if(v.remoteSeat!=null){
          if(id===9)this.nav('start')
          return
        }
        if(id===0&&this.skipShow())return
        if(id===-1||v.input.bindings.pad.includes(id))this.openingInput()
        if(id===9)this.nav('start')
        if(id===8)this.nav('view')
        if(id===0 && v.lesson && v.lesson.result!=='playing')this.nav('ok')
        if(id===2 && v.lesson && v.lesson.result!=='playing')this.practice(v.game.practice!)
      }else if(key) this.nav(key)
    },()=>this.pauseOnLoss('GAMEPAD DISCONNECTED'))
    const page=v.layer.page,elapsed=v.layer.elapsed??0
    if((page==='crowd'||page==='hustle'||page==='celebrations'||page==='result'||page==='interval')&&!v.layer.paused)
      v.layer.elapsed=(v.layer.elapsed??0)+dt*HZ
    if(!v.layer.paused&&(page==='celebrations'||page==='result')){
      const end=v.layer.elapsed??0
      if(page==='celebrations'&&showcase[v.layer.row].kind==='fnphtw'){
        if(saluteCrossed(elapsed%boothLength,end%boothLength))this.sound.cue('spark')
      }else if(page==='celebrations'&&showcase[v.layer.row].kind==='chairToss'){
        if(elapsed%chairLength<chairBounce && end%chairLength>=chairBounce)this.sound.cue('mat')
      }else if(page==='result'&&v.game.forfeit!=null){
        if(end>=4*HZ)this.openPaper()
      }else if(page==='result'){
        const intro=jackDelay(v.game)
        if(intro && elapsed<chairBounce && end>=chairBounce)this.sound.cue('mat')
        // Play the victory accents just once, even if the screen stays up.
        if(elapsed<victoryLength+intro){
          const spot=v.game.players.filter(p=>p.team===v.game.ref.winner).findIndex(p=>p.name==='Frank Patrone')
          const delay=intro+victoryDelay('fnphtw',spot)
          if(spot>=0&&saluteCrossed(elapsed-delay,end-delay))this.sound.cue('spark')
        }
        if(end>=intro+victoryLength+HZ*.75)this.openPaper()
      }
    }
    const music=v.stack[0]?.page==='home' && page!=='replay' && page!=='tour' && page!=='crowd'
      && this.soundStart>=0 && now-this.soundStart>1550
    if(music!==this.menuOn){this.sound.menu(music);this.menuOn=music}
    // The tour previews the same soundscape as the match. Keep it playing
    // over automatic highlights so the scoring reaction can finish.
    const court=page==='tour'?previewId(v):page==='crowd'&&!v.layer.paused?cameras[v.layer.row][0]:
      page==='game'||page==='interval'||v.clip?.highlight?v.game.setup.court:undefined
    this.sound.court(document.hidden?undefined:court,v.prefs.ambience)
    if(v.remoteSeat!=null){
      this.sendOnlineInput()
      // Blend at simulation speed, starting one tick into the received
      // interval. Catch up faster after stalls, never predict past the host.
      const gap=this.previous?v.game.tick-this.previous.tick:0
      const elapsed=Math.max(0,now-this.receivedAt)*HZ/1000
      this.accumulator=gap>0?Math.min(1,(1+elapsed)/Math.min(gap,HZ/20)):1
    }else if(v.layer.page==='game'){
      const before=v.game.tick
      let ticks=dt*HZ
      if(v.layer.opening!=null){
        if(!v.prefs.broadcast)v.layer.opening=undefined
        else{
          const used=Math.min(ticks,openingLength-v.layer.opening)
          v.layer.opening+=used
          ticks-=used
          if(v.layer.opening>=openingLength-1e-7)v.layer.opening=undefined
        }
      }
      this.accumulator+=ticks*(v.lesson?.result==='playing' && v.tutorial.assist?TIMING.practiceRate:1)
      while(this.accumulator+1e-7>=1 && v.layer.page==='game'){
        this.accumulator-=1
        this.tick()
      }
      if(v.game.ref.phase==='stoppage'&&scoreSalute(frame(v.game),before,v.game.tick))this.sound.cue('spark')
    } else if(v.layer.page==='replay' && v.clip && !v.clip.paused){
      const c=v.clip
      const before=c.tick
      c.tick+=dt*HZ*c.speed
      const s=c.full?.at(c.tick)??c.frames[nearest(c.frames,c.tick)]
      // Snapshots include the trailing second of contacts. Play a sound only
      // when the cursor actually crosses its timestamp, never while scrubbing.
      const crossed=(e:{tick:number})=>e.tick>before && e.tick<=c.tick
      this.sound.play(s.contacts.filter(crossed),c.highlight?[]:s.events.filter(crossed))
      if(scoreSalute(s,before,c.tick))this.sound.cue('spark')
      if(c.tick>=c.frames.at(-1)!.tick){
        if(c.highlight){
          if(c.tick>=c.frames.at(-1)!.tick+25)this.back()
        }else if(c.repeat) {
          if(c.tick>c.frames.at(-1)!.tick+HZ*.65)c.tick=c.frames[0].tick
        }
        else {
          c.tick=c.frames.at(-1)!.tick;c.paused=true
        }
      }
    }
    this.draw()
  }
  draw(){
    const v=this.v,c=v.ctx,g=v.game,r=g.ref
    v.targets=[]
    const page=v.layer.page,part=this.segment()
    const time=part==='pregame'?v.layer.opening!:part==='interval'&&page==='game'?g.stopped:
      part==='replay'?(v.clip!.tick-v.clip!.frames[0].tick)/v.clip!.speed:v.layer.elapsed??0
    const halftime=winterStage(v)
    this.sound.broadcast(document.hidden?undefined:halftime?'drumline':part,(halftime?winterTime(v):time)/HZ)
    const live=!v.lesson&&(page==='game'&&v.layer.opening==null||page==='interval'||page==='result'||v.clip?.highlight)
    const watching=page==='crowd'&&!v.layer.paused
    this.sound.atmosphere(document.hidden?undefined:watching?crowdFrame(v.layer):live?frame(g):undefined)
    let call:string|undefined
    if(halftime){
      showWinterStage(v)
      area(v,-2,0,0,640,480)
    }else if(page==='interval'||part==='pregame'||part==='interval'){
      if(part==='pregame')openingShow(v,time)
      else breakShow(v,time*breakLength/(TIMING.periodSeconds*HZ))
      if(page==='interval')breakMenu(v)
      else area(v,-2,0,0,640,480)
    }else if(page==='replay'){
      drawReplay(v)
      if(part==='replay')replayWipe(v)
    }
    else if(page==='seasonSlots'||page==='seasonExtras'||page==='seasonSetup'||page==='seasonHub'||page==='seasonDraft'||page==='seasonStage'||page==='seasonTrade'||page==='seasonConfirm')drawSeasonMode(v)
    else if(roomScreen(v)){ /* Room menus own their hit areas. */ }
    else if(page==='paper')drawPaper(v)
    else if(page==='controls')guide(v)
    else if(page==='stats')stats(v)
    else if(page==='benWarning'){
      // Keep the lineup visible without exposing controls behind the dialog.
      const parent={...v,layer:v.stack.at(-2)!,targets:[]}
      if(parent.layer.page==='lineup')drawMenu(parent)
      else {gameView(parent);pauseMenu(parent)}
      benWarning(v)
    }
    else if(page==='rename'){
      drawMenu(v,'matchup')
      v.targets=[];nameScreen(v)
    } else if(page==='options'||page==='remap')drawMenu(v)
    else if(v.remoteSeat!=null){
      gameView(v,this.previous,this.accumulator)
      networkOverlay(v)
    } else if(['game','pause','quit','sub','throws','result'].includes(page)){
      gameView(v,this.previous,page==='game'?this.accumulator:1)
      if(page==='result')result(v)
      else if(page!=='game')pauseMenu(v)
      else if(!v.lesson&&v.prefs.broadcast&&!v.debug)call=onAir(v)
    } else {
      drawMenu(v)
    }
    if(v.now<v.tipUntil && page!=='roomSettings') tip(c,v.tip)
    c.canvas.dataset.newsPage=page==='news'?String(v.layer.newsPage??0):''
    c.canvas.dataset.court=page==='news'?'':page==='crowd'?cameras[v.layer.row][0]:page==='matchup'||page==='courts'||page==='tour'
      ?previewCourt(page==='matchup'?v.prefs.court:courtChoices[v.layer.row],teams[v.prefs.home],teams[v.prefs.away])
      :(v.clip?v.clip.frames[0].court:g.setup.court)??'mice'
    c.canvas.dataset.locked=String((page==='courts'||page==='tour')&&c.canvas.dataset.court==='winterdome'&&!v.seasons.winterdomeUnlocked)
    c.canvas.dataset.broadcast=part??''
    c.canvas.dataset.callout=call??''
    c.canvas.dataset.phase=r.phase
    c.canvas.dataset.score=r.score.join('-')
    c.canvas.dataset.status=r.status
    c.canvas.dataset.tick=String(g.tick)
    c.canvas.dataset.focus=String(v.layer.row)
    c.canvas.dataset.lesson=v.lesson?.result??''
    c.canvas.dataset.practice=String(v.lesson?g.practice:page==='lessons'?course[v.layer.row]:'')
    c.canvas.dataset.completed=String(v.tutorial.completed.size)
    c.canvas.dataset.timingHelp=String(v.tutorial.assist)
    c.canvas.dataset.green=String(!!v.lesson?.green)
    c.canvas.dataset.period=String(r.period)
    c.canvas.dataset.highlight=v.clip?.highlight?.title??''
    c.canvas.dataset.frame=v.clip?String(Math.round(v.clip.tick)):''
    c.canvas.dataset.replays=page==='chooser'&&!v.archive.loading?String(v.archive.games.length):''
    c.canvas.dataset.zoom=v.clip?.zoom?'on':'off'
    c.canvas.dataset.holder=String(g.ball.holder??'')
    c.canvas.dataset.tab=String(v.layer.tab)
    c.canvas.dataset.players=String(page==='matchup'?v.humans:g.setup.humans)
    c.canvas.dataset.lineup=r.active.join(',')
    c.canvas.dataset.controlled=g.controlled.join(',')
    const room=v.online.room
    c.canvas.dataset.multiplayer=page==='online'?formats[v.layer.tab]:room?.settings.mode??''
    c.canvas.dataset.seats=v.remoteSeat!=null?g.seats?.map(s=>s.connected?s.player:'cpu').join(',')??'':''
    c.canvas.dataset.room=room?.code??''
    c.canvas.dataset.network=v.online.reconnecting?'reconnecting':room?.phase??(v.online.connecting?'connecting':'')
    c.canvas.dataset.hosting=String(v.online.hosting)
    c.canvas.dataset.migrating=String(v.online.migrating)
    c.canvas.dataset.ping=String(v.online.ping??'')
    c.canvas.dataset.overtime=String(room?.settings.overtime??'')
    c.canvas.dataset.seat=String(v.online.member?.seat??'')
    c.canvas.dataset.members=String(room?.members.length??0)
    c.canvas.dataset.ready=String(room?.members.filter(m=>m.ready).length??0)
    c.canvas.dataset.rematch=String(room?.members.filter(m=>m.rematch).length??0)
    c.canvas.dataset.timeout=String(g.onlineTimeout??'')
    c.canvas.dataset.interval=String(g.onlineBreak??'')
    c.canvas.dataset.tactics=g.tactics.join(',')
    c.canvas.dataset.captain=String(!!room && v.remoteSeat!=null && canCoach(room,v.online.id,g))
    c.canvas.dataset.countdown=String(v.online.countdown)
    c.canvas.dataset.roomError=v.online.error
    c.canvas.dataset.teams=room?[room.settings.home,room.settings.away].join(','):''
    c.canvas.dataset.mode=r.config.mode
    c.canvas.dataset.clock=String(r.clock)
    c.canvas.dataset.call=r.penalty?.kind??''
    c.canvas.dataset.possession=String(r.possession)
    c.canvas.dataset.notice=g.noteUntil>g.tick?g.note:''
    c.canvas.dataset.finish=r.review?.shot?.action??''
  }
}
