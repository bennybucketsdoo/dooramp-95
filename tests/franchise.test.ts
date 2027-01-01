import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extraProfiles } from '../src/extras.ts'
import { teams } from '../src/fixture.ts'
import { FREDDIE, ROSTER, overall } from '../src/preset.ts'
import { annualDraft, availablePlayers, canPass, captainBio, clubRoster, draftClass, draftPlayer,
  draftRounds, draftUntilTurn, franchiseClubs, openingDraft, openingOrder, pickTeam, totalPicks } from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { edition } from '../src/game/paper.ts'
import { teamCourt } from '../src/courts.ts'
import { advance, clubs, conferenceIndex, conferenceStandings, createFranchise, createSeason, franchiseGames, nextGame, nextYear,
  regularGames, seasonClubs, seriesPairings, simulateNext, standings, validSeason } from '../src/season.ts'
import type { Season } from '../src/season.ts'
import { SeasonBook, slotKey, winterdomeKey } from '../src/seasonSaves.ts'
import { defaults } from '../src/ui/settings.ts'
import { legacyDraft, openingDraftWith } from './draftFixtures.ts'

const jolly=teams.findIndex(t=>t.logo==='jackracker')
function memory(){
  const disk=new Map<string,string>()
  return {getItem:(k:string)=>disk.get(k)??null,setItem:(k:string,v:string)=>{disk.set(k,v)}}
}

function roundTrip(s:Season){
  const parsed=JSON.parse(JSON.stringify(s))
  assert.ok(validSeason(parsed))
  return parsed
}
function finishYear(s:Season){
  let games=0
  while(nextGame(s)){
    s=simulateNext(s,[0,1])
    assert.ok(++games<=regularGames(s)+11)
  }
  assert.ok(s.champion!=null)
  return s
}

test('new leagues draw two stable conferences, skip the 2025 Mice and play 15 rounds without byes',()=>{
  const mice=teams.findIndex(t=>t.logo==='mice25')
  assert.ok(ROSTER.mice25.length>1)
  assert.throws(()=>createFranchise(mice,1995,120,'pro'),RangeError)
  const s=createFranchise(16,1995,120,'pro'),ids=seasonClubs(s)
  const f=s.franchise!,groups=f.conferences!
  assert.equal(ids.length,16)
  assert.deepEqual(ids,clubs().filter(id=>id!==mice))
  assert.deepEqual(clubRoster(f,mice),[])
  assert.deepEqual(groups.map(g=>g.length),[8,8])
  assert.deepEqual(groups,openingDraft(1995).conferences)
  assert.notDeepEqual(groups,openingDraft(1996).conferences)
  assert.deepEqual(new Set(groups.flat()),new Set(ids))
  assert.equal(franchiseGames,15)
  assert.equal(regularGames(s),15)
  assert.equal(s.games.length,120)
  for(let round=1;round<=15;round++){
    const games=s.games.filter(g=>g.round===round)
    assert.equal(games.length,8)
    assert.deepEqual(new Set(games.flatMap(g=>[g.home,g.away])),new Set(ids))
  }
  for(const team of ids){
    const opponents=ids.filter(id=>id!==team)
    const games=s.games.filter(g=>g.home===team||g.away===team)
    const foes=games.map(g=>g.home===team?g.away:g.home)
    assert.equal(foes.length,15)
    assert.ok([7,8].includes(games.filter(g=>g.home===team).length))
    assert.deepEqual(new Set(foes),new Set(opponents))
    assert.equal(conferenceStandings(s,team).length,8)
  }
  roundTrip(s)
  groups[0][0]=groups[1][0]
  assert.equal(validSeason(s),false)
  groups[0][0]=mice
  assert.equal(validSeason(s),false)
})

test('early 22-game saves keep every result while dropping future rematches, later saves finish intact',()=>{
  const seed=326,draft=openingDraft(seed)
  draftUntilTurn(draft,-1,seed)
  let season=createSeason(0,seed,15,'pro',draft.order.length,draft,'conference')
  const disk=memory()
  for(let week=1;week<=17;week++){
    season=simulateNext(season,[0,1])
    if(week!==8 && week!==17)continue
    new SeasonBook(disk).start(season)
    const saved=new SeasonBook(disk).current!
    assert.equal(regularGames(saved),week===8?15:22)
    assert.deepEqual(saved.games.filter(g=>g.score),season.games.filter(g=>g.score))
    assert.equal(nextGame(saved)?.round,week+1)
    assert.ok(validSeason(saved))
  }
  assert.equal(regularGames(nextYear(finishYear(season))),15)
})

