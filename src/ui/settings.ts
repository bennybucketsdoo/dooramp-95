import { courtChoices } from '../courts.ts'
import type { CourtChoice } from '../courts.ts'
import { defaultConfig, teams } from '../fixture.ts'
import { assistKeys, enabled } from '../game/assists.ts'
import { benIndex, bennySide, bios, lineupVersion, restoreLineup, startingPair, validLineup } from '../game/roster.ts'
import type { Bio } from '../preset.ts'
import type { MatchConfig, Pair, Tactic, TeamId } from '../shared.ts'
import { actions, defaultKeys } from './input.ts'
import type { Bindings } from './input.ts'

// Bobbles and pop timing are automatic. Preserve legacy flags in saves,
// but exclude them from the current menu and its summary.
export const playAssists=assistKeys.filter(key=>key!=='bobbling' && key!=='pop')
export function assistSummary(c:MatchConfig){
  const count=playAssists.filter(key=>enabled(c,key)).length
  return count===0?'OFF':count===playAssists.length?'ON':'CUSTOM'
}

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
  tactics:Pair<Tactic[]>; meter:boolean; nameplates:boolean
  broadcast:boolean; highlights:boolean; landing:boolean; ndlNews:boolean
  training:boolean; ambience:number; music:number; effects:number; mute:boolean; bindings:Bindings
}
export const storageKey='dooramp95.settings.v1'
export const plans:Tactic[]=['balanced','pressure','passing','attack','alley']
export function defaults():Preferences{
  return {touchSize:'medium',court:'home',config:{...defaultConfig},home:0,away:1,labels:[],training:true,ambience:.6,music:.4,effects:.8,mute:false,
    tactics:[teams.map(()=>'balanced'),teams.map(()=>'balanced')],meter:true,nameplates:true,broadcast:true,highlights:true,landing:true,ndlNews:true,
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
  return {home,away,labels,lineups,config,benny,tactics,benBenchSlot,rosters,captains:p.captains,simpleControls:true}
}
export function practiceSettings(p:Preferences){
  return {...matchSettings(p),humans:1 as const,seed:1995}
}
type PastBindings={keys:string[][];mouse?:number[][];pad:number[]}
function readBindings(b?:Bindings|PastBindings):Bindings{
  const defaults=structuredClone(defaultKeys)
  if(!b || !Array.isArray(b.keys) || !Array.isArray(b.pad))return defaults
  // Only the first local layout survives. Ignore old guest controls, even
  // if the second row was damaged by a launcher settings merge.
  const split=Array.isArray(b.keys[0])
  const row=(split?b.keys[0]:b.keys) as string[]
  const count=row.length
  if((count!==actions.length && count!==9 && !(split && (count===10 || count===11))) ||
      !row.every(k=>typeof k==='string' && k.length>0) || new Set(row).size!==count ||
      b.pad.length!==count || !b.pad.every(n=>Number.isInteger(n) && n>=0) ||
      new Set(b.pad).size!==count)return defaults
  const saved=(split?b.mouse?.[0]:b.mouse) as number[]|undefined
  const mouse=Array.isArray(saved) && saved.length===count &&
    saved.every(n=>Number.isInteger(n) && n>=-1 && n<=4) &&
    new Set(saved.filter(n=>n>=0)).size===saved.filter(n=>n>=0).length?saved:undefined
  if(count===actions.length)return {keys:row,pad:b.pad,mouse:mouse??defaults.mouse}

  // The nine-action layout had Switch before Shoot 2. Earlier layouts
  // also had separate jump, toss and modifier controls, but no Shoot 2.
  const columns=count===9?[0,1,2,3,4,5,6,8]:[0,1,2,3,6,7,8,-1]
  const keys=columns.map(i=>row[i]??'')
  const pad=columns.map(i=>b.pad[i]??-1)
  const mapped=mouse?columns.map(i=>mouse[i]??-1):defaults.mouse
  const pass=actions.indexOf('pass'),pop=actions.indexOf('redirect'),two=actions.indexOf('two')
  if(count===9 && split){
    // The first two-device preset had Shoot 2 on I and right-click.
    if(keys[two]==='KeyI')keys[two]=''
    if(mapped[two]===2)mapped[two]=-1
  }else if(count>9){
    if(keys[pass]==='KeyK')keys[pass]=''
    if(keys[pop]==='KeyI')keys[pop]=''
    if(mapped[pass]===3)mapped[pass]=-1
    if(mapped[pop]===2)mapped[pop]=-1
  }
  // Prefer right-click without taking it away from a custom action.
  if(mapped[pass]===-1 && !mapped.includes(2))mapped[pass]=2
  for(let i=0;i<actions.length;i++){
    if(!keys[i])keys[i]=[defaults.keys[i],...defaults.keys,'KeyI','KeyO'].find(k=>!keys.includes(k))!
    if(pad[i]<0)pad[i]=[defaults.pad[i],...defaults.pad].find(n=>!pad.includes(n))!
  }
  return {keys,pad,mouse:mapped}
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
    for(const key of ['training','mute','meter','nameplates','broadcast','highlights','landing','ndlNews'] as const) if(typeof data[key]==='boolean')opt[key]=data[key]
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
      for(const key of ['quarter','overtime'] as const) {
        if(Number.isInteger(conf[key]) && conf[key]>=5 && conf[key]<=600) opt.config[key]=conf[key]
      }
      if(typeof conf.assisted==='boolean')opt.config.assisted=conf.assisted
      for(const key of assistKeys) if(typeof conf.assists?.[key]==='boolean'){
        opt.config.assists??={}
        opt.config.assists[key]=conf.assists[key]
      }
    }
    opt.bindings=readBindings(data.autoBindings??data.deviceBindings??data.simpleBindings??data.bindings)
    return opt
  }catch{return defaults()}
}
export function savePrefs(p:Preferences){
  // The launcher merges arrays by position. Keep eight-action bindings
  // separate so a previous build cannot put the removed ninth entry back.
  try{
    let old
    try{old=JSON.parse(localStorage.getItem(storageKey)??'null')}catch{/* replace a damaged save */}
    localStorage.setItem(storageKey,JSON.stringify({...p,config:{...p.config,buffer:undefined},bindings:old?.bindings,simpleBindings:old?.simpleBindings,
      deviceBindings:old?.deviceBindings,autoBindings:p.bindings,rosters:undefined,lineupVersion}))
    return true
  }catch{return false}
}
export function cycle<T>(list:T[],value:T,dir=1):T {
  const from=list.indexOf(value)
  return list[(from+dir+list.length)%list.length]
}
