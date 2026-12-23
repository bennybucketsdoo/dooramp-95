import type { Contact, RuleEvent, Snapshot } from '../shared.ts'
import type { Court } from '../courts.ts'
import { COURT, HZ } from '../preset.ts'
import { crowdState } from '../game/atmosphere.ts'
import { renderCrowd } from './crowd.ts'
import type { CrowdClip } from './crowd.ts'
import { renderEffect } from './effects.ts'
import type { Effect } from './effects.ts'
import type { BroadcastCue } from './menu.ts'
import { isBroadcastCue, renderBroadcast, renderClub, renderMenu, renderSting } from './menu.ts'
import { isVenue, renderVenue } from './venues.ts'
import type { Venue } from './venues.ts'
import { fit, rate } from './wave.ts'
import type { AudioData } from './wave.ts'

type Cue='spark'|'sting'|'move'|'confirm'|'back'|'buzzer'|'whistle'|'score'|'mat'|'paper'
type Clip=Effect|'sting'|'menu'|Venue|BroadcastCue

/** The menu loop and title music have their own bus. Nothing opens an audio
 * device until a key, pointer or controller gesture calls unlock(). */
export class Sound {
  private ctx?:AudioContext
  private musicBus?:GainNode
  private fxBus?:GainNode
  private courtBus?:GainNode
  private music=.55
  private sfx=.8
  private ambience=.6
  private venue?:Venue
  private loop?:AudioBufferSourceNode
  private reaction?:AudioBufferSourceNode
  private live=false
  private match?:{teams:Snapshot['teams'];court?:Court;tick:number;points:number;heard?:string}
  private audience?:AudioBufferSourceNode
  private rally?:{source:AudioBufferSourceNode;gain:GainNode;level:number}
  private club?:AudioBufferSourceNode
  private chime?:AudioBufferSourceNode
  private muted=false
  private inMenu=false
  private pendingSting=false
  private ended=false
  private segment?:BroadcastCue
  private theme?:AudioBufferSourceNode
  private track?:AudioBufferSourceNode
  private sting?:AudioBufferSourceNode
  private effects=new Set<AudioBufferSourceNode>()
  private buffers=new Map<string,AudioBuffer>()
  private last=new Map<Effect,number>()

  unlock() {
    if(this.ended||typeof AudioContext==='undefined')return
    if(!this.ctx){
      let ctx:AudioContext
      try{ctx=new AudioContext({latencyHint:'interactive'})}
      catch{return} // a disabled output device must not prevent play
      this.ctx=ctx
      this.musicBus=ctx.createGain();this.fxBus=ctx.createGain()
      this.courtBus=ctx.createGain()
      const master=ctx.createDynamicsCompressor()
      master.threshold.value=-6;master.knee.value=5;master.ratio.value=4
      master.attack.value=.003;master.release.value=.14
      this.musicBus.connect(master);this.fxBus.connect(master);this.courtBus.connect(master)
      master.connect(ctx.destination)
      this.volumes()
    }
    if(this.ctx.state!=='running') {
      void this.ctx.resume().then(()=>this.sync()).catch(()=>{})
    }else this.sync()
  }

  set(music:number,sfx:number,muted:boolean) {
    this.music=Number.isFinite(music)?fit(music):0
    this.sfx=Number.isFinite(sfx)?fit(sfx):0
    this.muted=muted
    this.volumes()
    this.sync()
  }

  private volumes() {
    if(!this.ctx||!this.musicBus||!this.fxBus||!this.courtBus)return
    const now=this.ctx.currentTime
    const set=(gain:AudioParam,n:number)=>{
      // A browser may suspend an unconnected bus and leave its last scheduled
      // value frozen. Clear that ramp and write zero even on an inactive bus.
      gain.cancelScheduledValues(0)
      if(this.muted||n===0)gain.value=0
      else gain.setTargetAtTime(n,now,.009)
    }
    set(this.musicBus.gain,this.music*.69);set(this.fxBus.gain,this.sfx*.82)
    set(this.courtBus.gain,this.ambience)
    if(this.muted||!this.sfx)this.stopEffects()
    if(this.muted||!this.ambience)this.stopAudience()
    if(this.muted||!this.music)this.stopClub()
  }