test('all five Grand Finals games, including away dates and simulated newspapers, use Winterdome',()=>{
  let s=createFranchise(0,172,30,'pro')
  draftUntilTurn(s.franchise!,-1,s.seed)
  const finals=[]
  for(let n=0;nextGame(s)&&n<26;n++){
    const game=nextGame(s)!
    const book=new SeasonBook(memory())
    book.start(s)
    book.prepare(defaults())
    const final=game.stage==='final'
    const court=final?'winterdome':teamCourt(teams[game.home])
    assert.equal(createGame(book.setup()).setup.court,court)
    if(final)finals.push(game.round)
    const win=!final || game.round%2===1
    assert.equal(book.winterdomeUnlocked,false)
    if(final&&game.round===5){
      const runnerUp=new SeasonBook(memory())
      runnerUp.start(s)
      runnerUp.prepare(defaults())
      runnerUp.record([10,12],1)
      assert.notEqual(runnerUp.current!.champion,s.team)
      assert.equal(runnerUp.winterdomeUnlocked,false)
    }
    book.record(win?[12,10]:[10,12],win?0:1)
    assert.equal(book.winterdomeUnlocked,final&&game.round===5)
    s=advance(s,(game.home===s.team)===win?[12,10]:[10,12])
    assert.equal(edition(undefined,s).court,court)
  }
  assert.deepEqual(finals,[1,2,3,4,5])
  assert.equal(roundTrip(s).champion,s.team)
})

test('a saved title in any slot or previous year permanently unlocks Winterdome for that profile',()=>{
  let s=createFranchise(0,172,30,'pro')
  draftUntilTurn(s.franchise!,-1,s.seed)
  while(nextGame(s))s=advance(s,nextGame(s)!.home===s.team?[12,10]:[10,12])
  assert.equal(s.champion,s.team)
  const next=nextYear(s)
  draftUntilTurn(next.franchise!,-1,next.seed)
  for(const season of [s,next]){
    const disk=memory()
    assert.equal(new SeasonBook(disk).winterdomeUnlocked,false)
    disk.setItem(slotKey(2),JSON.stringify({season,lineup:[0,1],tactic:'balanced'}))
    const restored=new SeasonBook(disk)
    assert.equal(restored.winterdomeUnlocked,true)
    assert.equal(disk.getItem(winterdomeKey),'1')
    restored.slot=2
    restored.start(createFranchise(0,23,30,'pro'))
    assert.equal(new SeasonBook(disk).winterdomeUnlocked,true)
  }
  const invalid=memory()
  invalid.setItem(slotKey(1),JSON.stringify({season:{...s,games:[]},lineup:[0,1],tactic:'balanced'}))
  assert.equal(new SeasonBook(invalid).winterdomeUnlocked,false)
})

test('saved 30-game schedules finish intact and adopt the 15-game schedule next year',()=>{
  const f=openingDraft(325)
  draftUntilTurn(f,-1,325)
  let legacy=createSeason(0,325,15,'pro',f.order.length,f,'double')
  assert.equal(legacy.format,undefined)
  assert.equal(legacy.games.length,240)
  assert.equal(regularGames(legacy),30)
  for(let n=0;n<24;n++)legacy=simulateNext(legacy,[0,1])
  const resumed=roundTrip(legacy)
  assert.deepEqual(resumed,legacy)
  assert.equal(nextGame(resumed)?.round,25)
  assert.equal(validSeason({...resumed,format:'conference'}),false)
  const completed=roundTrip(finishYear(resumed))
  assert.ok(standings(completed).every(row=>row.wins+row.losses===30))
  const next=roundTrip(nextYear(completed))
  assert.equal(regularGames(next),15)
  const first=next.franchise!.history[0]
  assert.equal(first.wins+first.losses,30)
  assert.equal(validSeason({...next,format:undefined}),false)
  assert.equal(validSeason({...next,format:'bad'}),false)
})

test('consecutive conference years reverse every regular season venue',()=>{
  const first=createFranchise(16,248,60,'pro')
  draftUntilTurn(first.franchise!,-1,first.seed)
  const next:Season=roundTrip(nextYear(finishYear(first)))
  for(const game of first.games){
    assert.ok(next.games.some(g=>g.home===game.away&&g.away===game.home))
  }
})

