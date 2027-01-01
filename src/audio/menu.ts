import { decay, fit, hz, limit, noise, rate, tau, wave } from './wave.ts'
import type { AudioData } from './wave.ts'
import type { Team } from '../shared.ts'
import { WINTER_BEAT } from '../preset.ts'
import { renderCrowd } from './crowd.ts'

// “Over the Fence” • an original 16-bar, 112.5 BPM tracker loop in E.
// Voices are short synthesized notes. Patterns mix into a seamless stereo
// buffer once, so no animation timer has to keep the drums on the beat.
const step=3200
const sin=Math.sin
type Voice='bass'|'keys'|'brass'|'lead'|'kick'|'snare'|'hat'|'open'|'clap'|'crash'|'tom'

function instrument(v:Voice,n:number) {
  const rnd=noise(55095+n)
  let low=0,last=0
  const hiss=()=>{
    const n=rnd()
    low+=.4*(n-low)
    const high=n-.76*last
    last=n
    return high*.85+(n-low)*.15
  }
  switch(v){
    case 'kick':
      return wave(.29,t=>{
        const phase=tau*(52*t+2.8*(1-decay(t,54)))
        return limit((sin(phase)+.16*sin(2*phase))*2.1*decay(t,15)+hiss()*.45*decay(t,260))
      })
    case 'snare':
      return wave(.22,t=>{
        const drum=sin(tau*(180*t+.57*(1-decay(t,100))))
        return drum*decay(t,30)*.56+(hiss()*.42+low*.7)*decay(t,16)
      })
    case 'clap':
      return wave(.16,t=>{
        const burst=t<.033?decay(t%.011,195):decay(t-.033,34)
        return (.69*hiss()+low)*burst
      })
    case 'hat':case 'open':case 'crash':
      return wave(v==='crash'?.83:v==='open'?.24:.075,t=>{
        const metal=.15*sin(tau*4792*t)+.11*sin(tau*6141*t)+.16*sin(tau*8270*t)
        return (hiss()*.65+metal)*decay(t,v==='crash'?5.6:v==='open'?17:58)
      })
    case 'tom':
      return wave(.23,t=>sin(tau*(hz(n)*t+.57*(1-decay(t,24))))*decay(t,16))
  }
  const f=hz(n)
  return wave(v==='keys'?.42:.78,t=>{
    const s=tau*f*t
    if(v==='bass'){
      const p=s+.30*(1-decay(t,110)),pluck=decay(t,20)
      return limit((sin(p+.83*sin(2*p)*pluck)+.33*sin(2*p)+.19*sin(3*p)+.13*hiss()*decay(t,80))*decay(t,3))
    }
    if(v==='brass'){
      const p=s-.33*(1-decay(t,28))+.04*sin(t*29)
      const body=sin(p)+.42*sin(2*p)+.31*sin(3*p)+.16*sin(4*p)
      return limit((body+.49*sin(s*1.009))*fit(t*105)*decay(t,3.8))
    }
    if(v==='keys'){
      const tine=sin(s+sin(s*3.01)*.83*decay(t,26))
      return (tine+.27*sin(s*2.007)+.18*sin(s*.998))*decay(t,12)
    }
    const wobble=sin(t*32)*fit((t-.12)*6)*.34
    const p=s+wobble-.41*(1-decay(t,55))
    return limit((sin(p+sin(p*2)*.57*decay(t,9))+.34*sin(p*1.004)+.23*sin(p*2.01))
      *fit(t*130)*decay(t,2.3))
  })
}

