import { careerBio, secondSeason, validCareer, type Career } from './careers.ts'
import { extraProfiles } from './extras.ts'
import { teams } from './fixture.ts'
import { random } from './game/model.ts'
import { FREDDIE, MYSTERY_PLAYER, overall, ROSTER } from './preset.ts'
import type { Bio } from './preset.ts'
import { generateRookies, validRookie } from './rookies.ts'
import type { TradeOffer } from './trades.ts'

export { FREDDIE }
const freddie:Bio=[FREDDIE,1,10,10,10,10,10,10,3,'windmill','#99502e','#211824']

// Team IDs are also used for courts, artwork and lineups. Keep the 2025
// Mice in the base game and the player pool, but out of new franchise draws.
const allClubs=teams.map((_,i)=>i)
export const franchiseClubs=()=>allClubs.filter(id=>teams[id].logo!=='mice25')

// Captains belong to a club, including the second editions of the same player.
// Every other player has one identity across the league. Select a complete
// ratings row from the team rosters and the franchise extras.
export function captainBio(team:number):Bio
export function captainBio(team:number,f:Franchise|undefined):Bio
export function captainBio(team:number,f?:Franchise):Bio{
  const name=f?.promotions?.[team]
  return name?playerBio(name,f):careerBio(ROSTER[teams[team].logo][0],f?.careers?.['#'+team])
}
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
  // Original captains can have two club editions. A promoted captain is
  // a single former draft pick, protected separately from the other members.
  promotions?:Record<number,string>
  retirements?:{year:number;team:number;name:string}[]
  // Original captains age per club. Everyone else keeps a career by name
  // through trades and captain promotions. Debut seasons need no entry.
  careers?:Record<string,Career>
  history:FranchiseYear[]
  // Missing on pre-Alpha 4 saves. The board is frozen until the next draft.
  development?:{seed:number;rookies:Record<string,Bio>;waiting?:string[]}
  // Missing "from" means the managed club, including all older trade logs.
  trades?:{from?:number;other:number;give:string[];receive:string[];week?:number}[]
  offer?:TradeOffer
  // A transferred selection follows the original club's standings position.
  rights?:Record<string,number>
}
export const draftRounds=(year:number)=>year===1?3:2
export const playerBio=(name:string,f?:Franchise):Bio=>name===FREDDIE?freddie:
  careerBio(players.get(name)??f!.development!.rookies[name],f?.careers?.[name])

const careerKey=(name:string,team:number)=>captains.has(name)?'#'+team:name
export function finalSeason(f:Franchise,name:string,team:number){
  const c=f.careers?.[careerKey(name,team)]
  return !!c&&c.year===c.last
}

export function careerLabel(f:Franchise,name:string,team:number){
  if(name===FREDDIE)return 'One season only'
  const c=f.careers?.[careerKey(name,team)]
  if(!c)return 'Y1  Prime'
  const decline=c.year-c.prime
  const phase=c.year===c.last?'Final season':decline<=0?'Prime':decline<=2?'SPD JMP -1':'All stats -1'
  return 'Y'+c.year+'  '+phase
}
export const totalPicks=(f:Franchise)=>f.order.length*draftRounds(f.year)
export function availablePlayers(f:Franchise){
  // An older save retains its draft pool and picks. Use the current rating
  // order when showing the remaining players after a roster update.
  const taken=new Set(f.picks)
  return f.pool.filter(name=>!taken.has(name)).map(name=>playerBio(name,f)).sort(byRating)
}