test('top four per conference qualify even with uneven records, and only the final crosses conferences',()=>{
  const s=createFranchise(0,139,30,'pro')
  draftUntilTurn(s.franchise!,-1,s.seed)
  const [a,b]=s.franchise!.conferences!
  const ids=[...a,...b]
  // Every A team beats every B team. B still receives four places.
  for(const g of s.games){
    g.winner=ids.indexOf(g.home)<ids.indexOf(g.away)?g.home:g.away
    g.score=g.winner===g.home?[4,3]:[3,4]
  }
  // A has eight crossover wins per team. Its fifth-place club has a
  // stronger record than B's fourth-place qualifier.
  for(const [group,bonus] of [[a,8],[b,0]] as const){
    assert.deepEqual(conferenceStandings(s,group[0]).map(r=>[r.team,r.wins]),group.map((id,i)=>[id,bonus+7-i]))
  }
  assert.ok(standings(s).findIndex(r=>r.team===a[4])<standings(s).findIndex(r=>r.team===b[3]))
  assert.deepEqual(seriesPairings(s,'quarter'),[[a[0],a[3]],[a[1],a[2]],[b[0],b[3]],[b[1],b[2]]])
  for(const team of seasonClubs(s)){
    let season=createFranchise(team,66,30,'pro')
    draftUntilTurn(season.franchise!,-1,season.seed)
    season=roundTrip(finishYear(season))
    const conf=(id:number)=>conferenceIndex(season,id)
    for(const [i,group] of season.franchise!.conferences!.entries()){
      const [one,two,three,four]=conferenceStandings(season,group[0]).map(r=>r.team)
      assert.deepEqual(seriesPairings(season,'quarter').slice(2*i,2*i+2),[[one,four],[two,three]])
      assert.deepEqual(seriesPairings(season,'semi')[i].map(conf),[i,i])
    }
    const [[high,low]]=seriesPairings(season,'final')
    assert.notEqual(conf(high),conf(low))
    assert.ok([high,low].includes(season.champion!))
    const next=roundTrip(nextYear(season)).franchise!
    assert.deepEqual(next.conferences,season.franchise!.conferences)
    assert.equal(next.history[0].qualified,seriesPairings(season,'quarter').flat().includes(team))
  }
})

test('a 17-team franchise including Murray 25 can resume its draft and continue to Year 2',()=>{
  const s=createSeason(5,123,30,'pro'),draft=legacyDraft()
  delete draft.conferences
  draft.order=openingOrder(clubs())
  s.franchise=draft
  draftUntilTurn(draft,s.team,s.seed)
  roundTrip(s)
  draftUntilTurn(draft,-1,s.seed)
  const over=roundTrip(finishYear(s))
  assert.equal(standings(over).length,17)
  assert.equal(over.franchise!.picks.length,51)
  const next=roundTrip(nextYear(over))
  assert.equal(next.games.length,272)
  assert.equal(next.franchise!.conferences,undefined)
  assert.equal(next.team,5)
})

test('all 16 clubs retain their captain and the named draft class has only the best edition of each noncaptain',()=>{
  const f=openingDraftWith('Jack Baker')
  const captains=franchiseClubs().map(i=>captainBio(i))
  assert.equal(new Set(captains.map(b=>b[0])).size,13)
  const candidates=Object.values(ROSTER).flat()
  for(const {bio} of extraProfiles.values())candidates.push(bio)
  const eligible=new Set(candidates.map(b=>b[0]))
  for(const captain of captains)eligible.delete(captain[0])
  assert.equal(draftClass.length,eligible.size)
  assert.deepEqual(new Set(draftClass.map(b=>b[0])),eligible)
  for(const id of franchiseClubs())assert.deepEqual(clubRoster(f,id),[captainBio(id)])
  assert.deepEqual(captains.filter(b=>b[0]==='Finn Anderegg').map(overall),[88,76])
  assert.deepEqual(captains.filter(b=>b[0]==='David Anderegg').map(overall),[96,100])
  for(const bio of draftClass){
    assert.ok(!captains.some(c=>c[0]===bio[0]))
    const editions=candidates.filter(b=>b[0]===bio[0])
    assert.ok(editions.includes(bio))
    assert.equal(overall(bio),Math.max(...editions.map(overall)))
  }
  assert.equal(overall(availablePlayers(f).find(b=>b[0]==='Jack Baker')!),69)
  assert.throws(()=>draftPlayer(f,'Grant Bowers'))
  assert.equal(pickTeam(f),jolly)
  draftPlayer(f,'Jack Baker')
  assert.throws(()=>draftPlayer(f,'Jack Baker'))
})

