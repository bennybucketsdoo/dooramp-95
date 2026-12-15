import { playerAt, teams } from '../fixture.ts'
import { ROSTER as book } from '../preset.ts'
import { teamOf } from '../shared.ts'
import type { Pair, Player, Team, TeamId } from '../shared.ts'

export const bios = (team:Team) => book[team.logo]
export const starters = (team:TeamId) => team === 0 ? [0,1,4] : [2,3,5]
export function roster(match:Pair<Team>, ben:number|null): Player[] {
  return Array.from({length:6},(_,id)=>{
    const team=teamOf(id), slot=starters(team).indexOf(id)
    const [name,number,speed,jump,skill,skin,hair]=bios(match[team])[slot]
    const p={...playerAt(id,0,0),name,number,speed,jump,skill,skin,hair}
    if (id===ben) Object.assign(p,{name:'Ben',number:95,ben:true})
    return p
  })
}
export function matchup(home=0,away=1,labels?:string[]): Pair<Team> {
  return [home,away].map((idx,t)=>{
    const entry={...teams[idx]}
    const label=labels?.[idx]?.trim()
    if(label && label!==entry.name){
      entry.name=label
      entry.short=label.replace(/[^a-zA-Z0-9]/g,'').slice(0,3).toUpperCase()||entry.short
    }
    if(t===1 && home===away) Object.assign(entry,{color:'#f7eed8',trim:entry.color,ink:'#15203c',short:'AWY'})
    return entry
  }) as Pair<Team>
}
