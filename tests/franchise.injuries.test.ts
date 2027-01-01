import { test } from 'node:test'
import assert from 'node:assert/strict'
import { availablePlayers, captainBio, clubRoster, draftPlayer, draftUntilTurn } from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { availableRoster, forfeitTeam, healthReport } from '../src/health.ts'
import { advance, createFranchise, nextGame, nextYear, regularGames, simulateFixture, validSeason } from '../src/season.ts'
import { SeasonBook } from '../src/seasonSaves.ts'
import { defaults } from '../src/ui/settings.ts'
import { tradeAssets } from '../src/trades.ts'
import type { MatchInjury } from '../src/injury.ts'
import type { Season } from '../src/season.ts'

function league(seed=1,short=false){
  const s=createFranchise(0,seed,120,'pro'),f=s.franchise!
  if(short)while(f.phase==='draft'){
    draftPlayer(f,f.members[s.team].length?null:availablePlayers(f)[0][0])
    draftUntilTurn(f,s.team,seed)
  }
  else draftUntilTurn(f,-1,seed)
  return s
}

function win(s:Season,playedInjuries:MatchInjury[]=[]){
  return advance(s,nextGame(s)!.home===s.team?[3,1]:[1,3],s.team,{playedInjuries})
}

test('a short club forfeits on the spot and until the injured player is available, including after reload',()=>{
  const s=league(3,true),team=s.team,full=clubRoster(s.franchise!,team)
  assert.equal(full.length,2)
  const disk=new Map<string,string>()
  const open=()=>new SeasonBook({getItem:k=>disk.get(k)??null,setItem:(k,v)=>{disk.set(k,v)}})
  const book=open()
  book.start(s)
  book.prepare(defaults())
  const events:MatchInjury[]=[{team,name:full[0][0],kind:'sprained ankle',games:3}]
  book.record([0,1],1,events,0)
  const first=book.current!
  book.record([0,1],1,events,0)
  assert.deepEqual(book.current,first)
  assert.deepEqual(availableRoster(first,team),[full[1]])
  const reloaded=open()
  for(let n=0;n<3;n++){
    const s=reloaded.current!,game=nextGame(s)!
    assert.equal(forfeitTeam(s,game),team)
    assert.equal(healthReport(s,team)[0].remaining,3-n)
    assert.deepEqual(simulateFixture(s,game),game.home===team?[0,1]:[1,0])
    reloaded.simulate()
    assert.ok(validSeason(reloaded.current))
  }
  assert.equal(reloaded.current!.games.filter(g=>g.forfeit===team&&g.winner!==team).length,4)
  assert.deepEqual(availableRoster(reloaded.current!,team),full)
  const back=open()
  back.prepare(defaults())
  assert.deepEqual(back.setup().lineups![0],[0,1])
  assert.equal(createGame(back.setup()).players[0].name,full[0][0])
})

test('a trade moves recovery to the new club and preserves the original injury report',()=>{
  const book=new SeasonBook(),s=league()
  book.start(s)
  book.prepare(defaults())
  const offer=win(s).franchise!.offer!,team=s.team,name=offer.give[0]
  assert.ok(s.franchise!.members[team].includes(name))
  book.record([8,3],0,[{team,name,kind:'strained calf',games:2}])
  book.trade(offer.other,offer.give,offer.receive)
  assert.ok(validSeason(book.current))
  assert.equal(healthReport(book.current!,team).length,0)
  assert.equal(healthReport(book.current!,offer.other).find(i=>i.name===name)?.remaining,2)
  assert.ok(!availableRoster(book.current!,offer.other).some(b=>b[0]===name))
  book.simulate()
  assert.equal(healthReport(book.current!,offer.other).find(i=>i.name===name)?.remaining,1)
  book.simulate()
  const history=book.current!.injuries!.find(i=>i.name===name)!
  assert.equal(history.team,team)
  assert.deepEqual(history.cleared,{team:offer.other,stage:'regular',round:3})
  assert.ok(availableRoster(book.current!,offer.other).some(b=>b[0]===name))
  assert.ok(validSeason(book.current))
})

test('a late injury counts games across playoff series and the offseason clears reports',()=>{
  let s=league(7)
  const team=s.team,name=captainBio(team)[0]
  const weeks=regularGames(s)
  for(let i=1;i<weeks;i++)s=win(s)
  assert.equal(nextGame(s)?.stage,'regular')
  assert.equal(nextGame(s)?.round,weeks)
  s=win(s,[{team,name,kind:'sprained ankle',games:3}])
  for(const stage of ['quarter','quarter','semi']){
    assert.equal(nextGame(s)?.stage,stage)
    assert.ok(!availableRoster(s,team).some(b=>b[0]===name))
    s=win(s)
    assert.ok(validSeason(s))
  }
  assert.deepEqual(s.injuries!.find(i=>i.name===name&&i.team===team)!.cleared,{team,stage:'semi',round:1})
  assert.equal(availableRoster(s,team)[0][0],name)
  s=win(s,[{team,name,kind:'torn hamstring',games:'season'}])
  while(nextGame(s)){
    assert.equal(nextGame(s)?.stage,'final')
    assert.ok(!availableRoster(s,team).some(b=>b[0]===name))
    s=win(s)
  }
  assert.ok(validSeason(s))
  assert.deepEqual(healthReport(s,team),[])
  const next=nextYear(s)
  assert.equal(next.injuries,undefined)
  assert.equal(availableRoster(next,team)[0][0],name)
})

test('a career ending removes a player from the market, next year’s starters and future drafts',()=>{
  let s=league(31)
  const team=s.team,name=clubRoster(s.franchise!,team)[1][0]
  s=win(s,[{team,name,kind:'severe knee injury',games:'career'}])
  while(nextGame(s)){
    assert.ok(!availableRoster(s,team).some(b=>b[0]===name))
    assert.ok(!tradeAssets(s,team).some(a=>a.key===name))
    s=win(s)
  }
  const book=new SeasonBook()
  book.start(s)
  book.startNextYear()
  const next=book.current!,f=next.franchise!
  assert.ok(validSeason(next))
  assert.ok(!f.members.flat().includes(name)&&!f.pool.includes(name))
  assert.ok(f.retirements?.some(r=>r.name===name&&r.year===1))
  draftUntilTurn(f,-1,next.seed)
  book.prepare(defaults())
  assert.ok(!createGame(book.setup()).players.some(p=>p.name===name))
})

test('simulated injuries are repeatable, independent of score rolls and bounded per club',()=>{
  let s=league(55)
  while(nextGame(s)){
    const fixture=nextGame(s)!,score=simulateFixture(s,fixture)
    const after=advance(s)
    assert.deepEqual(after.games[s.games.indexOf(fixture)].score,score)
    const events=after.injuries?.filter(i=>i.stage===fixture.stage&&i.week===fixture.round)??[]
    assert.equal(new Set(events.map(e=>e.team)).size,events.length)
    assert.deepEqual(after,advance(s))
    assert.ok(validSeason(after))
    s=after
  }
  assert.ok(s.injuries?.some(i=>i.games))
  assert.ok(s.injuries?.some(i=>!i.games))
  const bad=structuredClone(s)
  bad.injuries![0].remaining=20
  assert.equal(validSeason(bad),false)
  bad.injuries![0].kind='bruised knee'
  bad.injuries![0].remaining=1
  bad.injuries![0].games=6
  assert.ok(!validSeason(bad))
})
