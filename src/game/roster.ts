import { decline } from '../careers.ts'
import { playerAt, teams } from '../fixture.ts'
import { MYSTERY_PLAYER, ROSTER as book } from '../preset.ts'
import type { Bio } from '../preset.ts'
import type { Pair, Player, Stamina, Team, TeamId } from '../shared.ts'
import { random } from './model.ts'

export const bios = (team:Team) => book[team.logo]

// Use a separate stream so swapping starters never changes the roll or CPU decisions.
// A saved game, a simulation and both sides of a mirror match share the same roll.
export function matchBio(bio:Bio,seed:number):Bio {
  if(bio[0]!==MYSTERY_PLAYER)return bio
  const stream={rng:Math.imul(seed,0x9e3779b1)^0x4d49434b}
  const rolled:Bio=[...bio]
  for(const i of [2,3,4,5,6,7] as const)rolled[i]=Math.floor(random(stream)*11)
  rolled[8]=(1+Math.floor(random(stream)*3)) as Stamina
  return decline(rolled,bio[13]??0)
}
export const teamLabel=(team:Team)=>team.year==null?team.name:team.name+" '"+String(team.year).slice(2)
const martinsen='Ben Martinsen'
export const benIndex=(team:Team,members=bios(team))=>members.findIndex(([name])=>name===martinsen)
/** Follow Martinsen's current club. In a Quick Game with both versions, favor the home side. */
export function bennySide(match:Pair<Team>,enabled:boolean,rosters?:Pair<Bio[]>):TeamId|null {
  if(!enabled)return null
  return benIndex(match[0],rosters?.[0])>=0?0:benIndex(match[1],rosters?.[1])>=0?1:null
}
/** Player IDs depend on the chosen starters. Never rebuild a live roster. */
export function benPlayer(match:Pair<Team>,players:Player[],rosters?:Pair<Bio[]>){
  const side=bennySide(match,true,rosters)
  return players.find(p=>p.team===side && p.name===martinsen)?.id??null
}
export function validLineup(team:Team,pair:unknown,members=bios(team)):pair is Pair<number>{
  return Array.isArray(pair) && pair.length===2 && pair[0]!==pair[1] &&
    pair.every(i=>Number.isInteger(i) && i>=0 && i<members.length)
}
// Older saves store Jack at 0 and Finn at 1. Adopt the new default order,
// but keep the player's chosen starters when they previously made a swap.
export const lineupVersion=2
export function restoreLineup(team:Team,pair:Pair<number>,version=1):Pair<number>{
  if(version>=2 || team.logo!=='jackracker' || (pair[0]===0 && pair[1]===1))return pair
  const slot=(i:number)=>i<2?1-i:i
  return [slot(pair[0]),slot(pair[1])]
}
export function startingPair(team:Team,pair:Pair<number>|undefined,requireBen:boolean,members=bios(team)):Pair<number>{
  const starters:Pair<number>=validLineup(team,pair,members)?[...pair]:[0,1]
  const ben=requireBen?benIndex(team,members):-1
  if(ben>=0 && !starters.includes(ben))starters[1]=ben
  return starters
}
export function roster(match:Pair<Team>, benny:boolean, lineups?:Pair<Pair<number>>, benchBen=false,seed=1995,rosters?:Pair<Bio[]>): Player[] {
  const side=bennySide(match,benny,rosters)
  // Keep the four on-court slots first, then alternate reserves while both benches have players.
  const lists=match.map((team,t)=>{
    const members=rosters?.[t]??bios(team)
    if(members.length<2)throw new RangeError('Each team needs two players')
    const pair=startingPair(team,lineups?.[t],t===side && !benchBen,members)
    return [members[pair[0]],members[pair[1]],...members.filter((_,i)=>!pair.includes(i))]
  })
  const players:Player[]=[]
  function add(t:TeamId,i:number){
    const bio=lists[t][i]
    if(!bio)return
    const p=playerAt(players.length,0,0,t,matchBio(bio,seed))
    p.ben=t===side && p.name===martinsen
    players.push(p)
  }
  add(0,0); add(0,1); add(1,0); add(1,1)
  for(let i=2;i<Math.max(lists[0].length,lists[1].length);i++){add(0,i);add(1,i)}
  return players
}
export function matchup(home=0,away=1,labels?:string[],rosters?:Pair<Bio[]>,captains?:Pair<string>): Pair<Team> {
  return [home,away].map((idx,t)=>{
    const entry={...teams[idx]}
    if(rosters){
      const captain=captains?.[t]??bios(entry)[0][0]
      entry.captainNumber=rosters[t].find(([name])=>name===captain)?.[1]
      entry.draftedNames=rosters[t].map(([name])=>name)
    }
    const label=labels?.[idx]?.trim()
    if(label && label!==entry.name){
      entry.name=label
      entry.short=label.replace(/[^a-zA-Z0-9]/g,'').slice(0,3).toUpperCase()||entry.short
    }
    if(t===1 && home===away) Object.assign(entry,{color:'#f7eed8',trim:entry.color,ink:'#15203c',short:'AWY'})
    return entry
  }) as Pair<Team>
}
