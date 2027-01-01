import { decay, fit, hz, noise, rate, tau, wave } from './wave.ts'
import { renderCrowd } from './crowd.ts'
import type { AudioData } from './wave.ts'

export type Venue='river'|'mill'|'christmas'|'vatos'|'titans'|'graveyard'|'alley'|'sharks'|'farm'|'junkyard'|'winterdome'
export function isVenue(name?:string):name is Venue {
  return name==='river'||name==='mill'||name==='christmas'||name==='vatos'||
    name==='titans'||name==='graveyard'||name==='alley'||name==='sharks'||name==='farm'||name==='junkyard'||name==='winterdome'
}

const sin=Math.sin

// Two differently filtered noise bands give each location a continuous
// background. Complete cycles of the slow swells fit the eight-second loop.
function air(court:Venue,seed:number) {
  const rnd=noise(seed)
  const [fast,slow,level]={
    river:[.38,.042,.093],mill:[.056,.013,.158],
    christmas:[.17,.027,.076],vatos:[.098,.023,.098],
    titans:[.17,.012,.09],graveyard:[.082,.014,.11],
    alley:[.15,.046,.098],sharks:[.048,.006,.15],
    winterdome:[.17,.04,.087],
    farm:[.09,.025,.087],junkyard:[.095,.038,.11],
  }[court]
  let a=0,b=0
  return wave(8,t=>{
    const v=rnd(),phase=t*tau/8
    a+=fast*(v-a);b+=slow*(v-b)
    const swell=.81+.21*sin(phase+seed)+.16*sin(phase*3)
    return (a-b*.66)*level*swell
  })
}

/** The loop and its matching celebration are built separately and cached
 * by Sound. No frame timer or gameplay random state drives playback. */
