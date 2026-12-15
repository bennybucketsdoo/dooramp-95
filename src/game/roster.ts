import { playerAt, teams } from '../fixture.ts'
import { teamOf } from '../shared.ts'
import type { Pair, Player, Team, TeamId } from '../shared.ts'

type Bio = [name:string, number:number, speed:number, jump:number, skill:number, skin:string, hair:string]
const black='#241923', brown='#663a28', light='#a56232'
const book: Record<Team['logo'], Bio[]> = {
  mice: [
    ['Ellis',5,10,7,8,'#a76340',black], ['Boone',24,9,8,7,'#edb780',brown], ['Miles',7,9,6,9,'#cc7951',black],
  ],
  titans: [
    ['Grant',12,7,10,8,'#ba7144',black], ['Tate',33,6,10,8,'#714336',black], ['Diaz',14,8,8,8,'#da9861',brown],
  ],
  kings: [
    ['Banks',20,7,7,10,'#814831',black], ['Hart',8,8,8,9,'#f1b07f',light], ['Vega',4,8,6,10,'#b5734f',black],
  ],
  bdt: [
    ['Dunn',9,9,8,8,'#e1a677',brown], ['Marsh',42,7,9,8,'#935433',black], ['King',16,9,7,8,'#6f422b',black],
  ],
}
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
