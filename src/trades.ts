import { teams } from './fixture.ts'
import { clubRoster, finalSeason, pickKey, pickTeam, rosterLimit, totalPicks } from './franchise.ts'
import type { Franchise } from './franchise.ts'
import { random } from './game/model.ts'
import { FREDDIE, MYSTERY_PLAYER, overall } from './preset.ts'
import type { Bio } from './preset.ts'
import { rookieRange } from './rookies.ts'
import type { Season } from './season.ts'

export interface TradeAsset {key:string;label:string;bio?:Bio;value:number;expiring?:boolean}
export interface TradeOffer {other:number;give:string[];receive:string[];week:number}
interface Review {accepted:boolean;message:string;counter?:{give:string[];receive:string[]}}

export function tradeOpen(s:Season){
  return !!s.franchise&&(s.champion!=null||!s.games.some(g=>g.stage!=='regular'))
}

// A one-season player starts at 82% of normal value. Even the last
// regular-season game leaves a potential playoff run with the buyer.
function rentalFactor(s:Season,club:number){
  const schedule=s.games.filter(g=>g.stage==='regular'&&(g.home===club||g.away===club))
  return .58+.24*schedule.filter(g=>!g.score).length/schedule.length
}

export function tradeAssets(s:Season,club:number):TradeAsset[]{
  const f=s.franchise
  if(!f?.order.includes(club))return []
  const retired=new Set(s.injuries?.filter(i=>i.games==='career').map(i=>i.name))
  const list:TradeAsset[]=[]
  for(const bio of clubRoster(f,club).slice(1)){
    const key=bio[0],expiring=key===FREDDIE||finalSeason(f,key,club)
    if(retired.has(key)||expiring&&s.champion!=null)continue
    const rating=key===MYSTERY_PLAYER?50:overall(bio)
    const value=expiring?Math.round(rating*rentalFactor(s,club)):rating
    list.push({key,label:key,bio,value,expiring})
  }
  for(let year=f.year+1;year<=f.year+2;year++){
    const [min,max]=rookieRange(year)
    for(const round of [1,2])for(const origin of f.order){
      const key=pickKey(year,round,origin)
      if((f.rights?.[key]??origin)!==club)continue
      // A future pick is an estimate, never a peek at the incoming class.
      const expected=min+(max-min)*(round===1?.74:.26)
      const value=Math.round(expected-(year-f.year-1)*4)
      list.push({key,label:'Y'+year+' R'+round+' • '+teams[origin].short,value})
    }
  }
  return list
}

// Compare players against the teammates staying behind. Use the same
// baseline for both packages so the CPU can weigh a trade against a need.
function worth(asset:TradeAsset,rest:Bio[]){
  const b=asset.bio
  let rating=asset.value
  if(b&&b[0]!==MYSTERY_PLAYER){
    const mean=(i:2|3|4|5|6|7)=>rest.reduce((n,p)=>n+(p[0]===MYSTERY_PLAYER?5:p[i]),0)/rest.length
    const fit=([2,3,4,5,6,7] as const).reduce((n,i)=>n+(b[i]-5)*(6-mean(i)),0)
    rating+=Math.max(-3,Math.min(3,fit*.055))+(b[8]-2)*.65
  }
  // Two reserves need to provide enough value to replace a starter.
  return Math.pow(2,(rating-65)/16)
}

function room(f:Franchise,id:number,change:number){
  const n=f.members[id].length
  if(!change)return true
  if(n+change<1||n+change>=rosterLimit||f.phase==='cuts')return false
  if(f.year===1&&f.phase==='draft'){
    let remaining=0
    for(let i=f.picks.length;i<totalPicks(f);i++)if(pickTeam(f,i)===id)remaining++
    return n+change+remaining<rosterLimit
  }
  return true
}
const minimum=.94

export function tradeReview(s:Season,other:number,give:string[],receive:string[]):Review{
  const f=s.franchise
  const no=(message:string):Review=>({accepted:false,message})
  if(!f||!tradeOpen(s))return no('Trading is closed during the playoffs.')
  if(other===s.team||!f.order.includes(other))return no('Choose another team.')
  const ours=tradeAssets(s,s.team),theirs=tradeAssets(s,other)
  const valid=(keys:string[],items:TradeAsset[])=>keys.length>0&&keys.length<=2&&
    new Set(keys).size===keys.length&&keys.every(k=>items.some(a=>a.key===k))
  if(!valid(give,ours)||!valid(receive,theirs))return no('Choose up to two available assets per team.')
  const own=ours.filter(a=>give.includes(a.key)),rival=theirs.filter(a=>receive.includes(a.key))
  const lineup=clubRoster(f,other).filter(([name])=>!receive.includes(name))
  const balanced=(a:TradeAsset[],b:TradeAsset[])=>{
    const change=b.filter(x=>x.bio).length-a.filter(x=>x.bio).length
    return room(f,s.team,change)&&room(f,other,-change)
  }
  if(!balanced(own,rival))return no(f.phase==='cuts'?'Swap equal numbers of players during cuts.':'Both teams need room for 2 to 8 players.')
  const sum=(items:TradeAsset[])=>items.reduce((total,a)=>total+worth(a,lineup),0)
  const need=sum(rival),offer=sum(own)
  if(offer>=need*minimum)return {accepted:true,message:'Trade accepted.'}
  if(offer<need*.36)return no('They want much more for that return.')
  // Keep the requested return intact. Ask for the smallest suitable change
  // to the offer, including one more asset if there is a spare slot.
  let counter:TradeAsset[]|undefined,best=need*1.34
  for(const a of ours){
    if(give.includes(a.key))continue
    for(let i=0;i<Math.min(2,own.length+1);i++){
      const proposal=own.slice()
      proposal[i]=a
      if(!balanced(proposal,rival))continue
      const value=sum(proposal)
      if(value>=need*minimum&&value<best){counter=proposal;best=value}
    }
  }
  if(counter)return {accepted:false,message:'They have a counteroffer.',counter:{give:counter.map(a=>a.key),receive:[...receive]}}
  return no('They prefer their current lineup.')
}

