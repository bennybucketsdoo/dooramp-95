import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clubRoster, draftUntilTurn } from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { edition } from '../src/game/paper.ts'
import { availableRoster, healthReport } from '../src/health.ts'
import { advance, createFranchise, nextGame, nextYear, validSeason } from '../src/season.ts'
import { SeasonBook } from '../src/seasonSaves.ts'
import { defaults } from '../src/ui/settings.ts'

function setup(){
  const entries=new Map<string,string>()
  const disk={getItem:(k:string)=>entries.get(k)??null,setItem:(k:string,v:string)=>entries.set(k,v)}
  const book=new SeasonBook(disk)
  const s=createFranchise(0,1,30,'pro')
  draftUntilTurn(s.franchise!,-1,s.seed)
  book.start(s)
  return {book,disk}
}

test('a new quarter length persists without changing the draw, records, pending offer or global options',()=>{
  const {book,disk}=setup(),base=defaults()
  book.simulate()
  const prior=structuredClone(book.current!)
  assert.ok(prior.franchise!.offer)
  book.changeQuarter(-1)
  assert.deepEqual(book.current,prior)
  book.changeQuarter(180)
  const reopened=new SeasonBook(disk)
  assert.deepEqual(reopened.current,{...prior,quarter:180})
  reopened.prepare(base)
  assert.equal(createGame(reopened.setup()).ref.config.quarter,180)
  assert.equal(base.config.quarter,120)
  while(nextGame(reopened.current!))reopened.simulate()
  reopened.startNextYear()
  assert.equal(reopened.current!.quarter,180)
  assert.equal(reopened.current!.injuries,undefined)
})

test('the weekly report covers completed trades, never pending proposals, with all eight actual scores',()=>{
  const {book,disk}=setup()
  const opening=book.current!
  book.prepare(defaults())
  book.record([5,2],0,[{team:opening.team,name:clubRoster(opening.franchise!,opening.team)[0][0],
    kind:'sore ankle',games:0}])
  const weekOne=book.current!,offer=weekOne.franchise!.offer!
  const first=edition(undefined,weekOne).league!
  assert.equal(first.week,1)
  assert.equal(first.scores.length,8)
  assert.deepEqual(first.scores.map(g=>g.score),weekOne.games.slice(0,8).map(g=>g.score))
  assert.ok(first.briefs.some(b=>b.tag.startsWith('Injury')))
  assert.ok(!first.briefs.some(b=>b.tag==='Trade'))
  book.trade(offer.other,offer.give,offer.receive)
  book.prepare(defaults())
  const g=createGame(book.setup())
  Object.assign(g.ref,{score:[6,4],winner:0,phase:'final'})
  book.record([6,4],0)
  const second=edition(g,book.current).league!
  assert.equal(second.week,2)
  assert.ok(second.briefs.some(b=>b.tag==='Trade' && b.text.includes(offer.give[0])))
  assert.ok(second.briefs.some(b=>b.tag.startsWith('Return')))
  assert.deepEqual(second,edition(undefined,new SeasonBook(disk).current).league)
  book.simulate()
  const three=book.current!,transaction=three.franchise!.trades!.find(t=>t.from!=null)!
  assert.equal(transaction.week,3)
  const report=edition(undefined,three)
  assert.equal(report.league!.briefs.filter(b=>b.tag==='Trade').length,1)
  assert.ok(!JSON.stringify(report.league!.briefs).includes('@'))
  assert.deepEqual(report,edition(undefined,three))
})

test('a limited player carries the same one-game change into a played match and recovers on schedule',()=>{
  const {book,disk}=setup()
  const s=advance(book.current!)
  const before=clubRoster(s.franchise!,s.team)
  const bio=before[1]
  s.injuries=[{name:bio[0],week:1,team:s.team,kind:'sore ankle'}]
  assert.ok(validSeason(s))
  book.start(s)
  const next=new SeasonBook(disk)
  next.prepare(defaults())
  const player=createGame(next.setup()).players[1]
  assert.deepEqual([player.name,player.speed,player.jump],[bio[0],bio[2]-1,bio[3]-1])
  assert.deepEqual(availableRoster(s,s.team)[1].slice(2,4),[player.speed,player.jump])
  assert.deepEqual(clubRoster(s.franchise!,s.team),before)
  next.simulate()
  assert.deepEqual(healthReport(next.current!,s.team),[])
  assert.deepEqual(availableRoster(next.current!,s.team),before)
  const bad=structuredClone(s)
  bad.injuries![0].week=9
  assert.ok(!validSeason(bad))
  let final=s
  while(nextGame(final))final=advance(final)
  assert.deepEqual(healthReport(final,s.team),[])
  assert.equal(nextYear(final).injuries,undefined)
})
