import { courtChoices } from '../courts.ts'
import type { CourtChoice } from '../courts.ts'
import { defaultConfig, teams } from '../fixture.ts'
import { assistKeys } from '../game/assists.ts'
import { benIndex, bennySide, bios, lineupVersion, restoreLineup, startingPair, validLineup } from '../game/roster.ts'
import type { Bio } from '../preset.ts'
import type { MatchConfig, Pair, Tactic, TeamId } from '../shared.ts'
import { actions, defaultKeys } from './input.ts'
import type { Bindings } from './input.ts'

export const touchSizes=['small','medium','large'] as const
export type TouchSize=typeof touchSizes[number]
export interface Preferences {
  touchSize:TouchSize
  court:CourtChoice; config:MatchConfig; labels:string[]; home:number; away:number
  lineups:Pair<Pair<number>[]>; benny:boolean
  // Active franchise matchup only. The franchise slot owns these rosters.
  rosters?:Pair<Bio[]>
  captains?:Pair<string>
  // A saved pair alone may predate the rule. Only a confirmed swap overrides it.
  benBench:Pair<Record<number,0|1>>
  tactics:Pair<Tactic[]>; meter:boolean; nameplates:boolean; manualSwitch:boolean
  broadcast:boolean; highlights:boolean; landing:boolean; ndlNews:boolean
  training:boolean; ambience:number; music:number; effects:number; mute:boolean; bindings:Bindings
}
export const storageKey='dooramp95.settings.v1'
export const plans:Tactic[]=['balanced','pressure','passing','attack','alley']
export function defaults():Preferences{
  return {touchSize:'medium',court:'home',config:{...defaultConfig},home:0,away:1,labels:[],training:true,ambience:.6,music:.4,effects:.8,mute:false,
    tactics:[teams.map(()=>'balanced'),teams.map(()=>'balanced')],meter:true,nameplates:true,manualSwitch:false,broadcast:true,highlights:true,landing:true,ndlNews:true,
    lineups:[teams.map(()=>[0,1]),teams.map(()=>[0,1])],benny:false,benBench:[{},{}],bindings:structuredClone(defaultKeys)}
}
export const lineupMembers=(p:Preferences,side:TeamId)=>p.rosters?.[side]??bios(teams[side?p.away:p.home])
export const bennyTeam=(p:Preferences)=>bennySide([teams[p.home],teams[p.away]],p.benny,p.rosters)
export function starters(p:Preferences,side:TeamId):Pair<number> {
  const i=side===0?p.home:p.away
  return startingPair(teams[i],p.lineups[side][i],bennyTeam(p)===side && p.benBench[side][i]==null,p.rosters?.[side])
}
export function matchSettings(p:Preferences){
  const {home,away,labels,config,benny,rosters}=p
  const lineups:Pair<Pair<number>>=[starters(p,0),starters(p,1)]
  const tactics:Pair<Tactic>=[p.tactics[0][home],p.tactics[1][away]]
  const side=bennyTeam(p)
  const benBenchSlot=side==null?undefined:p.benBench[side][side?away:home]
  return {home,away,labels,lineups,config,benny,tactics,benBenchSlot,rosters,captains:p.captains,manualSwitch:p.manualSwitch}
}
// Ten-action profiles predate the separate switch button. Try nearby keys
// first, then the full default layout, which always has two unused keys.
function addSwitch({keys,pad}:Bindings){
  const fallback=defaultKeys.keys.flat()
  for(const seat of [0,1] as const){
    const nearby=seat?['Numpad6','Numpad7','Numpad8','Numpad9']:['KeyO','KeyH','KeyY','KeyN']
    const choices=[defaultKeys.keys[seat][10],...nearby,...fallback]
    keys[seat].push(choices.find(key=>!keys[0].includes(key)&&!keys[1].includes(key))!)
  }
  pad.push([defaultKeys.pad[10],7,10,11,...defaultKeys.pad].find(button=>!pad.includes(button))!)
}
export function loadPrefs():Preferences {
  try{
    const data=JSON.parse(localStorage.getItem(storageKey)??'null')
    const opt=defaults()
    if(!data) return opt
    if(touchSizes.includes(data.touchSize))opt.touchSize=data.touchSize
    if(courtChoices.includes(data.court))opt.court=data.court
    for(const key of ['ambience','music','effects'] as const){
      if(Number.isFinite(data[key])) opt[key]=Math.min(1,Math.max(0,data[key]))
    }
    for(const key of ['training','mute','meter','nameplates','manualSwitch','broadcast','highlights','landing','ndlNews'] as const) if(typeof data[key]==='boolean')opt[key]=data[key]
    for(const key of ['home','away'] as const) if(Number.isInteger(data[key]) && teams[data[key]])opt[key]=data[key]
    if(Array.isArray(data.labels))opt.labels=data.labels.slice(0,teams.length).map((s:unknown)=>typeof s==='string'?s.slice(0,18):'')
    for(const side of [0,1] as const)teams.forEach((team,i)=>{
      const pair=data.lineups?.[side]?.[i]
      if(validLineup(team,pair)){
        opt.lineups[side][i]=restoreLineup(team,pair,data.lineupVersion)
        const slot=data.benBench?.[side]?.[i],ben=benIndex(team)
        if((slot===0||slot===1)&&ben>=0&&!pair.includes(ben))opt.benBench[side][i]=slot
      }
      const plan=data.tactics?.[side]?.[i]
      if(plans.includes(plan))opt.tactics[side][i]=plan
    })
    const conf=data.config
    opt.benny=typeof data.benny==='boolean'?data.benny:conf?.ben===0 || conf?.ben===2
    if(conf){
      if(['league','classic'].includes(conf.mode))opt.config.mode=conf.mode
      if(['rookie','pro','allstar'].includes(conf.difficulty))opt.config.difficulty=conf.difficulty
      for(const key of ['quarter','overtime','buffer'] as const) {
        if(Number.isInteger(conf[key]) && conf[key]>=5 && conf[key]<=600) opt.config[key]=conf[key]
      }
      if(typeof conf.assisted==='boolean')opt.config.assisted=conf.assisted
      for(const key of assistKeys) if(typeof conf.assists?.[key]==='boolean'){
        opt.config.assists??={}
        opt.config.assists[key]=conf.assists[key]
      }
    }
    const b=data.bindings,count=b?.pad?.length
    if((count===10 || count===actions.length) && Array.isArray(b.keys) && b.keys.length===2 &&
        b.keys.every((keys:unknown)=>Array.isArray(keys) && keys.length===count && keys.every(k=>typeof k==='string')) &&
        Array.isArray(b.pad) && b.pad.every(Number.isInteger) &&
        new Set(b.keys.flat()).size===2*count && new Set(b.pad).size===count){
      opt.bindings.keys=b.keys
      opt.bindings.pad=b.pad
      if(count===10)addSwitch(opt.bindings)
      const mouse=b.mouse
      if(Array.isArray(mouse) && mouse.length===2 && mouse.every(row=>Array.isArray(row) &&
        row.length===count && row.every(n=>Number.isInteger(n)&&n>=-1&&n<=4))){
        const used=mouse.flat().filter(n=>n>=0)
        if(new Set(used).size===used.length){
          if(count===10)for(const row of mouse)row.push(-1)
          opt.bindings.mouse=[mouse[0],mouse[1]]
        }
      }
    }
    return opt
  }catch{return defaults()}
}
export function savePrefs(p:Preferences){
  try{localStorage.setItem(storageKey,JSON.stringify({...p,rosters:undefined,lineupVersion}));return true}catch{return false}
}
export function cycle<T>(list:T[],value:T,dir=1):T {
  const from=list.indexOf(value)
  return list[(from+dir+list.length)%list.length]
}