export function clubRoster(f:Franchise,team:number):Bio[]{
  if(!f.order.includes(team))return []
  const captain=captainBio(team,f),numbers=new Set([captain[1]])
  const roster:Bio[]=[[...captain]]
  for(const name of f.members[team]){
    const bio:Bio=[...playerBio(name,f)]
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

export const intake=[30,20,15,15,10,10] as const

function returningPlayers(f:Franchise){
  const waiting=f.development?.waiting??[]
  return [...waiting.map(n=>playerBio(n,f)),...availablePlayers(f)]
}

// A returning player is still in the prior pool. Players who left it are
// accounted for on rosters or in released, so none can debut a second time.
function populateDraft(f:Franchise,seed:number,previous?:Franchise,signings:Bio[]=[]){
  const waiting=previous?.development?.waiting??[]
  const signed=new Set(signings.map(b=>b[0]))
  const carried=previous?returningPlayers(previous).filter(b=>!signed.has(b[0])):[]
  const seen=new Set([...f.members.flat(),...Object.values(f.promotions??{}),...f.released,...waiting,...(previous?.pool??[])])
  const fresh=draftClass.filter(([name])=>!seen.has(name))
  const rng={rng:Math.imul(seed,0x85ebca6b)^Math.imul(f.year,0x9e3779b1)}
  // Draw without replacement. Once the original 100 have all debuted,
  // leave space for later additions to the catalog in existing saves.
  const count=Math.min(fresh.length,intake[f.year-1]??10)
  for(let i=0;i<count;i++){
    const j=i+Math.floor(random(rng)*(fresh.length-i))
    const swap=fresh[i];fresh[i]=fresh[j];fresh[j]=swap
  }
  // A legacy board or a run of passes can leave more returning players than
  // places. Reserve the debut slots and put overflow first in line next year.
  const returning=carried.splice(0,totalPicks(f)-count)
  const slots=totalPicks(f)-count-returning.length
  const generated=generateRookies(f.year,slots,rng.rng^0x27d4eb2d,seen)
  const rookies={...previous?.development?.rookies}
  for(const bio of [...signings,...generated])if(bio[12]!==undefined)rookies[bio[0]]=bio
  f.development={seed:seed>>>0,rookies}
  if(carried.length)f.development.waiting=carried.map(b=>b[0])
  f.pool=[...returning,...fresh.slice(0,count),...generated].sort(byRating).map(b=>b[0])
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
  const f:Franchise={year:1,phase:'draft',conferences:[ids.slice(0,half),ids.slice(half)],
    members:teams.map(()=>[]),order:openingOrder(),picks:[],
    pool:[],released:[],history:[]}
  populateDraft(f,seed)
  return f
}

type Retiree={team:number;name:string}
function offseasonRosters(f:Franchise,previous:Franchise,retirees:Retiree[],seed:number){
  if(previous.promotions)f.promotions={...previous.promotions}
  if(previous.retirements)f.retirements=previous.retirements.slice()
  f.careers={}
  const signings:Bio[]=[]
  const leaving=new Set(retirees.map(r=>r.name))
  const available=returningPlayers(previous)
  const used=new Set(Object.keys(previous.development?.rookies??{}))
  // A club may have traded both picks. Sign only enough players to start
  // next season, without taking anyone's pick or changing the board size.
  function sign(){
    const bio=available.shift()??generateRookies(f.year,1,seed^signings.length,used)[0]
    signings.push(bio)
    used.add(bio[0])
    return bio[0]
  }
  for(const team of f.order){
    const returns=(name:string,injured:boolean)=>{
      const key=careerKey(name,team),career=previous.careers?.[key]
      if(injured||finalSeason(previous,name,team)){
        f.retirements??=[]
        f.retirements.push({year:previous.year,team,name})
        if(!captains.has(name))f.released.push(name)
        return false
      }
      f.careers![key]=career?{...career,year:career.year+1}:secondSeason(key,seed)
      return true
    }
    // Only original captains can have two club editions. A traded player's
    // last club can differ from the one in the original injury report.
    const row=f.members[team]=previous.members[team].filter(n=>n!==FREDDIE&&returns(n,leaving.has(n)))
    const captain=captainBio(team,previous)[0]
    if(!returns(captain,retirees.some(r=>r.team===team&&r.name===captain))){
      const best=row.map(n=>careerBio(players.get(n)??previous.development!.rookies[n],f.careers![n])).sort(byRating)[0]
      f.promotions??={}
      f.promotions[team]=best?row.splice(row.indexOf(best[0]),1)[0]:sign()
    }
    // The reverse standings are independent of traded picks. Settle
    // succession first so Freddie can never become a permanent captain.
    if(team===f.order[0])row.unshift(FREDDIE)
    if(!row.length)row.push(sign())
  }
  return signings
}

export function annualDraft(previous:Franchise,year:FranchiseYear,order:number[],seed=previous.development?.seed??1,retirees:Retiree[]=[]):Franchise{
  const next:Franchise={year:year.year+1,phase:'draft',members:teams.map(()=>[]),
    order,picks:[],pool:[],released:previous.released.filter(n=>n!==FREDDIE),history:[...previous.history,year]}
  if(previous.conferences)next.conferences=structuredClone(previous.conferences)
  const signings=offseasonRosters(next,previous,retirees,seed)
  populateDraft(next,seed,previous,signings)
  if(!next.pool.length)next.phase='season'
  if(previous.rights){
    next.rights=Object.fromEntries(Object.entries(previous.rights).filter(([key])=>Number(key.slice(1).split(':')[0])>=next.year))
  }
  return next
}

export const pickKey=(year:number,round:number,club:number)=>'@'+year+':'+round+':'+club
export function originalPick(order:number[],pick:number){
  const round=Math.floor(pick/order.length),slot=pick%order.length
  return order[round%2===1?order.length-1-slot:slot]
}
export const pickTeam=(f:Franchise,pick=f.picks.length)=>{
  const round=Math.floor(pick/f.order.length),original=originalPick(f.order,pick)
  return f.rights?.[pickKey(f.year,round+1,original)]??original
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
  const club=pickTeam(f),captain=captainBio(club,f)
  const rng={rng:seed^Math.imul(f.picks.length+1,0x9e3779b1)}
  let best='',top=-Infinity
  for(const bio of availablePlayers(f)){
    const fit=bio[0]===MYSTERY_PLAYER?0:((10-captain[4])*bio[4]+(10-captain[6])*bio[6])*.06
    const score=value(bio)+fit+random(rng)*7
    if(score>top){best=bio[0];top=score}
  }
  const current=f.members[club]
  if(current.length>=rosterLimit-1&&current.every(name=>value(playerBio(name,f))>=value(playerBio(best,f))))return null
  return best
}

export function draftUntilTurn(f:Franchise,team:number,seed:number){
  while(f.phase==='draft'&&pickTeam(f)!==team)draftPlayer(f,cpuChoice(f,seed))
  if(f.phase==='cuts')for(const id of f.order){
    if(id===team)continue
    const row=f.members[id]
    const keep=new Set(row.map(n=>playerBio(n,f)).sort((a,b)=>Number(b[0]===FREDDIE)-Number(a[0]===FREDDIE)||byRating(a,b))
      .slice(0,rosterLimit-1).map(b=>b[0]))
    for(const name of row)if(!keep.has(name)){
      f.released.push(name)
      delete f.careers?.[name]
    }
    f.members[id]=row.filter(name=>keep.has(name))
  }
  if(f.phase==='cuts'&&(f.members[team]?.length??0)<rosterLimit)f.phase='season'
}

export function cutPlayer(f:Franchise,team:number,name:string){
  const row=f.members[team]
  if(f.phase!=='cuts'||row.length<rosterLimit||!row.includes(name))throw Error('Invalid roster cut')
  row.splice(row.indexOf(name),1)
  delete f.careers?.[name]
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
      !Array.isArray(f.members)||f.members.length!==teams.length||!f.members.every(a=>Array.isArray(a)&&a.length<=rosterLimit+2*count)||
      !Array.isArray(f.picks)||f.picks.length>draftRounds(f.year)*count)return false
  const conf=f.conferences
  if(conf!==undefined&&(!Array.isArray(conf)||conf.length!==2||
      !conf.every(row=>Array.isArray(row)&&row.length===count/2&&row.every(club))||
      new Set(conf.flat()).size!==count))return false
  if(!f.history.every((h,i)=>h&&h.year===i+1&&club(h.champion)&&Number.isInteger(h.rank)&&h.rank>=1&&h.rank<=count&&
    (h.qualified===undefined||typeof h.qualified==='boolean')&&
    [h.wins,h.losses].every(n=>Number.isInteger(n)&&n>=0)))return false
  const d=f.development
  if(d!==undefined&&(!d||!Number.isInteger(d.seed)||d.seed<0||d.seed>0xffffffff||
    !d.rookies||typeof d.rookies!=='object'||Array.isArray(d.rookies)||
    !Object.entries(d.rookies).every(([n,b])=>validRookie(b)&&b[0]===n&&!players.has(n)&&!captains.has(n))))return false
  const unique=(names:string[],allowFreddie=false)=>Array.isArray(names)&&names.every(name=>typeof name==='string'&&
    (allowFreddie&&name===FREDDIE||players.has(name)||!!d&&Object.hasOwn(d.rookies,name)))&&new Set(names).size===names.length
  const promoted=f.promotions
  if(promoted!==undefined&&(!promoted||typeof promoted!=='object'||Array.isArray(promoted)||
    !Object.keys(promoted).every(key=>String(Number(key))===key&&club(Number(key)))))return false
  const names=[...f.members.flat(),...Object.values(promoted??{})]
  const used=new Set([...names,...(Array.isArray(f.released)?f.released:[])])
  const selected=f.picks.filter((name):name is string=>name!==null)
  if(!unique(f.pool)||!unique(selected)||!unique(f.released,!!f.careers)||!unique(names,!!f.careers)||
      names.length+f.released.length!==used.size||f.picks.length>totalPicks(f))return false
  if(f.careers!==undefined){
    if(f.year===1||!f.careers||typeof f.careers!=='object'||Array.isArray(f.careers)||
      !f.members.some(row=>row.includes(FREDDIE))&&!f.released.includes(FREDDIE))return false
    const keys=new Set([...names.filter(n=>n!==FREDDIE),...ids.filter(id=>!promoted?.[id]).map(id=>'#'+id)])
    if(!Object.entries(f.careers).every(([key,c])=>keys.has(key)&&!selected.includes(key)&&validCareer(c,f.year)))return false
  }
  if(f.retirements!==undefined&&!Array.isArray(f.retirements))return false
  const replaced=new Set<number>(),retired=new Set<string>()
  for(const r of f.retirements??[]){
    if(!r||!club(r.team)||!Number.isInteger(r.year)||r.year<1||r.year>=f.year)return false
    if(captainBio(r.team)[0]===r.name){
      if(!promoted?.[r.team]||replaced.has(r.team))return false
      replaced.add(r.team)
    }else{
      if(!f.released.includes(r.name)||retired.has(r.name))return false
      retired.add(r.name)
    }
  }
  if(replaced.size!==Object.keys(promoted??{}).length)return false
  if(d?.waiting!==undefined&&(!unique(d.waiting)||d.waiting.some(n=>used.has(n)||f.pool.includes(n))))return false
  if(d&&Object.keys(d.rookies).some(n=>!used.has(n)&&!f.pool.includes(n)&&!d.waiting?.includes(n)))return false
  if(f.year===1&&(f.released.length||openingOrder(ids).some((id,i)=>id!==f.order[i])))return false
  if(f.pool.some(name=>used.has(name)!==f.picks.includes(name)))return false
  function validKey(key:string,minYear:number){
    const [year,round,id]=key.slice(1).split(':').map(Number)
    return key===pickKey(year,round,id)&&Number.isSafeInteger(year)&&year>=Math.max(2,minYear)&&
      year<=f.year+2&&(round===1||round===2)&&club(id)
  }
  if(f.rights!==undefined&&(!f.rights||typeof f.rights!=='object'||Array.isArray(f.rights)||
    !Object.entries(f.rights).every(([key,id])=>validKey(key,f.year)&&club(id))))return false
  const counts=f.members.map(()=>0)
  const owner=new Map<string,number>()
  if(f.careers){
    // The league assignment is an extra arrival before the draft. A full
    // club can keep him through both rounds, then cut back to eight.
    owner.set(FREDDIE,f.order[0])
    counts[f.order[0]]++
  }
  for(const [i,name] of f.picks.entries()){
    if(name===null)continue
    const id=pickTeam(f,i)
    if(!f.pool.includes(name)||retired.has(name))return false
    owner.set(name,id)
    counts[id]++
  }
  function validDeal(deal:NonNullable<Franchise['trades']>[number]){
    return deal && club(deal.other) && deal.other!==team &&
      (deal.week===undefined||Number.isSafeInteger(deal.week)&&deal.week>=0) &&
      Array.isArray(deal.give)&&Array.isArray(deal.receive)&&
      deal.give.length>0&&deal.receive.length>0&&deal.give.length<=2&&deal.receive.length<=2&&
      new Set([...deal.give,...deal.receive]).size===deal.give.length+deal.receive.length
  }
  if(f.offer!==undefined){
    const offer=f.offer
    if(!validDeal(offer)||f.phase!=='season'||!offer.week||'from' in offer)return false
    const owns=(id:number,key:string)=>typeof key==='string'&&(key.startsWith('@')?
      validKey(key,f.year+1)&&(f.rights?.[key]??Number(key.split(':')[2]))===id:f.members[id].includes(key))
    if(!offer.give.every(key=>owns(team,key))||!offer.receive.every(key=>owns(offer.other,key)))return false
  }
  if(f.trades!==undefined){
    if(!Array.isArray(f.trades))return false
    for(const deal of f.trades){
      if(!validDeal(deal))return false
      if(deal.from!==undefined&&(!club(deal.from)||deal.from===team||deal.from===deal.other||
        f.phase!=='season'||!deal.week))return false
      const sender=deal.from??team
      for(const [keys,from,to] of [[deal.give,sender,deal.other],[deal.receive,deal.other,sender]] as const){
        for(const key of keys){
          if(typeof key!=='string'||(owner.has(key)&&owner.get(key)!==from))return false
          if(key.startsWith('@')){
            if(!validKey(key,f.year+1)||(!owner.has(key)&&f.year===1&&Number(key.split(':')[2])!==from))return false
          }else{
            if(!used.has(key)||retired.has(key))return false
            counts[from]--;counts[to]++
          }
          owner.set(key,to)
        }
      }
    }
  }
  for(const [key,id] of owner){
    if(key.startsWith('@')){
      if((f.rights?.[key]??Number(key.split(':')[2]))!==id)return false
    }else if(!f.members[id].includes(key)&&!f.released.includes(key))return false
  }
  const done=f.picks.length===totalPicks(f)||selected.length===f.pool.length
  if(f.phase==='draft'?done||pickTeam(f)!==team:!done)return false
  if(f.phase==='cuts'&&f.members[team].length<rosterLimit)return false
  return f.members.every((row,id)=>{
    if(!club(id))return row.length===0
    if(f.year===1)return row.length===counts[id]&&(!done||row.length>0)
    const cutting=f.phase==='draft'||(f.phase==='cuts'&&id===team)
    return row.length>=1&&row.length<=(cutting?rosterLimit-1+Math.max(counts[id],0):rosterLimit-1)
  })
}
