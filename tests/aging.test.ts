import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appearance } from '../src/art/appearance.ts'
import { careerBio, decline } from '../src/careers.ts'
import { annualDraft, captainBio, careerLabel, clubRoster, cutPlayer, draftClass, draftPlayer,
  draftUntilTurn, finalSeason, openingDraft, pickKey, pickTeam, playerBio, validFranchise, type Franchise } from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { leagueNews } from '../src/game/leagueNews.ts'
import { matchBio } from '../src/game/roster.ts'
import { specialty } from '../src/game/specialties.ts'
import { stepGame } from '../src/game/step.ts'
import { FREDDIE, overall, ROSTER, type Bio } from '../src/preset.ts'
import { advance, createFranchise, createSeason, nextGame, nextYear, standings, validSeason } from '../src/season.ts'
import { SeasonBook } from '../src/seasonSaves.ts'
import { vec } from '../src/shared.ts'
import { exchange, tradeAssets } from '../src/trades.ts'
import { defaults } from '../src/ui/settings.ts'

function advanceYear(f:Franchise,order=f.order){
  const record={year:f.year,wins:12,losses:10,rank:5,champion:order.at(-1)!}
  const draft=annualDraft(f,record,order,1024+f.year)
  assert.ok(validFranchise(JSON.parse(JSON.stringify(draft)),pickTeam(draft),order.length))
  return draft
}

test('prime years, two mobility years, then every skill and stamina decline once a year',()=>{
  const original:Bio=['Veteran',8,10,9,8,7,6,5,3,'snap','#efaf83','#241923']
  const sequence=[
    [10,9,8,7,6,5,3],[10,9,8,7,6,5,3],[10,9,8,7,6,5,3],
    [9,8,8,7,6,5,3],[8,7,8,7,6,5,3],
    [7,6,7,6,5,4,2],[6,5,6,5,4,3,1],[5,4,5,4,3,2,1],[4,3,4,3,2,1,1],
  ]
  for(const [i,expected] of sequence.entries()){
    const bio=careerBio(original,{year:i+1,prime:3,last:9})
    assert.deepEqual(bio.slice(2,9),expected)
  }
  assert.deepEqual(original.slice(2,9),sequence[0])
  assert.deepEqual(decline(ROSTER.kruck[3],6).slice(2,9),[0,0,0,0,0,0,1])
})

test('the original 64 players finish in seasons 7–11, carry age through promotions and never reappear',()=>{
  let f=openingDraft(387)
  draftUntilTurn(f,-1,387)
  const first=f.order.flatMap(team=>clubRoster(f,team).map(bio=>({team,bio})))
  const original=structuredClone(first)
  const primes=new Set<number>(),lasts=new Set<number>()
  for(let year=2;year<=12;year++){
    const prior=structuredClone(f)
    f=advanceYear(f)
    assert.deepEqual(advanceYear(prior),f)
    for(const {team,bio} of first){
      const name=bio[0],row=clubRoster(f,team).find(b=>b[0]===name)
      const key=captainBio(team)[0]===name?'#'+team:name
      const c=f.careers![key]
      if(row){
        assert.equal(c.year,year)
        primes.add(c.prime)
        lasts.add(c.last)
        assert.ok(c.last-c.prime>=4&&c.last-c.prime<=6)
        assert.equal(finalSeason(f,name,team),year===c.last)
        if(name!==ROSTER.kruck[3][0])assert.deepEqual(row.slice(2,9),decline(bio,year-c.prime).slice(2,9))
      }else{
        const record=f.retirements?.find(r=>r.team===team&&r.name===name)
        assert.ok(record&&record.year>=7&&record.year<year)
        assert.equal(c,undefined)
        assert.ok(!f.pool.includes(name))
      }
    }
    // No voluntary roster cuts or trades. Everyone can play out a career.
    while(f.phase==='draft')draftPlayer(f,null)
    assert.ok(validFranchise(f,0,16))
  }
  assert.deepEqual(first,original)
  assert.deepEqual(primes,new Set([3,4,5]))
  assert.deepEqual(lasts,new Set([7,8,9,10,11]))
  assert.equal(f.retirements?.length,64)
  assert.equal(Object.keys(f.promotions!).length,16)
  assert.ok(f.order.every(id=>clubRoster(f,id).length>=2))
})

test('Mickey rolls each game before aging, and his archived bio never becomes a generated rookie',()=>{
  const base=ROSTER.kruck[3],old:Bio=JSON.parse(JSON.stringify(careerBio(base,{year:7,prime:4,last:9})))
  for(const seed of [7,31,73]){
    const expected=decline(matchBio(base,seed),3)
    assert.deepEqual(matchBio(old,seed).slice(2,9),expected.slice(2,9))
    const g=createGame({seed,rosters:[[ROSTER.mice[0],old],ROSTER.sharks]})
    assert.equal(g.players[1].ovr,overall(expected))
    assert.equal(g.players[1].rookie,undefined)
  }
})

