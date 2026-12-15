/** Small software instruments, rendered locally at a period-appropriate rate.
 * The browser resamples at playback. No external soundfonts or recordings. */
export const rate=24000
export const tau=Math.PI*2
export const hz=(note:number)=>440*2**((note-69)/12)
export const fit=(n:number)=>Math.max(0,Math.min(1,n))
export const decay=(t:number,k:number)=>Math.exp(-t*k)
export const limit=(n:number)=>n/(1+.65*Math.abs(n))
export function noise(seed:number) {
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/2147483648-1
  }
}
export function wave(duration:number,sample:(t:number)=>number) {
  const out=new Float32Array(Math.ceil(duration*rate))
  for(let j=0;j<out.length;j++) {
    out[j]=sample(j/rate)*fit(j/13)*fit((out.length-j-1)/110)
  }
  return out
}
export type AudioData=Float32Array[]
