import { extraProfiles } from './extras.ts'
import { teams } from './fixture.ts'
import { random } from './game/model.ts'
import { MYSTERY_PLAYER, overall, ROSTER } from './preset.ts'
import type { Bio } from './preset.ts'

// Team IDs are also used for courts, artwork and lineups. Keep the 2025
// Mice in the base game and the player pool, but out of new franchise draws.
const allClubs=teams.map((_,i)=>i)
export const franchiseClubs=()=>allClubs.filter(id=>teams[id].logo!=='mice25')

// Captains belong to a club, including the second editions of the same player.
// Every other player has one identity across the league. Select a complete
// ratings row from the team rosters and the franchise extras.
export const captainBio=(team:number):Bio=>ROSTER[teams[team].logo][0]
const captains=new Set(teams.map((_,i)=>captainBio(i)[0]))
const players=new Map<string,Bio>()
const candidates=teams.flatMap(team=>ROSTER[team.logo])
for(const {bio} of extraProfiles.values())candidates.push(bio)
for(const bio of candidates){
  const name=bio[0],current=players.get(name)
  if(!captains.has(name)&&(!current||overall(bio)>overall(current)))players.set(name,bio)
}
export const rosterLimit=8
export const draftClass=Array.from(players.values())
const value=(bio:Bio)=>bio[0]===MYSTERY_PLAYER?50:overall(bio)
const byRating=(a:Bio,b:Bio)=>value(b)-value(a)||(a[0]<b[0]?-1:a[0]>b[0]?1:0)
draftClass.sort(byRating)
export const extraPlayers:Bio[]=draftClass.filter(bio=>extraProfiles.get(bio[0])?.bio===bio)

export interface FranchiseYear {
  year:number
  champion:number
  wins:number
  losses:number
  rank:number
  qualified?:boolean
}

export interface Franchise {
  year:number
  phase:'draft'|'season'|'cuts'
  // Earlier franchise saves had a single league with all 17 clubs.
  conferences?:[number[],number[]]
  // Store noncaptains by stable team ID. Inactive clubs keep an empty row.
  members:string[][]
  order:number[]
  picks:(string|null)[] // null records a pass without removing a player.
  pool:string[]
  released:string[]
  history:FranchiseYear[]
}
export const draftRounds=(year:number)=>year===1?3:2
export const playerBio=(name:string)=>players.get(name)!
export const totalPicks=(f:Franchise)=>f.order.length*draftRounds(f.year)
export function availablePlayers(f:Franchise){
  // An older save retains its draft pool and picks. Use the current rating
  // order when showing the remaining players after a roster update.
  const remaining=new Set(f.pool)
  for(const name of f.picks)if(name!==null)remaining.delete(name)
  return draftClass.filter(([name])=>remaining.has(name))
}

export function clubRoster(f:Franchise,team:number):Bio[]{
  if(!f.order.includes(team))return []
  const captain=captainBio(team),numbers=new Set([captain[1]])
  const roster:Bio[]=[[...captain]]
  for(const name of f.members[team]){
    const bio:Bio=[...playerBio(name)]
    // Players keep their number unless an earlier pick already wears it.
    while(numbers.has(bio[1]))bio[1]=bio[1]%99+1
    numbers.add(bio[1])
    roster.push(bio)
  }
  return roster
}

export function openingOrder(ids=franchiseClubs()){
  return ids.slice().sort((a,b)=>overall(captainBio(a))-overall(captainBio(b))||a-b)
}

export function openingDraft(seed=1):Franchise{
  // Shuffle once, independently of draft position and CPU picks.
  const ids=franchiseClubs(),rng={rng:Math.imul(seed,0x9e3779b1)}
  for(let i=ids.length-1;i>0;i--){
    const j=Math.floor(random(rng)*(i+1)),id=ids[i]
    ids[i]=ids[j]
    ids[j]=id
  }
  const half=ids.length/2
  return {year:1,phase:'draft',conferences:[ids.slice(0,half),ids.slice(half)],
    members:teams.map(()=>[]),order:openingOrder(),picks:[],
    pool:draftClass.map(b=>b[0]),released:[],history:[]}
}

export function annualDraft(previous:Franchise,year:FranchiseYear,order:number[]):Franchise{
  // Refresh the pool at the year boundary. Newly supplied players can join an
  // existing franchise without changing the choices in a draft underway.
  const taken=new Set([...previous.members.flat(),...previous.released])
  const pool=draftClass.map(b=>b[0]).filter(name=>!taken.has(name))
  const next:Franchise={year:year.year+1,phase:pool.length?'draft':'season',members:previous.members.map(row=>row.slice()),
    order,picks:[],pool,released:[...previous.released],history:[...previous.history,year]}
  if(previous.conferences)next.conferences=structuredClone(previous.conferences)
  return next
}

export const pickTeam=(f:Franchise,pick=f.picks.length)=>{
  const round=Math.floor(pick/f.order.length),slot=pick%f.order.length
  return f.order[round%2===1?f.order.length-1-slot:slot]
}