test('three rounds snake from the lowest captain and autosave at every human pick for every club',()=>{
  const snapshot=structuredClone(ROSTER)
  for(const team of franchiseClubs()){
    const disk=memory()
    let book=new SeasonBook(disk)
    book.start(createFranchise(team,637,30,'pro'))
    for(let i=0;i<3;i++){
      const s=book.current!,f=s.franchise!
      assert.equal(nextGame(s),undefined)
      assert.equal(f.phase,'draft')
      assert.equal(pickTeam(f),team)
      const first=f.order.indexOf(team)
      assert.equal(f.picks.length,i*16+(i===1?15-first:first))
      assert.deepEqual(f.order.map(i=>overall(captainBio(i))),f.order.map(i=>overall(captainBio(i))).sort((a,b)=>a-b))
      const next=new SeasonBook(disk)
      assert.deepEqual(next.current,s)
      const name=availablePlayers(f).at(-1)![0]
      book.pick(name)
      next.pick(name)
      assert.deepEqual(next.current,book.current)
      book=new SeasonBook(disk)
    }
    const s=book.current!,f=s.franchise!
    assert.equal(f.phase,'season')
    assert.equal(new Set(f.picks).size,48)
    assert.equal(f.pool.length,48)
    assert.equal(availablePlayers(f).length,0)
    for(const id of f.order){
      const roster=clubRoster(f,id)
      assert.equal(roster.length,4)
      assert.equal(new Set(roster.map(b=>b[1])).size,4)
    }
    book.prepare(defaults())
    const game=createGame(book.setup())
    for(const side of [0,1] as const){
      const id=side?game.setup.away:team
      assert.deepEqual(game.players.filter(p=>p.team===side).map(p=>p.name),clubRoster(f,id).map(b=>b[0]))
    }
  }
  assert.deepEqual(ROSTER,snapshot)
})

test('a pass uses a turn, leaves the player available and keeps two-on-two playable',()=>{
  const f=openingDraft()
  const top=availablePlayers(f)[0]
  draftPlayer(f,null)
  assert.equal(availablePlayers(f)[0],top)
  assert.equal(pickTeam(f),f.order[1])
  const disk=memory(),book=new SeasonBook(disk)
  book.start(createFranchise(jolly,28,30,'pro'))
  book.pick(null)
  assert.equal(new SeasonBook(disk).current!.franchise!.picks[0],null)
  book.pick(null)
  assert.equal(canPass(book.current!.franchise!),false)
  assert.throws(()=>book.pick(null))
  const teammate=availablePlayers(book.current!.franchise!).at(-1)![0]
  book.pick(teammate)
  const current=book.current!
  assert.equal(current.franchise!.members[jolly].length,1)
  book.prepare(defaults())
  assert.deepEqual(createGame(book.setup()).players.slice(0,2).map(p=>p.name),['Finn Anderegg',teammate])
  const over=finishYear(roundTrip(current))
  assert.equal(over.franchise!.picks.filter(p=>!p).length,2)
  const carryovers=availablePlayers(over.franchise!),next=nextYear(over).franchise!
  assert.equal(carryovers.length,2)
  assert.equal(next.pool.length,32)
  assert.ok(carryovers.every(([name])=>next.pool.includes(name)))
  assert.ok(!next.pool.includes(teammate))
})

test('worst record drafts first, the second round reverses and only undrafted players return alongside new arrivals',()=>{
  let s=createFranchise(jolly,1995,15,'pro')
  assert.throws(()=>nextYear(s))
  draftUntilTurn(s.franchise!,-1,s.seed)
  const initial=s.franchise!,fresh=new Set(availablePlayers(initial).map(b=>b[0]))
  s=finishYear(s)
  const order=standings(s).reverse().map(r=>r.team)
  const y2=nextYear(s)
  const f=y2.franchise!
  assert.equal(f.year,2)
  assert.equal(draftRounds(f.year),2)
  assert.equal(totalPicks(f),32)
  assert.deepEqual(f.order,order)
  for(let i=0;i<16;i++)assert.equal(pickTeam(f,16+i),order[15-i])
  assert.deepEqual(new Set(f.pool.filter(n=>initial.pool.includes(n))),fresh)
  assert.equal(f.history[0].champion,s.champion)
  draftUntilTurn(f,-1,y2.seed)
  assert.equal(f.picks.length,totalPicks(f))
  assert.equal(f.phase,'season')
  assert.equal(f.members.flat().length,48+f.picks.length+1)
  assert.equal(f.members[order[0]][0],FREDDIE)
  assert.deepEqual(s.franchise!.members[jolly],initial.members[jolly])
  f.members.forEach((m,i)=>{
    const before=s.franchise!.members[i]
    assert.deepEqual(m.filter(n=>n!==FREDDIE).slice(0,before.length),before)
  })
  s=y2
  for(let year=3;year<=8;year++){
    const previous=s.franchise!,remaining=availablePlayers(previous)
    s=roundTrip(nextYear(finishYear(s)))
    assert.equal(s.franchise!.year,year)
    assert.equal(s.franchise!.history.length,year-1)
    const draft=s.franchise!
    const returned=[...(previous.development?.waiting??[]),...remaining.map(b=>b[0])]
    const eligible=[...draft.pool,...(draft.development?.waiting??[])]
    assert.equal(draft.pool.length,32)
    assert.ok(returned.every(name=>eligible.includes(name)))
    assert.equal(new Set(eligible).size,eligible.length)
    const unavailable=new Set([...previous.members.flat(),...previous.released])
    assert.ok(eligible.every(n=>!unavailable.has(n)))
    draftUntilTurn(draft,-1,s.seed)
    assert.equal(draft.picks.length,totalPicks(draft))
    assert.ok(draft.order.every(id=>clubRoster(draft,id).length<=8))
    roundTrip(s)
    assert.ok(nextGame(s))
  }
})

