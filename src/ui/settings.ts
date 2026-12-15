import { defaultConfig } from '../fixture.ts'
import type { MatchConfig } from '../shared.ts'
import { defaultKeys } from './input.ts'
import type { Bindings } from './input.ts'

export interface Preferences {
  config:MatchConfig; labels:string[]; home:number; away:number
  training:boolean; music:number; effects:number; mute:boolean; bindings:Bindings
}
export const storageKey='dooramp95.settings.v1'
export function defaults():Preferences{
  return {config:{...defaultConfig},home:0,away:1,labels:[],training:true,music:.4,effects:.8,mute:false,
    bindings:structuredClone(defaultKeys)}
}
export function loadPrefs():Preferences {
  try{
    const data=JSON.parse(localStorage.getItem(storageKey)??'null')
    const opt=defaults()
    if(!data) return opt
    for(const key of ['music','effects'] as const){
      if(Number.isFinite(data[key])) opt[key]=Math.min(1,Math.max(0,data[key]))
    }
    for(const key of ['training','mute'] as const) if(typeof data[key]==='boolean')opt[key]=data[key]
    for(const key of ['home','away'] as const) if([0,1,2,3].includes(data[key]))opt[key]=data[key]
    if(Array.isArray(data.labels))opt.labels=data.labels.slice(0,4).map((s:unknown)=>typeof s==='string'?s.slice(0,18):'')
    const conf=data.config
    if(conf){
      if(['league','classic'].includes(conf.mode))opt.config.mode=conf.mode
      if(['rookie','pro','allstar'].includes(conf.difficulty))opt.config.difficulty=conf.difficulty
      if([0,2,null].includes(conf.ben))opt.config.ben=conf.ben
      for(const key of ['quarter','overtime','buffer'] as const) {
        if(Number.isInteger(conf[key]) && conf[key]>=5 && conf[key]<=600) opt.config[key]=conf[key]
      }
      for(const key of ['assisted','bricks'] as const) if(typeof conf[key]==='boolean')opt.config[key]=conf[key]
    }
    const b=data.bindings
    if(Array.isArray(b?.keys) && b.keys.length===2 && b.keys.every((keys:unknown)=>Array.isArray(keys) &&
        keys.length===10 && keys.every(k=>typeof k==='string')) &&
        Array.isArray(b.pad) && b.pad.length===10 && b.pad.every(Number.isInteger)) opt.bindings=b
    return opt
  }catch{return defaults()}
}
export function savePrefs(p:Preferences){
  try{localStorage.setItem(storageKey,JSON.stringify(p));return true}catch{return false}
}
export function cycle<T>(list:T[],value:T,dir=1):T {
  const from=list.indexOf(value)
  return list[(from+dir+list.length)%list.length]
}