class Track {
  left:Float32Array
  right:Float32Array
  samples=new Map<string,Float32Array>()
  constructor(steps:number) {
    this.left=new Float32Array(step*steps);this.right=new Float32Array(this.left.length)
  }
  add(v:Voice,pos:number,n:number,duration:number,level:number,pan=0) {
    const key=v+n
    let sample=this.samples.get(key)
    if(!sample){sample=instrument(v,n);this.samples.set(key,sample)}
    const left=level*(1-Math.max(0,pan)),right=level*(1+Math.min(0,pan))
    const len=Math.min(Math.round(step*duration),sample.length)
    const offset=Math.round(pos*step),size=this.left.length
    for(let i=0;i<len;i++){
      const at=(offset+i)%size
      const value=sample[i]*fit((len-i)/275)
      this.left[at]+=value*left
      this.right[at]+=value*right
    }
  }
  finish(loop:boolean):AudioData {
    const {left,right}=this
    // Two short cross-channel reflections, wrapping only on the menu loop.
    const size=left.length,a=rate*.059|0,b=rate*.116|0
    const tailL=left.slice(-b),tailR=right.slice(-b)
    for(let i=size-1;i>=0;i--){
      const l=i>=b?left[i-b]:loop?tailL[i]:0
      const r=i>=a?right[i-a]:loop?tailR[b-a+i]:0
      const fade=loop?1:fit((size-i)/1900)
      left[i]=limit(left[i]+r*.135)*fade
      right[i]=limit(right[i]+l*.14)*fade
    }
    return [left,right]
  }
}

const chords=[
  [40,59,62,67,71], // Em7
  [45,61,64,67,71], // A9
  [43,59,62,67,69], // Gadd9
  [38,57,60,64,66], // D9
  [36,55,59,62,64], // Cmaj9
  [35,57,63,66,71], // B7
]
const progression=[0,1,0,3,0,1,2,5,4,3,0,1,4,3,0,5]
const hook=[
  [[0,64,1.3],[3,67,1.8],[6,71,3],[10,69,1.3],[12,67,2.5]],
  [[2,64,2.5],[5,66,.85],[6,67,2.5],[11,64,1.4],[14,61,1.5]],
  [[0,62,1.5],[2,64,3.75],[8,59,1.4],[11,62,2.3],[14,64,1.5]],
  [[2,66,1.8],[5,69,1.7],[9,67,1.5],[11,66,1.7],[13,62,1.55]],
]

export function renderMenu():AudioData {
  const track=new Track(16*16)
  for(let bar=0;bar<16;bar++){
    const start=bar*16,k=progression[bar],chord=chords[k],root=chord[0]
    const add=(v:Voice,at:number,key:number,len:number,level:number,pan=0)=>{
      track.add(v,start+at+(at%2===1?.067:0),key,len,level,pan)
    }
    const fill=bar%8===7,bridge=bar>=8&&bar<12
    const stop=fill?12:16
    for(const t of bar%2?[0,2,7,9,14]:[0,3,6,8,11])if(t<stop)add('kick',t,0,2,.69)
    for(const t of [4,12]){
      add('snare',t,0,2,.59,-.08);add('clap',t+.098,0,2,.28,.25)
    }
    if(bar%2===0)add('snare',15,0,.72,.13,.08)
    if(bar%4===0)add('crash',0,0,6,.16,-.32)
    for(let t=0;t<stop;t++){
      if(t%2===0){
        const open=(t===6&&bar%2===1)||t===14
        add(open?'open':'hat',t,0,open?1.9:.75,t%4===0?.13:.185,.29)
      }else if(t===3||t===7||t===15)add('hat',t,0,.63,.084,-.31)
    }
    if(fill){
      add('tom',12.5,51,1,.4,-.48);add('tom',13,47,1,.42,-.12)
      add('tom',14,43,1,.48,.23);add('tom',15,39,1,.53,.53)
    }
    const bass=bar%2===0?
      [[0,0,2.37],[3,12,.89],[5,7,.81],[6,0,1.8],[9,10,.87],[11,12,2.34],[14,7,1.2]]:
      [[0,0,1.58],[2,7,1.24],[6,12,.77],[7,0,1.5],[10,7,1.3],[13,0,2.2]]
    for(const [t,interval,len] of bass)if(t<stop)add('bass',t,root+interval,len,interval===0?.6:.465)
    const stabs=bridge?[0,6,10,14]:[2,5,10,14]
    for(const t of stabs)if(t<stop)for(let i=1;i<5;i++){
      add('keys',t,chord[i],bridge?2:1.1,bridge?.116:.084,i%2?-.55:.18)
    }
    if(bar<4||bar===12||bar===13){
      for(const [t,n,len] of hook[bar%4]){
        const key=bar===12&&n===69?67:bar===13&&n===61?62:n
        add('lead',t,key,len,.29,.13)
      }
    }else{
      for(const t of bar%2===0?[0,3,9]:[2,6,11])for(let i=1;i<5;i++){
        add('brass',t,chord[i],t===0?2.4:1.4,.12,i%2?.3:-.33)
      }
      if(bridge) {
        add('lead',1,chord[2]+12,3.5,.224,-.07)
        add('lead',8,chord[3],2.2,.204,.07)
        add('lead',11,chord[1],3,.22,.09)
      }
    }
  }
  return track.finish(true)
}

