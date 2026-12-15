import { createGame, command } from './game/flow.ts'
import { stepGame } from './game/step.ts'
import { Replay, featured } from './game/replay.ts'
import { HZ } from './preset.ts'
import type { Snapshot } from './shared.ts'
import { Controls } from './ui/input.ts'
import type { Nav } from './ui/input.ts'
import { loadPrefs, savePrefs } from './ui/settings.ts'
import type { Layer, Page, View } from './ui/view.ts'
import { drawReplay, gameView, positions, tip } from './ui/display.ts'
import type { Positions } from './ui/display.ts'
import { dim, shadow, P } from './ui/pixel.ts'

export function layer(page:Page,row=0,tab=0,note=''):Layer {
  return {page,row,tab,note}
}
export function startView(canvas:HTMLCanvasElement,cover:HTMLImageElement):View {
  const prefs=loadPrefs(),input=new Controls(prefs.bindings)
  const root=layer('game')
  return {ctx:canvas.getContext('2d',{alpha:false})!,cover,prefs,input,now:0,intro:0,humans:1,
    stack:[root],layer:root,targets:[],game:createGame(),tape:new Replay(),clip:null,debug:false,lesson:null,
    tip:'',tipUntil:0,names:[],editing:'',binding:false,lessonNames:[],lessonGoals:[]}
}

export class App {
  v:View
  last=0
  previous?:Positions
  accumulator=0
  constructor(canvas:HTMLCanvasElement,cover:HTMLImageElement){
    this.v=startView(canvas,cover)
    this.newGame()
  }
  pageChanged() {
    const v=this.v
    v.layer=v.stack.at(-1)!
    v.input.clear();v.targets=[]
    this.previous=undefined;this.accumulator=0
    v.ctx.canvas.dataset.screen=v.layer.page
    document.getElementById('state')!.textContent='Dooramp 95 • '+v.layer.page
  }
  go(page:Page,row=0,tab=0,note='') {this.v.stack.push(layer(page,row,tab,note));this.pageChanged()}
  root(page:Page) {this.v.stack=[layer(page)];this.pageChanged()}
  back() {
    if(this.v.stack.length>1) this.v.stack.pop()
    if(this.v.layer.page==='replay') this.v.clip=null
    this.pageChanged()
  }
  notify(text:string,duration=1850){this.v.tip=text;this.v.tipUntil=this.v.now+duration}
  persist() {
    if(!savePrefs(this.v.prefs)) this.notify('OPTIONS KEPT FOR THIS SESSION')
  }
  newGame(){
    const v=this.v,{config,home,away,labels}=v.prefs
    v.game=createGame({config,home,away,labels,humans:v.humans,seed:1995})
    v.lesson=null;v.tape.reset();v.tape.record(v.game)
    this.root('game')
  }
  clip(frames:Snapshot[],name:string,repeat=false,pauseAt?:number){
    if(frames.length<3){this.notify('PLAY A FEW SECONDS FIRST');return}
    const v=this.v
    v.clip={frames:frames.slice(),tick:pauseAt??frames[0].tick,speed:.5,paused:pauseAt!=null,name,
      repeat,classic:repeat?false:v.game.ref.config.mode==='classic',bricks:repeat?false:v.game.ref.config.bricks}
    this.go('replay')
  }
  showFeature(bar:boolean){
    const {frames}=featured(bar)
    this.clip(frames,bar?'BAR REBOUND':'CLEAN HEADER',true)
  }
  nav(key:Nav){
    const v=this.v, {layer:l,clip}=v
    if(l.page==='game'){
      if(key==='back' || key==='start') this.go('pause')
      if(key==='view') this.clip(v.tape.available(),'INSTANT REPLAY')
      return
    }
    if(l.page==='replay' && clip){
      const from=clip.frames[0].tick,to=clip.frames.at(-1)!.tick
      if(key==='back'||key==='start'||key==='view') this.back()
      if(key==='ok') {if(clip.tick>=to) clip.tick=from;clip.paused=!clip.paused}
      if(key==='left'||key==='right'){clip.paused=true;clip.tick=Math.min(to,Math.max(from,Math.round(clip.tick)+(key==='left'?-2:2)))}
      if(key==='up'||key==='down'){clip.speed=Math.min(2,Math.max(.25,clip.speed*(key==='up'?2:.5)))}
      return
    }
    if(l.page==='pause' && key==='extra') this.newGame()
    else if(l.page==='pause' && key==='view') this.clip(v.tape.available(),'INSTANT REPLAY')
    else if(['ok','back','start'].includes(key)) this.back()
  }
  key(code:string,nav:Nav|undefined,raw:string){
    const v=this.v
    if(code==='KeyF'){this.fullscreen();return}
    if(code==='KeyM'){
      v.prefs.mute=!v.prefs.mute;this.persist()
      this.notify(v.prefs.mute?'SOUND OFF':'SOUND ON');return
    }
    if(v.layer.page==='game'){
      if(code==='KeyH'){v.prefs.training=!v.prefs.training;this.persist();return}
      if(code==='F3'){v.debug=!v.debug;return}
      if(code==='KeyR'){this.nav('view');return}
      if(code==='KeyJ' && v.game.ref.penalty){command(v.game,{kind:'decline'});return}
      if(code==='Enter' && v.game.ref.phase==='final'){this.newGame();return}
      if(code==='Enter' && command(v.game,{kind:'next'})) return
      if(code!=='KeyP' && code!=='Escape') return
    }
    if(nav) this.nav(nav)
  }
  fullscreen() {
    const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
    action?.catch(()=>this.notify('FULLSCREEN UNAVAILABLE'))
  }
  pauseOnLoss(text:string){
    if(this.v.layer.page==='game' && this.v.game.ref.phase!=='final') {this.go('pause');this.notify(text,4000)}
    this.v.input.blur()
  }
  tick(){
    const v=this.v,g=v.game
    const inputs=v.input.sample(g.setup.humans)
    this.previous=positions(g)
    stepGame(g,inputs)
    v.tape.record(g)
  }
  update(now:number){
    const v=this.v,dt=Math.min(.12,Math.max(0,(now-(this.last||now))/1000))
    v.now=now;this.last=now
    v.input.poll((key)=>{if(key) this.nav(key)},()=>this.pauseOnLoss('GAMEPAD DISCONNECTED'))
    if(v.layer.page==='game'){
      this.accumulator+=dt*HZ
      while(this.accumulator+1e-7>=1 && v.layer.page==='game'){
        this.accumulator-=1
        this.tick()
      }
    } else if(v.layer.page==='replay' && v.clip && !v.clip.paused){
      const c=v.clip
      c.tick+=dt*HZ*c.speed
      if(c.tick>=c.frames.at(-1)!.tick){
        if(c.repeat) c.tick=c.frames[0].tick
        else {c.tick=c.frames.at(-1)!.tick;c.paused=true}
      }
    }
    this.draw()
  }
  draw(){
    const v=this.v,c=v.ctx,g=v.game,r=g.ref
    v.targets=[]
    if(v.layer.page==='replay') drawReplay(v)
    else {
      gameView(v,this.previous,this.accumulator)
      if(v.layer.page==='pause'){
        dim(c);shadow(c,'PAUSED',320,193,4,P.yellow,'center',540,true,true)
        shadow(c,'ESC RESUME    E RESTART',320,248,2,P.white,'center')
      }
    }
    if(v.now<v.tipUntil) tip(c,v.tip)
    c.canvas.dataset.phase=r.phase
    c.canvas.dataset.score=r.score.join('-')
    c.canvas.dataset.status=r.status
    c.canvas.dataset.tick=String(g.tick)
  }
}
