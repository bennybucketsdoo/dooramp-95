import assert from 'node:assert/strict'
import { test } from 'node:test'
import { captainBio, draftUntilTurn, originalPick, pickKey, pickTeam, totalPicks } from '../src/franchise.ts'
import { advance, createFranchise, nextGame, nextYear, regularGames, validSeason } from '../src/season.ts'
import { SeasonBook } from '../src/seasonSaves.ts'
import { exchange, tradeAssets, tradeReview, weeklyTrades } from '../src/trades.ts'

function league(seed=1){
  const s=createFranchise(0,seed,30,'pro')
  draftUntilTurn(s.franchise!,-1,seed)
  return s
}

function disk(){
  const slots=new Map<string,string>()
  return {getItem:(k:string)=>slots.get(k)??null,setItem:(k:string,v:string)=>slots.set(k,v)}
}

test('a pending CPU bid survives a reload, expires at the next game and requires explicit acceptance',()=>{
  const s=league(),before=s.franchise!,store=disk(),book=new SeasonBook(store)
  book.start(s)
  book.simulate()
  const saved=book.current!,offer=saved.franchise!.offer!
  assert.ok(offer && offer.week===1)
  assert.deepEqual(saved.franchise!.members,before.members)
  const reopened=new SeasonBook(store)
  assert.deepEqual(reopened.current,saved)
  const {other,give,receive}=offer
  assert.ok(tradeReview(saved,other,give,receive).accepted)
  const expired=advance(saved)
  assert.equal(expired.franchise!.offer,undefined)
  assert.deepEqual(expired.franchise!.members,before.members)
  reopened.declineOffer()
  const declined=new SeasonBook(store).current!.franchise!
  assert.equal(declined.offer,undefined)
  assert.deepEqual(declined.members,before.members)
  assert.deepEqual(declined.rights,before.rights)
  book.trade(other,give,receive)
  const accepted=new SeasonBook(store).current!
  assert.deepEqual(accepted,book.current)
  assert.equal(accepted.franchise!.offer,undefined)
  assert.deepEqual(accepted.franchise!.trades,[offer])
  assert.ok(tradeAssets(accepted,other).some(a=>a.key===give[0]))
  assert.ok(tradeAssets(accepted,s.team).some(a=>a.key===receive[0]))
  assert.deepEqual(saved.franchise!.offer,offer)
  assert.throws(()=>exchange(accepted,other,give,receive))
})

test('weekly offers and CPU deals are deterministic, fairly valued and do not move the user’s assets',()=>{
  for(const seed of [0,1,95,1995]){
    let s=league(seed)
    const owned=tradeAssets(s,s.team),moved=new Set<string>()
    const bids:number[]=[],deals:number[]=[]
    const weeks=regularGames(s)
    assert.equal(weeks,15)
    for(let week=1;week<=weeks;week++){
      const previous=s,match=nextGame(s)!
      assert.equal(match.stage,'regular')
      s=advance(s,match.home===s.team?[5,0]:[0,5],s.team)
      assert.ok(validSeason(JSON.parse(JSON.stringify(s))))
      assert.deepEqual(tradeAssets(s,s.team),owned)
      const f=s.franchise!,bid=f.offer,deal=f.trades?.at(-1)
      if(bid){
        bids.push(week)
        assert.equal(bid.week,week)
        assert.deepEqual(advance(previous).franchise!.offer,bid)
        assert.ok(tradeReview(s,bid.other,bid.give,bid.receive).accepted)
      }
      if(deal?.week!==week)continue
      deals.push(week)
      const {from,other,give,receive}=deal
      assert.notEqual(from,s.team)
      assert.notEqual(other,s.team)
      assert.notEqual(from,other)
      assert.deepEqual(advance(previous).franchise!.trades,f.trades)
      assert.ok(tradeReview({...previous,team:from!},other,give,receive).accepted)
      assert.ok(tradeReview({...previous,team:other},from!,receive,give).accepted)
      for(const [keys,to] of [[give,other],[receive,from!]] as const)for(const key of keys){
        assert.ok(!moved.has(key))
        moved.add(key)
        assert.ok(tradeAssets(s,to).some(a=>a.key===key))
        assert.notEqual(captainBio(to)[0],key)
      }
    }
    // A market cycle has two offer weeks, then two CPU trade weeks.
    // The playoffs close the market after the fourth offer window.
    assert.deepEqual(bids.map(week=>Math.floor((week-1)/2)),[0,2,4,6])
    assert.deepEqual(deals.map(week=>Math.floor((week-1)/2)),[1,3,5])
    assert.equal(nextGame(s)?.stage,'quarter')
    assert.equal(s.franchise!.offer,undefined)
    const rosters=structuredClone(s.franchise!.members)
    while(nextGame(s))s=advance(s)
    assert.equal(s.franchise!.offer,undefined)
    assert.equal(s.franchise!.trades!.length,deals.length)
    assert.deepEqual(s.franchise!.members,rosters)
    const next=nextYear(s),draft=next.franchise!
    assert.equal(draft.trades,undefined)
    assert.equal(draft.offer,undefined)
    for(let i=0;i<totalPicks(draft);i++){
      const origin=originalPick(draft.order,i),round=Math.floor(i/draft.order.length)+1
      assert.equal(pickTeam(draft,i),s.franchise!.rights?.[pickKey(2,round,origin)]??origin)
    }
    draftUntilTurn(draft,-1,next.seed)
    assert.ok(validSeason(next))
  }
})

test('two extra picks acquired after the championship survive other CPU trades and the next draft',()=>{
  let s=league(0)
  while(nextGame(s))s=advance(s)
  const outgoing=tradeAssets(s,s.team).filter(a=>a.bio).sort((a,b)=>b.value-a.value)
  let count=0
  for(const other of s.franchise!.order){
    const pick=tradeAssets(s,other).find(a=>a.key.startsWith('@2:2:'))
    if(!pick)continue
    const give=[outgoing[count].key],receive=[pick.key]
    if(!tradeReview(s,other,give,receive).accepted)continue
    exchange(s,other,give,receive)
    if(++count===2)break
  }
  assert.equal(count,2)
  assert.ok(validSeason(s))
  const next=nextYear(s),f=next.franchise!
  const slots=Array.from({length:totalPicks(f)},(_,i)=>i).filter(i=>pickTeam(f,i)===s.team)
  assert.equal(slots.length,4)
  assert.ok(validSeason(next))
  draftUntilTurn(f,-1,next.seed)
  for(const i of slots)assert.ok(f.members[s.team].includes(f.picks[i]!))
  assert.ok(validSeason(next))
})

test('draft windows stay quiet and invalid senders, stale market dates or tampered offers cannot load',()=>{
  const draft=createFranchise(0,1,30,'pro'),before=structuredClone(draft)
  for(let i=1;i<=10;i++)weeklyTrades(draft,i)
  assert.deepEqual(draft,before)
  const s=advance(league()),stale=structuredClone(s),forged=structuredClone(s)
  stale.franchise!.offer!.week++
  forged.franchise!.offer!.give=[captainBio(s.team)[0]]
  assert.equal(validSeason(stale),false)
  assert.equal(validSeason(forged),false)
  const active=advance(advance(s)),deal=active.franchise!.trades![0]
  assert.ok(validSeason(active))
  const clone=structuredClone(active)
  clone.franchise!.trades![0].from=deal.other
  assert.equal(validSeason(clone),false)
  deal.week=99
  assert.equal(validSeason(active),false)
})
