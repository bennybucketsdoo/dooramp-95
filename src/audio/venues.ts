import { decay, fit, hz, noise, rate, tau, wave } from './wave.ts'
import type { AudioData } from './wave.ts'

export type Venue='river'|'mill'|'christmas'|'vatos'
export function isVenue(name?:string):name is Venue {
  return name==='river'||name==='mill'||name==='christmas'||name==='vatos'
}

const sin=Math.sin

// Two differently filtered noise bands give each location a continuous
// background. Complete cycles of the slow swells fit the eight-second loop.
function air(court:Venue,seed:number) {
  const rnd=noise(seed)
  const [fast,slow,level]={
    river:[.38,.042,.093],mill:[.056,.013,.158],
    christmas:[.17,.027,.076],vatos:[.098,.023,.098],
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

  if(court==='river'){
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
