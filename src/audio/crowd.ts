import { fit, limit, noise, rate, tau } from './wave.ts'
import type { AudioData } from './wave.ts'

export type CrowdClip='applause'|'roar'|'gasp'|'chant'

// One buffer per response, irrespective of how many spectators are drawn.
// Seeds, timing and pitches are independent of the simulation's RNG.
export function renderCrowd(cue:CrowdClip):AudioData {
  const gasp=cue==='gasp',rally=cue==='chant',big=cue==='roar'
  const duration=rally?4.2:gasp?.76:big?2.38:1.36
  const length=Math.round(duration*rate)
  const left=new Float32Array(length),right=new Float32Array(length)
  const rnd=noise(30596+length)
  // Diffuse wash. A call gets a short, sharply inhaled breath.
  for(const out of [left,right]){
    let low=0,mid=0
    for(let i=0;i<length;i++){
      const t=i/rate,n=rnd()
      low+=.038*(n-low);mid+=(gasp?.48:.21)*(n-mid)
      const shape=gasp?fit(21*t)*fit((.65-t)*2.1)**2:rally?.47:fit(9*t)*fit((duration-t)*1.48)
      out[i]=(mid-low)*shape*(gasp?.105:.092)
    }
  }
  // Stagger each section's wordless "oh". A slightly detuned set of pulses
  // excites two damped resonances, opening up and rising on a big play or
  // sliding down for a gasp. No recorded samples or speech synthesis.
  function voices(at:number,len:number,note:number,slide:number,level:number){
    for(let j=0;j<14;j++){
      const start=Math.round((at+(rally||gasp?.07:.11)*rnd())*rate)
      const size=Math.round(len*(1+.27*rnd())*rate),pan=rnd()*.8
      const pitch=note*(1+.2*rnd())*(j%3===1?1.37:1),bend=slide*(1+rnd()*.57)
      const a=1.952*Math.cos(tau*((rally||gasp?535:716)+rnd()*113)/rate)
      const b=1.922*Math.cos(tau*((rally||gasp?976:1328)+rnd()*182)/rate)
      let first=0,prevFirst=0,second=0,prevSecond=0,phase=rnd()
      for(let i=0;i<size&&start+i<length;i++){
        const u=i/size
        phase+=(pitch+bend*u*(1-.99*u)+rnd()*22)/rate
        const pulse=phase>1?.04:0
        if(pulse)phase--
        const x=pulse+a*first-.976**2*prevFirst,y=pulse+b*second-.961**2*prevSecond
        prevFirst=first;first=x;prevSecond=second;second=y
        const sound=(x+.75*y)*level*fit(u*10)*fit((1-u)*3)
        left[start+i]+=sound*(1-pan)
        right[start+i]+=sound*(1+pan)
      }
    }
  }
  // A clap has two closely spaced attacks with a short resonant tail.
  function clap(at:number,gain:number){
    const start=Math.round(at*rate),pan=rnd()*.84,roll=.995+.002*rnd()
    const freq=tau*(660+rnd()*214)/rate
    let low=0,mid=0,loud=gain
    for(let i=0;i<2200&&start+i<length;i++){
      if(i===278)loud+=gain*.54
      const n=rnd()
      low+=.076*(n-low);mid+=.44*(n-mid)
      const v=(mid-low+.14*Math.sin(i*freq))*loud*fit(i/18)
      left[start+i]+=v*(1-pan)
      right[start+i]+=v*(1+pan)
      loud*=roll
    }
  }
  if(gasp)voices(.08,.42,202,-232,.113)
  else if(rally){
    voices(.12,.35,143,107,.084)
    voices(.63,.49,171,88,.105)
    voices(2.2,.6,145,91,.071)
    for(const beat of [1.24,1.5,1.76,2.97,3.23,3.74]){
      for(let j=0;j<7;j++)clap(beat+rnd()*.029,.15)
    }
  }else{
    voices(.12,.68,228,340,.12)
    if(big){
      voices(.35,.92,272,414,.101)
      voices(1.18,.74,211,252,.092)
    }
    for(let j=0;j<(big?146:58);j++){
      const at=.1+(duration-.23)*(rnd()+1)*.5
      clap(at,(.115+rnd()*.061)*fit((duration-at)*2))
    }
  }
  for(let i=length-1;i>=1934;i--){
    left[i]+=right[i-1934]*.24
    right[i]+=left[i-1355]*.29
  }
  for(const out of [left,right]){
    let dc=0
    for(let i=0;i<length;i++){
      dc+=.019*(out[i]-dc)
      out[i]=limit(out[i]-dc)*fit(i/340)*fit((length-i-1)/960)
    }
  }
  return [left,right]
}
