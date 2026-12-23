import { decay, fit, hz, limit, noise, rate, tau, wave } from './wave.ts'
import type { AudioData } from './wave.ts'

export type Effect='move'|'confirm'|'back'|'buzzer'|'whistle'|'score'|'mat'|'spring'|'shoe'
  |'spark'|'bounce'|'hand'|'kick'|'head'|'bar'|'towel'|'crowd'|'paper'

const sin=Math.sin
const chime=(t:number,note:number,body:number)=>{
  if(t<=0)return 0
  const phase=tau*hz(note)*t
  return (sin(phase)+.32*sin(2*phase)+.13*sin(3.008*phase))*Math.min(1,t*700)*decay(t,body)
}

/** A small sideline audience. A diffuse wash, scattered claps and individual
 * upward whoops make the response read differently from the metal impacts. */
function cheer(seed:number) {
  const rnd=noise(seed)
  let lo=0,hi=0
  const out=wave(1.52,t=>{
    const n=rnd()
    lo+=.052*(n-lo);hi+=.57*(n-hi)
    const swell=fit(t*8)*fit((1.42-t)*1.34)
    return (hi-lo)*swell*.19
  })
  for(let j=0;j<9;j++){
    const root=267+rnd()*122,rise=105+rnd()*52,len=.69+rnd()*.28
    let phase=rnd()*tau
    const begin=Math.floor((.28+rnd()*.25)*rate)
    for(let i=0;i<len*rate;i++){
      const t=i/rate,a=t/len
      phase+=tau*(root+rise*Math.sin(a*3.47)+3*sin(t*33)+rnd()*12)/rate
      const gain=Math.sin(a*Math.PI)**2*(j===1?.075:.035)
      out[begin+i]+=gain*(sin(phase)+.65*sin(2*phase)+.26*sin(3*phase)+.14*sin(4*phase))
    }
  }
  for(let j=0;j<49;j++){
    const at=Math.floor((.737+rnd()*.63)*rate),level=(.09+rnd()*.04)*fit(2-at/rate)
    for(let i=0;i<1500;i++)out[at+i]+=rnd()*level*decay(i/rate,69)
  }
  return out
}

export function renderEffect(key:Effect):AudioData {
  const rnd=noise(0xf00d)
  let low=0,mid=0
  const dust=()=>{
    const x=rnd()
    low+=.079*(x-low);mid+=.58*(x-mid)
    return mid-low
  }
  // A short resonant pitch fall is more convincing on small speakers than a
  // sub-bass note alone. Each material gets its own transient and decay.
  const knock=(t:number,base:number,drop:number,fall:number)=>{
    const phase=tau*(base*t+drop*(1-decay(t,43)))
    return (sin(phase)+.24*sin(phase*2.18))*decay(t,fall)
  }
  switch(key){
    case 'paper':return [wave(.38,t=>{
      // A short rustle, the flat slap, then a lighter flutter of loose sheets.
      const impact=t-.135
      const noise=dust()
      if(impact<0)return (noise*.19+low*.49)*(t/.135)**2
      const pages=decay(impact,20)*(.27+.18*sin(impact*205))+.2*decay(Math.abs(impact-.088),80)
      return .42*knock(impact,124,1.64,41)+noise*(.76*decay(impact,157)+pages)
    })]
    case 'move': return [wave(.075,t=>.43*chime(t,76,57)+.22*dust()*decay(t,95))]
    case 'confirm':return [wave(.25,t=>.44*chime(t,71,18)+.37*chime(t-.065,76,16))]
    case 'back':return [wave(.22,t=>.38*chime(t,69,27)+.39*chime(t-.063,62,19))]
    case 'spark':return [wave(.18,t=>.31*knock(t,238,4.2,44)+.26*dust()*decay(t,55)+.27*chime(t-.008,91,33))]
    case 'score':return [wave(.59,t=>.38*chime(t,76,13)+.43*chime(t-.079,79,14)+.37*chime(t-.165,83,9))]
    case 'buzzer':return [wave(.62,t=>{
      const shape=fit(t*125)*fit((.615-t)*17)
      return shape*limit(.54*sin(t*tau*172)+.29*sin(t*tau*517)+.21*sin(t*tau*210)+.11*sin(t*tau*863))
    })]
    case 'whistle':return [wave(.39,t=>{
      const phase=tau*(2420*t-1.6*(1-decay(t,110)))+.52*sin(tau*29*t)
      const shape=fit(t*110)*fit((.36-t)*15)*(.81+.19*sin(tau*46*t))
      return shape*(.23*sin(phase)+.14*sin(phase*1.081)+.09*dust())
    })]
    case 'mat':return [wave(.27,t=>.76*knock(t,65,1.7,18)+(.42*dust()+low)*decay(t,36))]
    case 'spring':return [wave(.30,t=>{
      const phase=tau*(648*t-3.37*(1-decay(t,46)))
      return (.25*sin(phase)+.17*sin(2.49*phase)+.13*sin(3.32*phase)+.22*dust())*decay(t,15)
    })]
    case 'shoe':return [wave(.18,t=>{
      const heel=decay(t,51)+.51*decay(Math.abs(t-.049),89)
      return (.65*dust()+low)*heel+.32*knock(t,110,.56,34)
    })]
    case 'hand':return [wave(.14,t=>{
      const slap=decay(t,53)+.75*decay(Math.abs(t-.017),106)
      return (.64*dust()+.17*rnd())*slap+.38*knock(t,341,.95,48)
    })]
    case 'bounce':return [wave(.29,t=>.61*knock(t,130,1.29,21)+.32*knock(t,74,.7,19)+.41*dust()*decay(t,77))]
    case 'kick':return [wave(.22,t=>.69*knock(t,123,2.16,23)+(.78*dust()+low)*decay(t,46))]
    case 'head':return [wave(.175,t=>.67*knock(t,187,.96,31)+(.37*dust()+low)*decay(t,55))]
    case 'bar':return [wave(.63,t=>{
      const w=t*tau
      return .43*sin(704*w)*decay(t,6)+.27*sin(1083*w)*decay(t,9)
        +.2*sin(2162*w)*decay(t,13)+.41*dust()*decay(t,73)+.32*knock(t,263,.44,45)
    })]
    case 'towel':return [wave(.3,t=>{
      const fold=(at:number,duration:number)=>Math.max(0,1-Math.abs(t-at)/duration)**2
      return (dust()+low*1.4)*(.52*fold(.04,.04)+.4*fold(.118,.057)+.28*fold(.21,.062))
    })]
    case 'crowd':return [cheer(915),cheer(524)]
  }
}