export function exchange(s:Season,other:number,give:string[],receive:string[]){
  const review=tradeReview(s,other,give,receive)
  if(!review.accepted)throw Error(review.message)
  const f=s.franchise!
  transfer(f,s.team,{other,give,receive,week:gamesPlayed(s)})
  delete f.offer
}

function transfer(f:Franchise,team:number,deal:TradeOffer,from?:number){
  const {other,give,receive}=deal,sender=from??team
  for(const [club,outgoing,incoming] of [[sender,give,receive],[other,receive,give]] as const){
    const arrived=incoming.filter(k=>!k.startsWith('@'))
    const updated:string[]=[]
    for(const name of f.members[club]){
      if(!outgoing.includes(name))updated.push(name)
      else if(arrived.length)updated.push(arrived.shift()!)
    }
    f.members[club]=[...updated,...arrived]
    for(const k of incoming)if(k.startsWith('@')){
      f.rights??={}
      if(Number(k.split(':')[2])===club)delete f.rights[k]
      else f.rights[k]=club
    }
  }
  f.trades??=[]
  f.trades.push({...deal,...(from===undefined?{}:{from}),give:[...give],receive:[...receive]})
}

const gamesPlayed=(s:Season)=>s.games.filter(g=>g.stage==='regular'&&g.score&&(g.home===s.team||g.away===s.team)).length

/** Called after the franchise ledger and fixture list have been validated. */
export function validTradeOffer(s:Season){
  const f=s.franchise
  if(!f?.offer&&!f?.trades?.length)return true
  const week=gamesPlayed(s)
  let last=0
  for(const trade of f.trades??[]){
    if(trade.week===undefined)continue // Legacy deals predate weekly news.
    if(trade.week<last||trade.week>week)return false
    last=trade.week
  }
  const bid=f.offer
  return !bid || (bid.week===week&&s.champion===undefined&&tradeReview(s,bid.other,bid.give,bid.receive).accepted)
}

// Look for a player who fills a gap, or a prospect in exchange for a
// future selection. Compare each side with its own remaining teammates,
// so a deal the second manager would reject never goes through.
function propose(s:Season,week:number,clubs:number[],incoming:boolean,rng:{rng:number}){
  const f=s.franchise!
  const moved=new Set((f.trades??[]).filter(t=>!incoming||week-(t.week??0)<5)
    .flatMap(t=>[...t.give,...t.receive]))
  const lists=new Map(clubs.map(id=>{
    const roster=clubRoster(f,id)
    return [id,tradeAssets(s,id).filter(a=>!moved.has(a.key)).map(asset=>{
      const rest=roster.filter(b=>b[0]!==asset.key)
      return {asset,rest,value:worth(asset,rest)}
    })]
  }))
  let best:{from:number;deal:TradeOffer;score:number}|undefined
  for(let i=0;i<clubs.length-1;i++){
    const from=clubs[i]
    for(let j=i+1;j<clubs.length;j++){
      const other=clubs[j]
      for(const a of lists.get(from)!)for(const b of lists.get(other)!){
        if(!a.asset.bio&&!b.asset.bio)continue
        if(Math.abs(a.asset.value-b.asset.value)>9)continue
        const change=Number(!!b.asset.bio)-Number(!!a.asset.bio)
        if(!room(f,from,change)||!room(f,other,-change))continue
        const ours=worth(b.asset,a.rest)/a.value,theirs=worth(a.asset,b.rest)/b.value
        if(theirs<minimum||ours<(incoming?.88:minimum)||ours*theirs<.99)continue
        const score=ours*theirs+random(rng)*.16
        if(!best||score>best.score){
          best={score,from,deal:{other,give:[a.asset.key],receive:[b.asset.key],week}}
        }
      }
      if(incoming&&best)return best
    }
    if(incoming||best)break
  }
  return best
}

/** One independent, seeded market per four-week stretch. Quotes expire
 * at the next game, including the regular-season finale. */
export function weeklyTrades(s:Season,week:number){
  const f=s.franchise
  if(!f)return
  delete f.offer
  if(!f.conferences||f.phase!=='season'||week<1||s.champion!=null||!tradeOpen(s))return
  const block=Math.floor((week-1)/4),slot=(week-1)%4
  const rng={rng:Math.imul(s.seed,0x9e3779b1)^Math.imul(block+1,0x85ebca6b)}
  const incoming=slot<2
  if(slot!==(incoming?0:2)+Math.floor(random(rng)*2))return
  const clubs=f.order.filter(id=>id!==s.team)
  for(let i=clubs.length-1;i>0;i--){
    const j=Math.floor(random(rng)*(i+1)),tmp=clubs[i]
    clubs[i]=clubs[j];clubs[j]=tmp
  }
  if(incoming)clubs.unshift(s.team)
  const proposal=propose(s,week,clubs,incoming,rng)
  if(!proposal)return
  if(incoming)f.offer=proposal.deal
  else transfer(f,s.team,proposal.deal,proposal.from)
}
