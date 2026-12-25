import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  annualDraft, availablePlayers, captainBio, clubRoster, draftPlayer, draftUntilTurn,
  openingDraft, pickKey, pickTeam, totalPicks, validFranchise, type Franchise,
} from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { FREDDIE, overall } from '../src/preset.ts'
import { advance, createFranchise, nextGame, validSeason } from '../src/season.ts'
import { SeasonBook, slotKey } from '../src/seasonSaves.ts'
import { tradeAssets } from '../src/trades.ts'
import { defaults } from '../src/ui/settings.ts'

const team=7
function following(f:Franchise,leaving:string[]=[]) {
  const year={year:f.year,champion:team,rank:1,wins:22,losses:0}
  const draft=annualDraft(f,year,f.order,95,leaving.map(name=>({team,name})))
  const copy:Franchise=JSON.parse(JSON.stringify(draft))
  assert.ok(validFranchise(copy,pickTeam(copy),16))
  assert.equal(copy.pool.length,totalPicks(copy))
  return copy
}

test('a career ends only the affected club edition, while a season-ending injury heals before promotion',()=>{
  let s=createFranchise(team,1,30,'pro')
  draftUntilTurn(s.franchise!,-1,s.seed)
  const [captain,best]=clubRoster(s.franchise!,team)
  assert.equal(captain[0],captainBio(1)[0])
  s=advance(s,[1,0],undefined,{playedInjuries:[{team,name:captain[0],kind:'severe knee injury',games:'career'}]})
  s=advance(s,[1,0],undefined,{playedInjuries:[{team,name:best[0],kind:'torn hamstring',games:'season'}]})
  while(nextGame(s))s=advance(s,[1,0])
  assert.ok(validSeason(s))
  let data=''
  const disk={getItem:(k:string)=>k===slotKey(0)?data:null,setItem:(_:string,v:string)=>{data=v}}
  const book=new SeasonBook(disk)
  book.start(s)
  book.startNextYear()
  const reloaded=new SeasonBook(disk)
  assert.ok(validSeason(reloaded.current))
  const f=reloaded.current!.franchise!
  assert.equal(captainBio(team,f)[0],best[0])
  assert.equal(captainBio(1,f)[0],captain[0])
  assert.equal(captainBio(team)[0],captain[0])
  assert.ok(!tradeAssets(reloaded.current!,team).some(a=>a.key===best[0]))
  assert.ok(f.retirements?.some(r=>r.year===1&&r.team===team&&r.name===captain[0]))
  while(reloaded.current!.franchise!.phase==='draft')reloaded.pick(null)
  const played=new SeasonBook(disk)
  played.prepare(defaults())
  const game=createGame(played.setup())
  assert.equal(game.teams[0].captainNumber,best[1])
  assert.ok(game.players.some(p=>p.team===0&&p.active&&p.name===best[0]))
})

test('retiring a promoted rookie and a named player excludes both from future drafts, waiting lists and rosters',()=>{
  let f=openingDraft(1)
  draftUntilTurn(f,-1,1)
  const original=clubRoster(f,team)
  const rookie=original.find(b=>b[12]!=null)!
  const leaving=original.filter(b=>b!==rookie).map(b=>b[0])
  f=following(f,leaving)
  assert.deepEqual(captainBio(team,f),rookie)
  assert.equal(clubRoster(f,team).length,2)
  draftUntilTurn(f,-1,95)
  const nextBest=clubRoster(f,team).slice(1).filter(([name])=>name!==FREDDIE).sort((a,b)=>overall(b)-overall(a))[0]
  f=following(f,[rookie[0]])
  assert.equal(captainBio(team,f)[0],nextBest[0])
  for(let i=0;i<5;i++){
    const names=[...f.members.flat(),...Object.values(f.promotions!),...f.pool,...(f.development?.waiting??[])]
    for(const [name] of original)assert.ok(!names.includes(name))
    assert.equal(f.retirements?.length,original.length)
    draftUntilTurn(f,-1,95)
    assert.ok(validFranchise(f,team,16))
    f=following(f)
  }
  const duplicate=structuredClone(f)
  duplicate.promotions![team]=duplicate.members[team][0]
  assert.equal(validFranchise(duplicate,team,16),false)
  const forged=structuredClone(f)
  forged.retirements!.push({...forged.retirements![0]})
  assert.equal(validFranchise(forged,team,16),false)
})

test('a club without any draft picks signs permanent players in the offseason and preserves pick ownership',()=>{
  for(const pass of [true,false]){
    const prior=openingDraft(1)
    if(pass)draftPlayer(prior,null)
    draftUntilTurn(prior,-1,1)
    const free=availablePlayers(prior)[0]
    prior.rights={[pickKey(2,1,team)]:1,[pickKey(2,2,team)]:1}
    const before=structuredClone(prior)
    const draft=following(prior,clubRoster(prior,team).map(b=>b[0]))
    assert.deepEqual(prior,before)
    const signed=clubRoster(draft,team)
    assert.equal(signed.length,2)
    if(pass)assert.ok(signed.some(b=>b[0]===free[0]))
    assert.ok(signed.every(([n])=>!draft.pool.includes(n)))
    assert.deepEqual(draft.rights,prior.rights)
    draftUntilTurn(draft,-1,95)
    assert.ok(validFranchise(draft,team,16))
    assert.deepEqual(clubRoster(draft,team),signed)
  }
})