  menu(active:boolean) {
    this.inMenu=active
    if(active){this.pendingSting=false;this.atmosphere()}
    this.sync()
  }

  // Called on every frame, including transitions. Passing undefined on a
  // pause or a screen without a court also cancels any trailing splash.
  court(id:Court|undefined,level=.6) {
    if(this.ended)return
    const next=isVenue(id)?id:undefined
    const volume=Number.isFinite(level)?fit(level):0
    if(next===this.venue&&volume===this.ambience)return
    if(this.venue!==next)this.stopCourt()
    this.venue=next
    if(this.ambience!==volume){
      this.ambience=volume
      this.volumes()
    }
    this.syncCourt()
  }

  private stopCourt(){
    this.loop?.stop();this.loop=undefined
    this.reaction?.stop();this.reaction=undefined
  }

  private stopAudience(){
    this.audience?.stop();this.audience=undefined
    this.rally?.source.stop();this.rally=undefined
  }

  private stopClub(){
    this.club?.stop();this.club=undefined
  }

  private stopScore(){
    this.chime?.stop();this.chime=undefined
    this.stopClub()
    this.reaction?.stop();this.reaction=undefined
  }

  private pressure(level:number){
    if(!level||!this.ambience||!this.courtBus){
      this.rally?.source.stop();this.rally=undefined
      return
    }
    const ctx=this.ctx!
    if(!this.rally){
      const source=this.bufferSource('chant',()=>renderCrowd('chant'))
      const gain=ctx.createGain()
      gain.gain.value=0
      source.loop=true
      source.connect(gain);gain.connect(this.courtBus);source.start()
      this.rally={source,gain,level:0}
    }
    // Let the chant swell smoothly under the play without scheduling
    // another ramp every animation frame, or on a frozen replay frame.
    if(Math.abs(this.rally.level-level)>.025){
      this.rally.level=level
      this.rally.gain.gain.setTargetAtTime(level*1.38,ctx.currentTime,.18)
    }
  }

  // Live frames and automatic highlights share one journal. Pausing cuts
  // the sound but remembers which play was heard, even after a review.
  atmosphere(s?:Snapshot){
    if(!s||this.ended||this.inMenu){
      if(this.live){this.stopAudience();this.stopScore()}
      this.live=false
      return
    }
    this.live=true
    const points=s.score[0]+s.score[1]
    if(!this.match||this.match.teams!==s.teams||this.match.court!==s.court||s.tick<this.match.tick){
      this.stopAudience()
      this.stopScore()
      this.match={teams:s.teams,court:s.court,tick:s.tick,points}
    }
    const match=this.match,c=crowdState(s)
    if(points<match.points){this.stopScore();this.stopAudience()}
    match.tick=s.tick;match.points=points
    const key=c.kind==='idle'?undefined:c.kind==='win'?'win':
      c.kind+':'+(s.tick-c.age)+':'+c.team+':'+c.overturned
    const fresh=key!==undefined&&key!==match.heard
    if(fresh)match.heard=key
    const ctx=this.ctx
    if(!ctx||ctx.state!=='running'||this.muted)return
    this.pressure(c.tension)
    if(!fresh)return
    if(c.kind==='review'||c.kind==='win')this.stopScore()
    else if(c.kind==='score')this.stopClub()
    this.audience?.stop();this.audience=undefined
    if(c.age>HZ/4)return
    const call=c.kind==='call'||c.kind==='review'
    if(this.courtBus&&this.ambience){
      const clip:CrowdClip=call?'gasp':c.big||c.kind==='steal'?'roar':'applause'
      const source=this.bufferSource(clip,()=>renderCrowd(clip)),gain=ctx.createGain()
      // Keep whistles distinct and leave room for the scoring and
      // championship music when a roar and a theme begin together.
      const music=this.music>0&&(this.theme||c.kind==='score'&&c.team===0)
      gain.gain.value=c.level*(call?1.45:music?1.52:1.82)
      source.playbackRate.value=c.kind==='steal'?1.18:c.kind==='win'?.86:1
      source.connect(gain);gain.connect(this.courtBus)
      source.onended=()=>{if(this.audience===source)this.audience=undefined}
      this.audience=source;source.start()
    }
    if(c.kind==='score'&&c.team===0&&this.musicBus&&this.music){
      const logo=s.teams[0].logo
      const source=this.bufferSource('club:'+logo,()=>renderClub(logo))
      this.club=source
      source.connect(this.musicBus)
      source.onended=()=>{if(this.club===source)this.club=undefined}
      source.start(ctx.currentTime+.22)
    }
  }

