import { HZ, PRESET } from '../preset.ts'
import { defaultConfig } from '../fixture.ts'
import { neutral } from '../shared.ts'
import type { Input, Pair, Snapshot } from '../shared.ts'
import { beginInbound } from '../rules/index.ts'
import { createGame, lineUp } from './flow.ts'
import { snapshot } from './model.ts'
import type { Game } from './model.ts'
import { stepGame } from './step.ts'

/** Stored visual frames are independent from the live world and referee. */
export class Replay {
  frames:Snapshot[]=[]
  last:Snapshot[]=[]
  reset(){ this.frames=[];this.last=[] }
  record(g:Game) {
    if(g.ref.phase==='stoppage' && g.stopped>0) return
    const decision=g.ref.phase==='final' || g.ref.phase==='period' || g.ref.phase==='stoppage'
    if(this.frames.at(-1)?.tick===g.tick || (g.tick%2 && !g.contacts.length && !decision)) return
    this.frames.push(snapshot(g))
    const start=g.tick-PRESET.replaySeconds*HZ
    while(this.frames[0]?.tick<start) this.frames.shift()
    if(decision && g.stopped===0) this.last=this.frames.filter(f=>f.tick>=g.start)
  }
  available(){
    return this.last.length>8 && (this.frames.at(-1)?.tick??0)-(this.last.at(-1)?.tick??0)<HZ*2 ? this.last : this.frames
  }
}
export function nearest(frames:Snapshot[],tick:number) {
  let lo=0,hi=frames.length-1
  while(lo<hi){const m=(lo+hi)>>1;if(frames[m].tick<tick)lo=m+1;else hi=m}
  if(lo && tick-frames[lo-1].tick<frames[lo].tick-tick) lo--
  return lo
}
/** The two feature plays differ only in the direction held for the redirect. */
export function featuredGame(seed=2013) {
  const g=createGame({humans:2,config:{...defaultConfig,difficulty:'rookie'},seed})
  beginInbound(g.ref,0,0)
  lineUp(g)
  return g
}
export function featuredKeys(t:number,bar:boolean): Pair<Input> {
  const a=neutral(),b=neutral()
  a.pump=t<12
  a.toss=t>=46 && t<96
  a.redirect=(t>=106 && t<264) || (t>=283 && t<343)
  a.pass=t>=273 && t<280
  if(a.redirect && t>=283 && bar) a.x=-1
  return [a,b]
}
export function featured(bar=false) {
  const g=featuredGame(), replay=new Replay()
  replay.record(g)
  for(let t=1;t<=500;t++){
    stepGame(g,featuredKeys(t,bar))
    replay.record(g)
    if(g.ref.phase==='stoppage') break
  }
  return {game:g,frames:replay.frames}
}
