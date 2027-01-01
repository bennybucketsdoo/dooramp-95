import assert from 'node:assert/strict'
import { test } from 'node:test'
import { annualDraft, availablePlayers, captainBio, clubRoster, draftPlayer, draftUntilTurn, finalSeason, openingDraft,
  pickTeam, totalPicks, validFranchise } from '../src/franchise.ts'
import type { Franchise } from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { FREDDIE, overall } from '../src/preset.ts'
import { advance, createSeason, nextGame, regularGames, validSeason } from '../src/season.ts'
import type { Season } from '../src/season.ts'
import { SeasonBook } from '../src/seasonSaves.ts'
import { exchange, tradeAssets, tradeOpen, tradeReview } from '../src/trades.ts'
import { defaults } from '../src/ui/settings.ts'
import { legacyDraft } from './draftFixtures.ts'

function league(inDraft=false){
  const seed=1995,f=openingDraft(seed),[team,other]=f.order
  const board=availablePlayers(f),star=board[0][0],rookie=board.filter(b=>b[12]!==undefined).at(-1)!
  draftPlayer(f,star)
  draftPlayer(f,rookie[0])
  draftUntilTurn(f,inDraft?team:-1,seed)
  const s=createSeason(team,seed,30,'pro',f.order.length,f)
  assert.ok(validSeason(s))
  return {s,f,team,other,star,rookie}
}

function store(){
  const slots=new Map<string,string>()
  return {getItem:(key:string)=>slots.get(key)??null,setItem:(key:string,value:string)=>slots.set(key,value)}
}

function nextDraft(f:Franchise){
  const year={year:f.year,champion:f.order[0],rank:1,wins:11,losses:4}
  return annualDraft(f,year,f.order.slice().reverse())
}

function reject(s:Season,other:number,give:string[],receive:string[]){
  const before=structuredClone(s)
  const review=tradeReview(s,other,give,receive)
  assert.equal(review.accepted,false)
  assert.ok(review.message)
  assert.throws(()=>exchange(s,other,give,receive))
  assert.deepEqual(s,before)
}

test('a draft trade survives reload, keeps the pick record and puts the incoming rookie in the lineup',()=>{
  const {s,f,team,other,star,rookie}=league(true)
  assert.ok(tradeOpen(s))
  const disk=store(),book=new SeasonBook(disk)
  book.start(s)
  book.trade(other,[star],[rookie[0]])
  const loaded=new SeasonBook(disk)
  assert.deepEqual(loaded.current,book.current)
  const after=loaded.current!.franchise!
  assert.deepEqual(after.picks,f.picks)
  assert.equal(pickTeam(after),team)
  assert.equal(after.members[other].filter(name=>name===star).length,1)
  assert.equal(after.members[team][0],rookie[0])
  assert.deepEqual(after.development!.rookies[rookie[0]],rookie)
  assert.deepEqual(availablePlayers(after),availablePlayers(f))
  while(loaded.current!.franchise!.phase==='draft')loaded.pick(availablePlayers(loaded.current!.franchise!)[0][0])
  const resumed=new SeasonBook(disk)
  resumed.prepare({...defaults(),benny:false})
  const game=createGame(resumed.setup())
  assert.equal(game.players[1].name,rookie[0])
  assert.ok(game.players[1].rookie)
  assert.ok(validSeason(resumed.current))
})

test('captains, stale ownership, repeated assets, out-of-range picks and oversized packages are rejected',()=>{
  const {s,f,team,other,star,rookie}=league()
  const give=[star],receive=[rookie[0]]
  const mine=tradeAssets(s,team)
  assert.ok(!mine.some(asset=>asset.key===captainBio(team)[0]))
  const picks=mine.filter(asset=>!asset.bio).map(asset=>asset.key)
  assert.deepEqual(new Set(picks),new Set([`@2:1:${team}`,`@2:2:${team}`,`@3:1:${team}`,`@3:2:${team}`]))
  reject(s,team,give,[f.members[team][1]])
  reject(s,other,[],receive)
  reject(s,other,give,[])
  reject(s,other,[captainBio(team)[0]],receive)
  reject(s,other,give,[captainBio(other)[0]])
  reject(s,other,[star,star],receive)
  reject(s,other,[picks[0],picks[0]],receive)
  reject(s,other,give,[rookie[0],rookie[0]])
  reject(s,other,[star,...picks.slice(0,2)],receive)
  for(const key of [`@1:1:${team}`,`@4:1:${team}`,`@2:3:${team}`,`@2:1:${other}`])reject(s,other,[key],receive)
  exchange(s,other,give,receive)
  reject(s,other,give,receive)
  const owners=f.members.flat()
  assert.equal(new Set(owners).size,owners.length)
  assert.ok(validSeason(s))
})