  private syncCourt(){
    if(!this.venue||!this.ambience||this.inMenu||this.muted||this.ended||
        this.ctx?.state!=='running'||!this.courtBus){
      this.stopCourt()
      return
    }
    if(this.loop)return
    this.loop=this.source(this.venue)
    this.loop.loop=true
    this.loop.connect(this.courtBus)
    this.loop.start()
  }

  private sync() {
    this.syncCourt()
    const silent=this.muted||!this.music||this.ended
    if(silent)this.pendingSting=false
    if(this.inMenu||silent)this.broadcast()
    if(!this.inMenu||silent){this.track?.stop();this.track=undefined}
    if(this.inMenu||silent){this.sting?.stop();this.sting=undefined}
    if(silent||this.ctx?.state!=='running'||!this.musicBus)return
    if(this.inMenu&&!this.track){
      const track=this.source('menu')
      track.loop=true;track.connect(this.musicBus)
      track.start();this.track=track
    }else if(this.pendingSting&&!this.inMenu){
      const sting=this.source('sting')
      this.sting?.stop()
      this.sting=sting;this.pendingSting=false
      sting.onended=()=>{if(this.sting===sting)this.sting=undefined}
      sting.connect(this.musicBus);sting.start()
    }
  }

  // Only start a cue on a segment change. A completed sting must never
  // loop during a long result screen or bleed into the following play.
  broadcast(name?:BroadcastCue,offset=0){
    const ctx=this.ctx,bus=this.musicBus
    if(!ctx||!bus||ctx.state!=='running'||this.muted||!this.music||this.ended||this.inMenu)
      name=undefined
    if(this.segment===name)return
    this.theme?.stop();this.theme=undefined
    this.segment=name
    if(!name||!ctx||!bus)return
    this.sting?.stop();this.pendingSting=false
    const theme=this.source(name)
    if(offset>=theme.buffer!.duration)return
    theme.connect(bus)
    theme.onended=()=>{if(this.theme===theme)this.theme=undefined}
    theme.start(0,Math.max(0,offset));this.theme=theme
  }

  private source(name:Clip,point=false) {
    const key=point?'point:'+name:name
    return this.bufferSource(key,()=>isVenue(name)?renderVenue(name,point):isBroadcastCue(name)?renderBroadcast(name):
      name==='menu'?renderMenu():name==='sting'?renderSting():renderEffect(name))
  }

  private bufferSource(key:string,render:()=>AudioData) {
    const ctx=this.ctx!
    let buffer=this.buffers.get(key)
    if(!buffer){
      const pcm=render()
      buffer=ctx.createBuffer(pcm.length,pcm[0].length,rate)
      for(let ch=0;ch<pcm.length;ch++){
        const data=pcm[ch]
        let peak=1
        for(const v of data)peak=Math.max(peak,Math.abs(v))
        if(peak>1)for(let i=0;i<data.length;i++)data[i]/=peak
        buffer.getChannelData(ch).set(data)
      }
      this.buffers.set(key,buffer)
    }
    const node=ctx.createBufferSource()
    node.buffer=buffer
    return node
  }

  private fx(name:Effect,level:number,pitch=1,pan=0,delay=0) {
    const ctx=this.ctx
    if(!ctx||ctx.state!=='running'||!this.fxBus||this.ended||this.muted||this.sfx<=0)return
    const now=ctx.currentTime
    // Four simultaneous landings should produce one weighty chord, not
    // four copies of the same transient. Cap the short voices during scrubs.
    if(now-(this.last.get(name)??-1)<.021||this.effects.size>=28)return
    this.last.set(name,now)
    const source=this.source(name),gain=ctx.createGain()
    source.playbackRate.value=pitch
    gain.gain.value=level;source.connect(gain)
    if(pan&&ctx.createStereoPanner){
      const stereo=ctx.createStereoPanner()
      stereo.pan.value=pan;gain.connect(stereo);stereo.connect(this.fxBus)
    }else gain.connect(this.fxBus)
    this.effects.add(source)
    source.onended=()=>{
      this.effects.delete(source)
      if(this.chime===source)this.chime=undefined
    }
    source.start(ctx.currentTime+delay)
    return source
  }