export function renderVenue(court:Venue,point=false):AudioData {
  const channel=(seed:number)=>point?new Float32Array(rate):air(court,seed)
  const left=channel(703),right=channel(327)
  const rnd=noise(point?5413:7282)
  const add=(at:number,sample:Float32Array,level:number,pan=0)=>{
    const offset=Math.round(at*rate)
    const l=level*(1-Math.max(0,pan)),r=level*(1+Math.min(0,pan))
    const length=Math.min(sample.length,left.length-offset)
    for(let i=0;i<length;i++){
      // Leave the loop boundary silent, even for a long room reflection.
      const value=sample[i]*fit((left.length-offset-i-1)/110)
      left[offset+i]+=value*l
      right[offset+i]+=value*r
    }
  }
  // A struck object has a short noisy attack and two resonant modes.
  const strike=(pitch:number,ratio:number,fall:number)=>wave(Math.min(.72,7/fall),t=>{
    const phase=tau*pitch*t
    return (sin(phase)+.46*sin(phase*ratio))*decay(t,fall)+.45*rnd()*decay(t,125)
  })
  // A soft pitch glide and a filtered noise burst. Smooth both ends so
  // overlapping sounds can fade away independently, including in stereo.
  const glide=(secs:number,from:number,to:number,wobble=0)=>wave(secs,t=>{
    const u=t/secs,phase=tau*t*(from+(to-from)*u*.5)+wobble*sin(t*24)
    return sin(phase)*sin(Math.PI*u)
  })
  const gust=(secs:number,cutoff:number,flutter=0)=>{
    let v=0
    return wave(secs,t=>{
      v+=cutoff*(rnd()-v)
      return v*sin(Math.PI*t/secs)*(.8+.2*sin(t*flutter))
    })
  }

  if(court==='winterdome'){
    // Distant claps in opposite sections. After a basket the cheer
    // reflects off the far end of the bowl.
    const [near,far]=renderCrowd(point?'roar':'applause')
    if(point){
      add(0,near,.58,-.69)
      add(.036,far,.58,.69)
      add(.17,near,.22,.63)
      add(.23,far,.22,-.63)
    }else{
      add(1.43,near,.26,.65)
      add(1.6,far,.1,-.35)
      add(5.38,far,.22,-.77)
      add(5.54,near,.11,.4)
    }
  }else if(court==='titans'){
    // Gusts of mountain wind. Dry pops from the campfire
    // use a much faster attack than the deep gust released on a score.
    if(point){
      add(.012,gust(.72,.13,31),.41)
      add(.04,strike(110,1.31,16),.099)
    }else{
      add(.62,glide(3.2,256,217,1.8),.009,.33)
      add(4.54,gust(2.84,.036,9),.12,-.32)
    }
    for(let i=0;i<(point?21:65);i++){
      const at=point?.03+Math.abs(rnd())*.74:3.96+3.94*rnd()
      const pop=strike(470+290*rnd(),1.96,97+rnd()*24)
      const volume=point?.064:.018+.009*rnd()
      add(at,pop,volume,.46*rnd()-.27)
      add(at+.007,gust(.038,.54),volume*.87,.31)
    }
  }else if(court==='graveyard'){
    // Wind through the iron gate and distant wingbeats. A low toll with
    // detuned upper partials carries across the yard after a goal.
    if(point){
      add(.027,strike(196,2.39,4.7),.122,-.21)
      add(.059,strike(197.8,3.1,5.7),.064,.29)
      add(.186,strike(394,1.51,7.7),.059,.47)
    }else{
      add(.27,glide(4.51,182,142,.82),.013,-.4)
      add(3.58,glide(3.9,294,332,1.11),.01,.51)
    }
    for(let i=0;i<8;i++){
      const at=(point?.08:2.51)+i*.088
      add(at,gust(.106,.43,38),point?.077:.034,.72-i*.18)
      if(i===1||i===4)add(at,glide(.092,1930,1420),point?.033:.012,.46)
    }
  }else if(court==='alley'){
    // A slow ball rolls down the lane. Each wooden pin makes a first
    // contact, then clatters more quietly on the boards as it falls.
    if(!point){
      add(.61,strike(107,1.77,28),.051,-.38)
      add(.63,gust(2.31,.043,106),.182,-.29)
      add(.63,glide(2.31,68,59,.49),.016,-.11)
    }
    const start=point?.026:2.62
    add(start,strike(131,2.17,24),point?.125:.052,-.1)
    for(let j=0;j<10;j++){
      const t=start+j*j*.0036+.013,pan=rnd()*.61
      const hit=strike(518+rnd()*174,1.79,27+8*rnd())
      const level=(point?.111:.033)*(1-j*.041)
      add(t,hit,level,pan)
      add(t+.194+.079*rnd(),hit,level*.57,-pan)
      add(t+.363+.071*rnd(),hit,level*.31,.23)
    }
    if(!point)add(4.16,gust(1.66,.11,62),.087,.58)
  }else if(court==='sharks'){
    // Deep-water swells, bubbles rising through the tank and an echoing
    // sonar ping that gets closer on a point.
    if(point)add(.016,gust(.66,.078,7),.36,.19)
    else add(.62,glide(6.55,89,62,.48),.015)
    const ping=wave(.63,t=>sin(tau*769*t)*fit(145*t)*decay(t,7))
    const start=point?.043:3.34
    for(let j=0;j<3;j++)add(start+j*.154,ping,(point?.136:.029)*.45**j,j%2?.33:-.27)
    for(let j=0;j<(point?21:34);j++){
      const at=(1+rnd())*(point?.41:3.83)
      const base=391+rnd()*139
      add(at,glide(.069,base,base*1.55),point?.052:.019,.76*rnd())
    }
  }else if(court==='farm'){
    // A far-off tractor with a softly pulsing engine underneath bird calls.
    if(!point){
      add(.48,gust(4.77,.038,81),.12,.61)
      add(.53,glide(4.69,83,72,.59),.014,.38)
    }
    for(const [at,pitch] of [[.028,1220],[.128,1410],[.27,1110],[.39,1410],[.5,1690]]){
      const call=glide(.129,pitch,pitch*1.28,2.41)
      add((point?0:1.6)+at,call,point?.079:.019,-.24)
      add((point?.23:5.45)+at,call,point?.049:.015,.5)
    }
    if(point)add(.044,gust(.55,.2,23),.27,.06)
  }else if(court==='junkyard'){
    // Electric winch, then a magnet clanging against a car roof. Short
    // arcs of high-passed static follow the sparks from the crane.
    if(point){
      add(.029,strike(131,1.64,12),.126,-.27)
      add(.055,strike(571,2.49,9),.088,.14)
      add(.15,strike(284,2.51,13),.069,.39)
    }else{
      add(.8,glide(2.66,115,149,1.01),.012,-.37)
      for(let i=0;i<11;i++)add(1+i*.178,strike(718+i*14,1.57,52),.022,-.28)
      add(4.77,strike(184,2.68,14),.047,.32)
    }
    for(let i=0;i<(point?42:16);i++){
      const t=(point?.1:4.8)+i*.014
      let prev=0
      const spark=wave(.036,t=>{
        const v=rnd(),out=(v-prev)*decay(t,81)
        prev=v
        return out
      })
      add(t,spark,point?.052:.021,rnd()*.58)
    }
  }else if(court==='river'){
    // The current and the little pops of trapped air sit to the left,
    // behind the fans. A point sends two splashes across the surface.
    if(point)for(const at of [.035,.22]){
      let low=0
      add(at,wave(.57,t=>{
        low+=.45*(rnd()-low)
        return low*fit(t*36)*decay(t,7)
      }),.43,at===.035?-.35:.2)
    }
    for(let i=0;i<(point?34:72);i++){
      const base=630+rnd()*343
      const bubble=wave(.075,t=>sin(tau*base*t*(1+t*3))*decay(t,72))
      add((1+rnd())*(point?.42:3.93),bubble,(point?.082:.034)*(1+rnd()*.52),rnd()*.43-.22)
    }
  }else if(court==='mill'){
    // A timber joint flexes, followed by the irregular clink of chain links.
    if(point)add(.026,strike(99,2.81,16),.145)
    else for(const at of [1.12,5.8]){
      add(at,wave(1.1,t=>{
        const phase=tau*(146*t+17*t*t)+.31*sin(t*53)
        return sin(phase+.51*sin(phase*2))*fit(t*4)*fit((1.1-t)*2)*(.53+.27*sin(t*34)+.2*rnd())
      }),.053,at<2?.5:-.4)
    }
    for(let j=0;j<(point?9:5);j++){
      const t=point?.045+j*.058+rnd()*.016:2.1+j*1.19+rnd()*.28
      const clip=strike(780+rnd()*370,2.64,17+5*rnd())
      const level=point?.108-j*.007:.027
      add(t,clip,level,rnd()*.56)
      add(t+.062,clip,.28*level,-.36)
    }
  }else if(court==='christmas'){
    // Soft intermittent sleigh bells. Their partials intentionally sit
    // above the three-note scoring chime so the two remain distinct.
    const notes=point?[88,95,100,107]:[88,95,100,95,88,95]
    const when=point?[.06,.13,.19,.26]:[.96,1.13,1.27,5.21,5.48,5.63]
    notes.forEach((n,i)=>{
      add(when[i],strike(hz(n),2.023,11),point?.087:.027,i%2?.43:-.4)
      add(when[i]+.022,strike(hz(n)*1.012,2.48,22),point?.038:.013,i%2?-.26:.28)
    })
  }else if(point){
    // A pair of impacts shakes the chain-link fence behind El Patio.
    for(const start of [.022,.24]){
      add(start,strike(162,1.53,32),.128)
      for(let i=0;i<14;i++){
        const ring=strike(1510+820*rnd(),1.845,65+rnd()*19)
        add(start+.012+i*.015,ring,.076*(1-i/16),rnd()*.68)
      }
    }
  }else{
    // A distant hand drum and a dry, syncopated shaker over street noise.
    for(const start of [.17,2.17,4.17,6.17]){
      for(const beat of [0,.75,1,1.625]){
        const low=beat===0||beat===1
        add(start+beat,strike(low?133:217,1.56,low?23:36),low?.051:.031,.32)
      }
      for(const beat of [.25,.625,1.25,1.5,1.75]){
        add(start+beat,wave(.09,t=>rnd()*fit(t*80)*decay(t,45)),.054,-.42)
      }
    }
  }
  return [left,right]
}