export function canPass(f:Franchise){
  if(f.phase!=='draft')return false
  // A captain needs at least one teammate for two-on-two play.
  return f.members[pickTeam(f)].length>0||f.picks.length<totalPicks(f)-f.order.length
}
export function draftPlayer(f:Franchise,name:string|null){
  if(f.phase!=='draft')throw Error('Draft closed')
  if(name===null){
    if(!canPass(f))throw Error('Draft a second starter')
  }else{
    if(!f.pool.includes(name)||f.picks.includes(name))throw Error('Player unavailable')
    f.members[pickTeam(f)].push(name)
  }
  f.picks.push(name)
  if(f.picks.length===totalPicks(f)||!availablePlayers(f).length)
    f.phase=f.members.some(row=>row.length>=rosterLimit)?'cuts':'season'
}

// Give CPU teams a small preference for skills their captain lacks. The
// seeded variation keeps a resumed draft consistent across reloads.
function cpuChoice(f:Franchise,seed:number){
  const club=pickTeam(f),captain=captainBio(club)
  const rng={rng:seed^Math.imul(f.picks.length+1,0x9e3779b1)}
  let best='',top=-Infinity
  for(const bio of availablePlayers(f)){
    const fit=bio[0]===MYSTERY_PLAYER?0:((10-captain[4])*bio[4]+(10-captain[6])*bio[6])*.06
    const score=value(bio)+fit+random(rng)*7
    if(score>top){best=bio[0];top=score}
  }
  const current=f.members[club]
  if(current.length>=rosterLimit-1&&current.every(name=>value(playerBio(name))>=value(playerBio(best))))return null
  return best
}

export function draftUntilTurn(f:Franchise,team:number,seed:number){
  while(f.phase==='draft'&&pickTeam(f)!==team)draftPlayer(f,cpuChoice(f,seed))
  if(f.phase==='cuts')for(const id of f.order){
    if(id===team)continue
    const row=f.members[id]
    const keep=new Set(row.map(playerBio).sort(byRating).slice(0,rosterLimit-1).map(b=>b[0]))
    f.released.push(...row.filter(name=>!keep.has(name)))
    f.members[id]=row.filter(name=>keep.has(name))
  }
  if(f.phase==='cuts'&&(f.members[team]?.length??0)<rosterLimit)f.phase='season'
}

export function cutPlayer(f:Franchise,team:number,name:string){
  const row=f.members[team]
  if(f.phase!=='cuts'||row.length<rosterLimit||!row.includes(name))throw Error('Invalid roster cut')
  row.splice(row.indexOf(name),1)
  f.released.push(name)
  if(row.length<rosterLimit)f.phase='season'
}

// Verify the recorded picks against every roster before allowing the save
// to resume. A damaged slot should never make someone draftable twice.
export function validFranchise(f:Franchise,team:number,count:number){
  const ids=f?.conferences===undefined?allClubs:franchiseClubs()
  const club=(n:number)=>ids.includes(n)
  if(!f||!Number.isSafeInteger(f.year)||f.year<1||
      !['draft','cuts','season'].includes(f.phase)||count!==ids.length||!club(team)||
      !Array.isArray(f.history)||f.history.length!==f.year-1||
      !Array.isArray(f.order)||f.order.length!==count||!f.order.every(club)||new Set(f.order).size!==count||
      !Array.isArray(f.members)||f.members.length!==teams.length||!f.members.every(a=>Array.isArray(a)&&a.length<=rosterLimit+1)||
      !Array.isArray(f.picks)||f.picks.length>draftRounds(f.year)*count)return false
  const conf=f.conferences
  if(conf!==undefined&&(!Array.isArray(conf)||conf.length!==2||
      !conf.every(row=>Array.isArray(row)&&row.length===count/2&&row.every(club))||
      new Set(conf.flat()).size!==count))return false
  if(!f.history.every((h,i)=>h&&h.year===i+1&&club(h.champion)&&Number.isInteger(h.rank)&&h.rank>=1&&h.rank<=count&&
    (h.qualified===undefined||typeof h.qualified==='boolean')&&
    [h.wins,h.losses].every(n=>Number.isInteger(n)&&n>=0)))return false
  const unique=(names:string[])=>Array.isArray(names)&&names.every(name=>players.has(name))&&new Set(names).size===names.length
  const names=f.members.flat(),used=new Set([...names,...(Array.isArray(f.released)?f.released:[])])
  const selected=f.picks.filter((name):name is string=>name!==null)
  if(!unique(f.pool)||!unique(selected)||!unique(f.released)||!unique(names)||
      names.length+f.released.length!==used.size||f.picks.length>totalPicks(f))return false
  if(f.year===1&&(f.released.length||openingOrder(ids).some((id,i)=>id!==f.order[i])))return false
  if(f.pool.some(name=>used.has(name)!==f.picks.includes(name)))return false
  const counts=f.members.map(()=>0)
  for(const [i,name] of f.picks.entries()){
    if(name===null)continue
    const id=pickTeam(f,i)
    if(!f.pool.includes(name)||!(f.members[id].includes(name)||f.released.includes(name)))return false
    counts[id]++
  }
  const done=f.picks.length===totalPicks(f)||selected.length===f.pool.length
  if(f.phase==='draft'?done||pickTeam(f)!==team:!done)return false
  if(f.phase==='cuts'&&f.members[team].length<rosterLimit)return false
  return f.members.every((row,id)=>{
    if(!club(id))return row.length===0
    if(f.year===1)return row.length===counts[id]&&(!done||row.length>0)
    const cutting=f.phase==='draft'||(f.phase==='cuts'&&id===team)
    return row.length>=1&&row.length<=(cutting?rosterLimit-1+counts[id]:rosterLimit-1)
  })
}
