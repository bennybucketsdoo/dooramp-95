import { playerAt, teams } from '../fixture.ts'
import { ROSTER as book } from '../preset.ts'
import type { Pair, Player, Team, TeamId } from '../shared.ts'

export const bios = (team:Team) => book[team.logo]
export const teamLabel=(team:Team)=>team.year==null?team.name:team.name+" '"+String(team.year).slice(2)
const martinsen='Ben Martinsen'
export const benIndex=(team:Team)=>bios(team).findIndex(([name])=>name===martinsen)
/** Both years qualify, even after a rename. In a Mice matchup favor the home side. */
export function bennySide(match:Pair<Team>,enabled:boolean):TeamId|null {
  if(!enabled)return null
  return benIndex(match[0])>=0?0:benIndex(match[1])>=0?1:null
}
/** Player IDs depend on the chosen starters. Never rebuild a live roster. */
export function benPlayer(match:Pair<Team>,players:Player[]){
  const side=bennySide(match,true)
  return players.find(p=>p.team===side && p.name===martinsen)?.id??null
}
export function validLineup(team:Team,pair:unknown):pair is Pair<number>{
  return Array.isArray(pair) && pair.length===2 && pair[0]!==pair[1] &&
    pair.every(i=>Number.isInteger(i) && i>=0 && i<bios(team).length)
}
export function startingPair(team:Team,pair:Pair<number>|undefined,requireBen:boolean):Pair<number>{
  if(!validLineup(team,pair))return [0,1]
  const ben=requireBen?benIndex(team):-1
  return ben>=0 && !pair.includes(ben)?[pair[0],ben]:[...pair]
}
export function roster(match:Pair<Team>, benny:boolean, lineups?:Pair<Pair<number>>, benchBen=false): Player[] {
  const side=bennySide(match,benny)
  // Keep the four on-court slots first, then alternate reserves while both benches have players.
  const lists=match.map((team,t)=>{
    const members=bios(team), pair=startingPair(team,lineups?.[t],t===side && !benchBen)
    return [members[pair[0]],members[pair[1]],...members.filter((_,i)=>!pair.includes(i))]
  })
  const players:Player[]=[]
  function add(t:TeamId,i:number){
    const bio=lists[t][i]
    if(!bio)return
    const p=playerAt(players.length,0,0,t,bio)
    p.ben=t===side && bio===bios(match[t])[benIndex(match[t])]
    players.push(p)
  }
  add(0,0); add(0,1); add(1,0); add(1,1)
  for(let i=2;i<Math.max(lists[0].length,lists[1].length);i++){add(0,i);add(1,i)}
  return players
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