/** Three clipped calls, a two-tom answer, then the full downbeat. */
export function renderSting():AudioData {
  const track=new Track(12)
  for(const t of [0,1.5,3,6]){
    const end=t===6
    track.add('kick',t,0,2,.6)
    track.add('bass',t,end?40:35,end?4:1.15,.59)
    for(const note of chords[end?0:5].slice(1))track.add('brass',t,note,end?5:1.12,.23,note%2?.28:-.28)
  }
  track.add('snare',3,0,1.6,.42)
  track.add('tom',4,49,1.1,.45,-.35);track.add('tom',5,42,1.1,.48,.32)
  track.add('lead',6,76,4,.23);track.add('crash',6,0,5.7,.29,-.2)
  return track.finish(false)
}

// Home calls answer the E minor score chime in less than a second. Keep a
// separate arrangement for each vintage, even when a team changes its name.
type Hook=['brass'|'keys'|'lead'|'bass',number[],number[]]
const hooks:Record<Exclude<Team['logo'],'stallions'|'bobcats'>,Hook>={
  mice:       ['keys', [83,83,86,88], [0,.62,1.8,2.6]],
  mice25:     ['keys', [76,76,79,83], [0,.62,2,3.5]],
  kings:      ['brass',[67,71,74,79], [0,1.5,2.2,3]],
  titans:     ['brass',[52,59,64],    [0,1.6,3.4]],
  bdt:        ['lead', [71,67,71,76], [0,1,2.5,3.5]],
  fredholers: ['bass', [40,52,50,47], [0,1.5,2.4,3.5]],
  reapers:    ['brass',[64,62,59,52], [0,1,2,3.5]],
  jackracker: ['keys', [79,83,86,83], [0,1.5,2.5,3.5]],
  bobblers:   ['bass', [52,47,43,40], [0,1.5,2.5,3]],
  vatos:      ['brass',[71,76,79,78,76],[0,1.5,2,2.5,3.5]],
  sharks:     ['bass', [40,41,40,47], [0,1,2,3]],
  berries:    ['keys', [76,79,81,83], [0,1,2.5,3.5]],
  hoppers:    ['lead', [64,76,71,83], [0,.8,2.5,3.3]],
  kruck:      ['lead', [59,62,64],    [0,1.5,3]],
  scooters:   ['lead', [64,67,69,71,76],[0,.75,1.5,2.25,3]]
}
export function renderClub(id:Team['logo']):AudioData{
  if(id==='stallions')return renderBroadcast('replay')
  // A short burst of the existing applause for the woodland court.
  if(id==='bobcats')return renderCrowd('applause').map(channel=>{
    const clip=channel.subarray(0,Math.round(rate*.88))
    return clip.map((v,i)=>v*fit((clip.length-i-1)/(rate*.18)))
  })
  const track=new Track(7)
  const [voice,notes,beats]=hooks[id]
  notes.forEach((note,i)=>{
    const t=beats[i],length=(beats[i+1]??6.7)-t
    track.add(voice,t,note,length,.37,i%2?.25:-.25)
    if(id==='kings')track.add('brass',t,note-12,length,.25,-.22)
    if(id==='titans')track.add('brass',t+.91,note,Math.min(length,2),.14,.65)
  })
  if(id==='bobblers')for(let i=0;i<4;i++)track.add('tom',beats[i],54-i*5,1,.36)
  else track.add('kick',beats.at(-1)!,0,2,.36)
  return track.finish(false)
}

