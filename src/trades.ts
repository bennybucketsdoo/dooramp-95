import { teams } from './fixture.ts'
import { clubRoster, pickKey, pickTeam, rosterLimit, totalPicks } from './franchise.ts'
import { MYSTERY_PLAYER, overall } from './preset.ts'
import type { Bio } from './preset.ts'
import { rookieRange } from './rookies.ts'
import type { Season } from './season.ts'

export interface TradeAsset {key:string;label:string;bio?:Bio;value:number}
interface Review {accepted:boolean;message:string;counter?:{give:string[];receive:string[]}}

export function tradeOpen(s:Season){
  return !!s.franchise&&(s.champion!=null||!s.games.some(g=>g.stage!=='regular'))
}

export function tradeAssets(s:Season,club:number):TradeAsset[]{
  const f=s.franchise
  if(!f?.order.includes(club))return []
  const list:TradeAsset[]=clubRoster(f,club).slice(1).map(bio=>({
    key:bio[0],label:bio[0],bio,value:bio[0]===MYSTERY_PLAYER?50:overall(bio),
  }))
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
  const room=(id:number,change:number)=>{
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
  const balanced=(a:TradeAsset[],b:TradeAsset[])=>{
    const change=b.filter(x=>x.bio).length-a.filter(x=>x.bio).length
    return room(s.team,change)&&room(other,-change)
  }
  if(!balanced(own,rival))return no(f.phase==='cuts'?'Swap equal numbers of players during cuts.':'Both teams need room for 2 to 8 players.')
  const sum=(items:TradeAsset[])=>items.reduce((total,a)=>total+worth(a,lineup),0)
  const need=sum(rival),offer=sum(own)
  if(offer>=need*.94)return {accepted:true,message:'Trade accepted.'}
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
      if(value>=need*.94&&value<best){counter=proposal;best=value}
    }
  }
  if(counter)return {accepted:false,message:'They have a counteroffer.',counter:{give:counter.map(a=>a.key),receive:[...receive]}}
  return no('They prefer their current lineup.')
}

export function exchange(s:Season,other:number,give:string[],receive:string[]){
  const review=tradeReview(s,other,give,receive)
  if(!review.accepted)throw Error(review.message)
  const f=s.franchise!
  for(const [club,outgoing,incoming] of [[s.team,give,receive],[other,receive,give]] as const){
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
  f.trades.push({other,give:[...give],receive:[...receive]})
}