  cue(name:Cue) {
    if(this.ended)return
    if(name==='sting'){
      this.pendingSting=!this.muted&&this.music>0&&!this.inMenu
      this.sync()
      return
    }
    if(name==='score'){
      if(this.venue&&this.loop&&this.courtBus&&this.ctx?.state==='running'){
        this.reaction?.stop()
        const reaction=this.source(this.venue,true)
        this.reaction=reaction
        reaction.connect(this.courtBus)
        reaction.onended=()=>{if(this.reaction===reaction)this.reaction=undefined}
        reaction.start()
      }
      this.chime=this.fx('score',this.live?.52:.83)
      // Practice and manual replays have no live journal driving the stands.
      if(!this.live&&this.ambience)this.fx('crowd',this.ambience,1,0,.14)
    }else this.fx(name,name==='whistle'?.61:name==='buzzer'?.67:.75)
  }

  play(contacts:Contact[],events:RuleEvent[]) {
    if(this.ended||this.muted||(!this.sfx&&!this.loop)||this.ctx?.state!=='running')return
    for(const e of contacts) {
      const pan=Math.max(-.62,Math.min(.62,(e.p.x*COURT.cos+e.p.y*COURT.sin)*.064))
      const pitch=.95+((e.tick+13*(e.player??0))%15)*.007
      const force=.32+.68*fit(Math.abs(e.before.z)/12)
      switch(e.kind){
        case 'land':
          if(e.surface==='mat'||e.surface==='springs')this.fx('mat',.51*force,pitch,pan)
          else this.fx('shoe',.54*force,pitch,pan)
          break
        case 'launch':
          if(e.surface==='ground')this.fx('shoe',.32,pitch,pan)
          else this.fx('spring',e.action==='pump'?.40:.15,pitch,pan)
          break
        case 'catch': this.fx('hand',.67,pitch,pan);break
        case 'release': this.fx(e.part==='hands'?'hand':'kick',.39,pitch*1.12,pan);break
        case 'touch':
          if(e.part==='hands')this.fx('hand',.83,pitch,pan)
          else if(e.part==='head')this.fx('head',.81,pitch,pan)
          else this.fx('kick',.73,pitch*(e.part==='knee'?.88:1.05),pan)
          break
        case 'bounce':
          if(e.surface==='bar'||e.surface==='dome'){
            this.fx('bar',e.surface==='bar'?.85:.55,e.surface==='bar'?1:.78,pan)
            if(e.surface==='bar')this.fx('towel',.72,pitch,pan,.037)
          }else if(e.surface==='wall'){
            const strength=fit(Math.hypot(e.before.x-e.after.x,e.before.y-e.after.y,e.before.z-e.after.z)/32)
            if(strength>.04)this.fx('bounce',.72*strength,pitch*.68,pan)
          }else if(e.surface==='springs'||e.surface==='ring'){
            this.fx('spring',.72,pitch*.88,pan)
          }else if(Math.abs(e.before.z)>.75){
            this.fx('bounce',force*.75,pitch*(e.surface==='mat'?1:.83),pan)
          }
          break
        case 'goal':this.fx('towel',.9,pitch,pan);break
        case 'collision':if(e.action==='pump')this.fx('spring',.6,.68,pan);break
      }
    }
    if(events.some(e=>e.kind==='score'))this.cue('score')
    if(events.some(e=>e.kind==='period'||e.kind==='final'))this.cue('buzzer')
    else if(events.some(e=>e.kind==='penalty'||e.kind==='call'||e.kind==='timeout'))this.cue('whistle')
  }

  private stopEffects() {
    for(const source of this.effects)source.stop()
    this.effects.clear();this.last.clear()
  }

  destroy() {
    if(this.ended)return
    this.ended=true;this.pendingSting=false
    this.atmosphere()
    this.stopEffects();this.sync();this.buffers.clear()
    if(this.ctx)void this.ctx.close().catch(()=>{})
    this.ctx=undefined
  }
}