test('traded picks follow the original slot through the snake order and expire after use',()=>{
  const f=openingDraft(1995),[team,other]=f.order
  const s=createSeason(team,1995,30,'pro',f.order.length,f)
  assert.ok(tradeOpen(s))
  assert.equal(f.picks.length,0)
  const sent=`@2:1:${team}`,received=`@3:2:${other}`
  const disk=store(),book=new SeasonBook(disk)
  book.start(s)
  book.trade(other,[sent],[received])
  const saved=new SeasonBook(disk).current!
  assert.ok(validSeason(saved))
  assert.deepEqual(saved.franchise!.members,f.members)
  assert.ok(tradeAssets(saved,team).some(a=>a.key===received))
  assert.ok(tradeAssets(saved,other).some(a=>a.key===sent))
  assert.ok(!tradeAssets(saved,team).some(a=>a.key===sent))
  reject(saved,other,[sent],[`@2:2:${other}`])
  const altered=structuredClone(saved)
  altered.franchise!.rights![sent]=team
  assert.equal(validSeason(altered),false)
  draftUntilTurn(saved.franchise!,-1,s.seed)
  assert.ok(validSeason(saved))
  const second=nextDraft(saved.franchise!)
  const slot=second.order.indexOf(team)
  assert.equal(pickTeam(second,slot),other)
  assert.equal(pickTeam(second,totalPicks(second)-1-slot),team)
  draftUntilTurn(second,-1,1996)
  assert.ok(second.members[other].includes(second.picks[slot]!))
  assert.equal(second.members[other].length,6)
  assert.equal(second.members[team].length,4)
  assert.ok(validFranchise(second,team,second.order.length))
  const third=nextDraft(second),reverse=totalPicks(third)-1-third.order.indexOf(other)
  assert.ok(!Object.hasOwn(third.rights??{},sent))
  assert.equal(pickTeam(third,reverse),team)
  assert.equal(pickTeam(third,third.order.indexOf(team)),team)
  draftUntilTurn(third,-1,1997)
  assert.ok(third.members[team].includes(third.picks[reverse]!))
  assert.ok(validFranchise(third,team,third.order.length))
})

test('a player and a pick can buy one pick and trading a starter leaves a valid saved lineup',()=>{
  const {s,team,other,star}=league()
  const disk=store(),book=new SeasonBook(disk)
  book.start(s)
  book.trade(other,[star,`@3:2:${team}`],[`@2:1:${other}`])
  const loaded=new SeasonBook(disk),after=loaded.current!
  assert.ok(validSeason(after))
  assert.equal(clubRoster(after.franchise!,team).length,3)
  assert.equal(clubRoster(after.franchise!,other).length,5)
  assert.ok(after.franchise!.members[other].includes(star))
  loaded.prepare({...defaults(),benny:false})
  const starters=createGame(loaded.setup()).players.slice(0,2).map(p=>p.name)
  assert.equal(new Set(starters).size,2)
  assert.ok(!starters.includes(star))
  const next=nextDraft(after.franchise!)
  assert.equal(pickTeam(next,next.order.indexOf(other)),team)
})

test('the CPU weighs the same offer differently with two shooters versus two defenders',()=>{
  // Clark has better Defense than Mikey. Both have 3 Stamina.
  const give=['Clark Spens'],receive=['Mikey Wilson']
  for(const shooters of [true,false]){
    const f=legacyDraft(),[team,other]=f.order
    const partners=shooters?['Matt Shannon','Zach Collier']:['Greg McKenzie','Ben Martinsen']
    const rival=[...receive,...partners]
    const rest=f.pool.filter(name=>!give.includes(name)&&!rival.includes(name))
    draftPlayer(f,give[0])
    while(f.phase==='draft')draftPlayer(f,pickTeam(f)===other?rival.shift()!:rest.pop()!)
    const s=createSeason(team,1995,30,'pro',f.order.length,f)
    assert.ok(validSeason(s))
    const before=structuredClone(s),review=tradeReview(s,other,give,receive)
    assert.deepEqual(s,before)
    assert.equal(review.accepted,shooters)
    if(shooters)continue
    const counter=review.counter
    assert.ok(counter)
    assert.deepEqual(counter.receive,receive)
    assert.notDeepEqual(counter.give,give)
    assert.ok(tradeReview(s,other,counter.give,counter.receive).accepted)
    exchange(s,other,counter.give,counter.receive)
    assert.ok(validSeason(s))
  }
})

test('the CPU rejects a lopsided offer without a counter',()=>{
  const {s,team,other,star,rookie}=league()
  const rival={...s,team:other}
  reject(rival,team,[rookie[0]],[star])
  assert.equal(tradeReview(rival,team,[rookie[0]],[star]).counter,undefined)
})

