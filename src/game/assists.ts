import type { Assist, MatchConfig, Player } from '../shared.ts'
import { human } from './model.ts'
import type { Game } from './model.ts'

// Older saves only have a single assisted flag. Missing choices inherit it.
export const assistKeys:Assist[]=['shooting','bobbling','catching','pop','kicking','spens']
export const enabled=(c:MatchConfig,key:Assist)=>c.assists?.[key]??c.assisted
export const assisted=(g:Game,p:Player,key:Assist)=>human(g,p) && enabled(g.ref.config,key)
export function preset(c:MatchConfig){
  const count=assistKeys.filter(key=>enabled(c,key)).length
  return count===0?'MANUAL':count===assistKeys.length?'ASSISTED':'CUSTOM'
}
export function setAll(c:MatchConfig,on:boolean){
  c.assisted=on
  delete c.assists
}
export function toggleAssist(c:MatchConfig,key:Assist){
  c.assists={...c.assists,[key]:!enabled(c,key)}
  const state=preset(c)
  if(state!=='CUSTOM')setAll(c,state==='ASSISTED')
}