test('over-limit teams draft both rounds, then cut down to eight, protecting captains and excluding releases',()=>{
  // Small earlier classes leave enough available veterans to exercise both
  // rounds at the roster limit without generating any new names.
  const f=legacyDraft()
  f.year=4
  const s=createSeason(jolly,471,30,'pro',f.order.length,f)
  f.history=[1,2,3].map(year=>({year,champion:0,rank:1,wins:20,losses:10}))
  const last=f.order.at(-1)!
  const names=draftClass.map(b=>b[0])
  for(const team of f.order)f.members[team]=names.splice(-((team===jolly||team===last)?7:1))
  f.pool=names
  const disk=memory(),book=new SeasonBook(disk)
  book.start(s)
  book.pick(names[0])
  assert.equal(book.current!.franchise!.phase,'draft')
  assert.equal(clubRoster(book.current!.franchise!,jolly).length,9)
  book.pick(availablePlayers(book.current!.franchise!)[0][0])
  const after=book.current!.franchise!
  assert.equal(after.phase,'cuts')
  assert.equal(clubRoster(after,last).length,8)
  assert.equal(clubRoster(after,jolly).length,10)
  assert.throws(()=>book.cut('Finn Anderegg'))
  const [first,second]=after.members[jolly]
  book.cut(first)
  const resumed=new SeasonBook(disk)
  assert.equal(resumed.current!.franchise!.phase,'cuts')
  resumed.cut(second)
  const ready=roundTrip(resumed.current!).franchise!
  assert.equal(ready.phase,'season')
  assert.equal(clubRoster(ready,jolly).length,8)
  assert.equal(clubRoster(ready,jolly)[0][0],'Finn Anderegg')
  const next=annualDraft(ready,{year:4,champion:0,rank:1,wins:20,losses:10},f.order)
  assert.ok([...next.pool,...(next.development?.waiting??[])].every(name=>!ready.released.includes(name)))
  assert.ok(ready.released.includes(first)&&ready.released.includes(second))
})

test('a legacy Year 3 draft skips its unfilled picks and the next draft brings in new players',()=>{
  const f=legacyDraft()
  f.year=3
  f.history=[1,2].map(year=>({year,champion:0,rank:1,wins:20,losses:10}))
  for(const team of f.order)f.members[team]=f.pool.splice(0,5)
  const s=createSeason(f.order[0],995,15,'pro',f.order.length,f)
  assert.ok(f.pool.length>0&&f.pool.length<totalPicks(f))
  const resumed=roundTrip(s)
  draftUntilTurn(resumed.franchise!,-1,resumed.seed)
  assert.equal(resumed.franchise!.picks.length,f.pool.length)
  assert.equal(resumed.franchise!.phase,'season')
  assert.equal(availablePlayers(resumed.franchise!).length,0)
  const next=roundTrip(nextYear(finishYear(resumed))).franchise!
  assert.equal(next.year,4)
  assert.equal(next.pool.length,totalPicks(next))
  assert.ok(next.pool.every(name=>!draftClass.some(([known])=>known===name)))
})

test('corrupt draft data cannot introduce extra copies or unplayed results',()=>{
  const s=createFranchise(jolly,125,30,'pro')
  roundTrip(s)
  const f=s.franchise!
  const reject=()=>assert.equal(validSeason(s),false)
  f.pool.push(f.pool[0])
  reject()
  f.pool.pop()
  f.members[jolly].push('Adam Swartzfager')
  reject()
  f.members[jolly].pop()
  f.members[1].push(f.pool[0])
  reject()
  f.members[1].pop()
  s.games[0].score=[1,0]
  s.games[0].winner=s.games[0].home
  reject()
})