test('Freddie keeps 100 OVR but buyers value only his remaining season',()=>{
  const {f,star,team:other}=league()
  const second=nextDraft(f),team=second.order[0]
  let s=createSeason(team,1996,30,'pro',second.order.length,second)
  const freddie=()=>tradeAssets(s,team).find(a=>a.key===FREDDIE)
  assert.equal(freddie()!.expiring,true)
  assert.equal(freddie()!.value,82)
  assert.equal(overall(freddie()!.bio!),100)
  reject(s,other,[FREDDIE],[star])
  const pick='@3:1:'+other
  const traded=structuredClone(s)
  exchange(traded,other,[FREDDIE],[pick])
  assert.ok(validSeason(traded))
  assert.equal(tradeAssets(traded,other).find(a=>a.key===FREDDIE)!.value,82)
  draftUntilTurn(second,-1,s.seed)
  const weeks=regularGames(s)
  assert.equal(weeks,15)
  for(let i=1;i<weeks;i++){
    s=advance(s,nextGame(s)!.home===team?[5,0]:[0,5],team)
    if(i===7)assert.equal(freddie()!.value,71)
    if(i===8)assert.equal(freddie()!.value,69)
  }
  assert.equal(freddie()!.value,60)
  // This season's last offer window includes a bid for Freddie with
  // one game left. The buyer must price in his offseason departure.
  const bid=s.franchise!.offer!
  assert.deepEqual(bid.give,[FREDDIE])
  assert.ok(tradeAssets(s,bid.other).find(a=>bid.receive.includes(a.key))!.value<70)
  assert.ok(tradeReview(s,bid.other,bid.give,bid.receive).accepted)
  assert.ok(validSeason(s))
  assert.equal(overall(freddie()!.bio!),100)
  const first=tradeAssets(s,other).find(a=>a.key.startsWith('@3:1:'))
  assert.ok(first)
  reject(s,other,[FREDDIE],[first.key])
  const counter=tradeReview(s,other,[FREDDIE],[first.key]).counter!
  assert.ok(tradeReview(s,other,counter.give,counter.receive).accepted)
  while(nextGame(s))s=advance(s)
  assert.ok(tradeOpen(s))
  assert.equal(freddie(),undefined)
  reject(s,other,[FREDDIE],[first.key])
})

test('the final year discount also applies to retiring players and expires after the Finals',()=>{
  let f=league().f
  for(let year=2;year<=12;year++){
    f=nextDraft(f)
    draftUntilTurn(f,-1,1995+year)
    const team=f.order.find(id=>f.members[id].some(name=>name!==FREDDIE&&finalSeason(f,name,id)))
    if(team==null)continue
    const s=createSeason(team,1995+year,30,'pro',f.order.length,f)
    const item=tradeAssets(s,team).find(a=>a.key!==FREDDIE&&a.expiring)
    assert.ok(item?.bio)
    assert.equal(item.value,Math.round(overall(item.bio)*.82))
    assert.ok(!tradeAssets({...s,champion:team},team).some(a=>a.key===item.key))
    return
  }
  assert.fail('No retiring players appeared during 12 seasons')
})

test('trades preserve a playable pair, respect the eight-player limit and allow only equal player counts during cuts',()=>{
  const {s,f,team,other,star}=league(true)
  draftPlayer(f,null)
  draftPlayer(f,null)
  draftUntilTurn(f,-1,s.seed)
  assert.equal(clubRoster(f,team).length,2)
  reject(s,other,[star],[`@2:2:${other}`])

  const second=nextDraft(league().f)
  draftUntilTurn(second,-1,s.seed)
  const third=nextDraft(second)
  draftUntilTurn(third,-1,s.seed)
  const full=createSeason(team,s.seed,30,'pro',third.order.length,third)
  assert.ok(validSeason(full))
  assert.equal(clubRoster(third,other).length,8)
  reject(full,other,[star],[`@4:2:${other}`])
  assert.ok(third.members[team].includes(FREDDIE))
  const fourth=nextDraft(third)
  assert.ok(!fourth.members[team].includes(FREDDIE))
  draftUntilTurn(fourth,team,s.seed)
  for(let i=0;i<2;i++){
    draftPlayer(fourth,availablePlayers(fourth)[0][0])
    draftUntilTurn(fourth,team,s.seed)
  }
  const cuts=createSeason(team,s.seed,30,'pro',fourth.order.length,fourth)
  assert.equal(fourth.phase,'cuts')
  assert.ok(tradeOpen(cuts))
  reject(cuts,other,[star],[`@5:2:${other}`])
  const before=clubRoster(fourth,team).length
  assert.equal(before,9) // Eight minus Freddie plus two draft picks.
  const target=tradeAssets(cuts,other).filter(a=>a.bio).sort((a,b)=>a.value-b.value)[0]
  exchange(cuts,other,[star],[target.key])
  assert.equal(clubRoster(fourth,team).length,before)
  assert.equal(fourth.phase,'cuts')
  assert.ok(validSeason(cuts))
})

test('trades close throughout the playoffs and reopen after the championship',()=>{
  let {s,other,star,rookie}=league()
  assert.ok(!tradeOpen(createSeason(0,1995,30,'pro')))
  const stages=new Set<string>()
  while(nextGame(s)){
    const game=nextGame(s)!
    if(game.stage==='regular')assert.ok(tradeOpen(s))
    else{
      if(!stages.has(game.stage))reject(s,other,[star],[rookie[0]])
      stages.add(game.stage)
      assert.equal(tradeOpen(s),false)
    }
    s=advance(s,game.home===s.team?[6,0]:[0,6],s.team)
  }
  assert.deepEqual([...stages],['quarter','semi','final'])
  assert.equal(s.champion,s.team)
  assert.ok(tradeOpen(s))
  exchange(s,other,[star],[rookie[0]])
  assert.ok(validSeason(s))
})