// Alternating sides answer the drum majors. The last eight counts
// double up with the sticks, with cymbal accents on the stage fountains.
function drumline():AudioData {
  const count=WINTER_BEAT*rate/step
  const track=new Track(24*count)
  const hit=(v:Voice,beat:number,level:number,pan=0,n=0)=>{
    track.add(v,beat*count,n,Math.min(7,(24-beat)*count),level,pan)
  }
  for(let i=0;i<24;i++){
    const side=i%4<2?-.42:.42
    hit('kick',i,i%2?.31:.58)
    hit('snare',i,i%2?.58:.31,side)
    if(i%4===3||i>=8&&i<22){
      hit('tom',i+.5,.38,-side,i%2?43:50)
      hit('snare',i+.75,.24,side)
    }
    if(i>=16&&i<23){
      hit('snare',i+.5,.46,-side)
      hit('snare',i+.25,.21,side)
      if(i%2)hit('kick',i+.5,.32)
    }
    if([2,10,16,17,20,23].includes(i))hit('crash',i,.3,-side)
  }
  return track.finish(false)
}

export type BroadcastCue='pregame'|'interval'|'victory'|'replay'|'drumline'
export function isBroadcastCue(s:string):s is BroadcastCue{
  return s==='pregame'||s==='interval'||s==='victory'||s==='replay'||s==='drumline'
}

// A short original theme in E minor. The second downbeat lines up with
// the wipe to the starters. The final horn answers it in E major.
export function renderBroadcast(cue:BroadcastCue):AudioData {
  if(cue==='drumline')return drumline()
  const opening=cue==='pregame',win=cue==='victory'
  const track=new Track(opening?37:win?24:cue==='interval'?21:3)
  const hit=(t:number,root:number,notes:number[],length:number,level:number)=>{
    track.add('bass',t,root,length,.54*level)
    track.add('kick',t,0,1.9,.48*level)
    for(const [i,n] of notes.entries())track.add('brass',t,n,length,.175*level,(i-1)*.32)
  }
  if(cue==='replay'){
    track.add('open',0,0,1.8,.24,-.55)
    track.add('keys',0,71,1,.4,-.36)
    track.add('keys',.52,76,1.5,.39,.48)
    track.add('tom',1,48,1.7,.42,.16)
    return track.finish(false)
  }
  const start=opening?0:win?1:2
  const pattern=win?[0,3,6,8,12,16]:opening?[0,3,6,10,14,17,20,24,27,30]:[0,3,6,10,13]
  const notes=win?[64,68,71,76,75,76]:opening?[64,67,71,69,74,71,67,69,71,76]:[71,67,64,62,64]
  const fanfare=[[40,59,64,68],[45,57,64,69],[35,59,63,66],[40,59,64,68]]
  for(const [i,at] of pattern.entries()){
    const pos=start+at,final=i===pattern.length-1,lead=notes[i]
    const [root,...parts]=win?fanfare[Math.max(0,i-2)]:chords[final?0:lead===69?1:lead===74||lead===62?3:0]
    const hold=final?5.6:i%3===2?2.6:1.5
    hit(pos,root,parts.slice(0,3),hold,opening||win?1:.73)
    track.add('lead',pos,lead,hold,win?.31:.23,.16)
    if(final||opening&&at===14)track.add('crash',pos,0,5,.23,-.3)
    if(!final){
      track.add('hat',pos+1,0,.48,.18,i%2?.33:-.33)
      if(i%2)track.add('clap',pos+1,0,1,.28,-.13)
    }
  }
  if(opening){
    for(const [i,key] of [55,50,45].entries())track.add('tom',11+i,key,1.4,.5,(i-1)*.5)
    for(const t of [4,12,18,26,29])track.add('snare',t,0,1.4,.37)
  }
  if(win){
    for(const [i,n] of [52,47,43].entries())track.add('tom',6+i*.45,n,1.3,.4,(i-1)*.46)
    for(let i=0;i<8;i++)track.add('snare',13+i*.49,0,.55,.12+i*.036,i%2?.3:-.3)
    track.add('brass',17,52,5.7,.27,-.31)
    for(const [i,n] of [76,80,83,88].entries())track.add('keys',17+i*.69,n,2.5,.21,(i-1.5)*.38)
  }
  return track.finish(false)
}