test('last place gets Freddie before the draft even with a traded first pick, and he follows the next standings after a trade',()=>{
  let s=createFranchise(0,29,30,'pro')
  draftUntilTurn(s.franchise!,-1,s.seed)
  assert.ok(!draftClass.some(([n])=>n===FREDDIE))
  while(nextGame(s))s=advance(s,nextGame(s)!.home===0?[0,15]:[15,0])
  assert.equal(standings(s).at(-1)!.team,0)
  const [other,third]=standings(s).map(r=>r.team)
  const book=new SeasonBook()
  book.start(s)
  book.startNextYear()
  while(book.current!.franchise!.phase==='draft')book.pick(null)
  book.prepare(defaults())
  assert.equal(createGame(book.setup()).players[1].name,FREDDIE)
  book.simulate()
  const played=book.current!
  assert.ok(leagueNews(played,played.games.find(g=>g.round===1&&(g.home===0||g.away===0))!)!
    .briefs.some(b=>b.title.includes(FREDDIE)))
  s.franchise!.rights={...s.franchise!.rights,[pickKey(2,1,0)]:other}
  s=nextYear(s)
  assert.ok(validSeason(s))
  const f=s.franchise!,bio=clubRoster(f,0)[1]
  assert.equal(pickTeam(f,0),other)
  assert.equal(bio[0],FREDDIE)
  assert.deepEqual(bio.slice(2,9),[10,10,10,10,10,10,3])
  assert.equal(overall(bio),100)
  assert.ok(!f.pool.includes(FREDDIE))
  const pick=tradeAssets(s,other).find(a=>a.key.startsWith('@3:2:'))!
  exchange(s,other,[FREDDIE],[pick.key])
  assert.ok(validSeason(s))
  draftUntilTurn(f,-1,s.seed)
  const order=[third,...f.order.filter(id=>id!==third)]
  const next=advanceYear(f,order)
  assert.equal(next.members[third][0],FREDDIE)
  assert.equal(next.members.flat().filter(n=>n===FREDDIE).length,1)
  assert.equal(next.careers![FREDDIE],undefined)
  assert.equal(next.rights![pick.key],0)
  const bad=structuredClone(next)
  bad.careers![FREDDIE]={year:2,prime:5,last:9}
  assert.ok(!validFranchise(bad,pickTeam(bad),16))
})

test('a full last-place club can reload with 11, cut to eight and see Freddie return even if released',()=>{
  let f=openingDraft(40)
  const team=f.order.at(-1)!
  for(let year=1;year<=3;year++){
    draftUntilTurn(f,-1,40)
    if(year<3)f=advanceYear(f)
  }
  assert.equal(clubRoster(f,team).length,8)
  f=advanceYear(f,[team,...f.order.filter(id=>id!==team)])
  for(let i=0;i<2;i++){
    assert.equal(pickTeam(f),team)
    draftPlayer(f,f.pool.find(n=>!f.picks.includes(n))!)
    draftUntilTurn(f,team,40)
  }
  assert.equal(f.phase,'cuts')
  assert.equal(clubRoster(f,team).length,11)
  assert.ok(validFranchise(JSON.parse(JSON.stringify(f)),team,16))
  for(const n of f.members[team].slice(0,3))cutPlayer(f,team,n)
  assert.equal(f.phase,'season')
  assert.equal(clubRoster(f,team).length,8)
  assert.ok(validFranchise(f,team,16))
  const next=advanceYear(f)
  assert.equal(next.members[team][0],FREDDIE)
  assert.ok(!next.released.includes(FREDDIE))
})

test('Freddie stays healthy through live hard impacts, game results and simulated seasons',()=>{
  const first=openingDraft(17)
  draftUntilTurn(first,-1,17)
  const f=advanceYear(first),team=f.order[0]
  draftUntilTurn(f,-1,18)
  const s=createSeason(team,530,120,'pro',16,f)
  const book=new SeasonBook()
  book.start(s)
  book.prepare(defaults())
  const g=createGame({...book.setup(),seed:530,benny:false})
  const p=g.players[1]
  assert.equal(p.name,FREDDIE)
  assert.equal(specialty(p),'shooter')
  assert.ok(appearance(p,g.teams[0]))
  assert.equal(careerLabel(f,p.name,team),'One season only')
  const control=structuredClone(g)
  control.players[1].name='Other player'
  for(const game of [g,control]){
    game.ref.phase='play'
    game.ref.shooter=null
    const player=game.players[1]
    player.grounded=false
    player.p=vec(6.6,0,.02)
    player.v=vec(0,0,-10)
    stepGame(game)
    assert.ok(game.injuryStream)
  }
  assert.equal(control.injuries?.[0].name,'Other player')
  assert.equal(g.injuries,undefined)
  const forged=advance(s,[3,1],undefined,{playedInjuries:[{name:FREDDIE,team,kind:'severe knee injury',games:'career'}]})
  assert.ok(!forged.injuries?.some(i=>i.name===FREDDIE))
  for(let seed=1;seed<=10;seed++){
    let league=createSeason(team,seed,300,'pro',16,f)
    while(nextGame(league))league=advance(league)
    assert.ok(!league.injuries?.some(i=>i.name===FREDDIE))
    assert.ok(validSeason(league))
  }
  assert.equal(overall(playerBio(FREDDIE,f)),100)
})
