import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { teams } from '../src/fixture.ts'
import { captainBio, draftUntilTurn } from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { leagueNews } from '../src/game/leagueNews.ts'
import { edition } from '../src/game/paper.ts'
import { createFranchise, nextGame } from '../src/season.ts'
import type { Fixture } from '../src/season.ts'

function opening(){
  const s=createFranchise(0,31,30,'pro')
  draftUntilTurn(s.franchise!,-1,s.seed)
  const fixture=nextGame(s)!
  const rival=fixture.home===s.team?fixture.away:fixture.home
  fixture.score=[10,7]
  return {s,fixture,rival}
}

test('the paper leads with your club, preserves the original diagnosis and reports a traded player’s return',()=>{
  const {s,fixture,rival}=opening(),name=s.franchise!.members[s.team][0]
  const later=s.games.find(g=>g.round===4&&(g.home===s.team||g.away===s.team))!
  later.score=[2,3]
  s.injuries=[
    {name:captainBio(rival)[0],team:rival,stage:'regular',week:1,kind:'tight calf',games:0,remaining:1},
    {name,team:s.team,stage:'regular',week:1,kind:'sprained ankle',games:3,remaining:0,
      cleared:{stage:'regular',round:4,team:rival}},
  ]
  const first=leagueNews(s,fixture)!.briefs
  assert.equal(first[0].title,name+' out 3 games')
  assert.match(first[0].text,/sprained ankle/)
  assert.match(first[1].text,/Speed and Jump/)
  assert.ok(!first.some(b=>b.tag.startsWith('Return')))
  const cleared=leagueNews(s,later)!.briefs.find(b=>b.tag.startsWith('Return'))!
  assert.equal(cleared.tag,'Return • '+teams[rival].short)
  assert.equal(cleared.title,name+' cleared')
  assert.match(cleared.text,/3 games/)
})

test('playoff issues separate injuries and clearances from other series and regular weeks with the same round number',()=>{
  const {s,fixture,rival}=opening()
  const game:Fixture={home:s.team,away:rival,stage:'quarter',round:1,score:[9,5]}
  s.games.push(game)
  const names=s.franchise!.members[s.team]
  s.injuries=[
    {name:names[0],team:s.team,stage:'regular',week:1,kind:'bruised knee',games:0,remaining:0,
      cleared:{stage:'regular',round:2,team:s.team}},
    {name:names[1],team:s.team,stage:'regular',week:22,kind:'sprained wrist',games:1,remaining:0,
      cleared:{stage:'quarter',round:1,team:s.team}},
    {name:captainBio(rival)[0],team:rival,stage:'quarter',week:1,kind:'torn hamstring',games:'season',remaining:1},
  ]
  assert.ok(!JSON.stringify(leagueNews(s,fixture)).includes('torn hamstring'))
  const paper=edition(undefined,s)
  assert.match(paper.issue,/Conf semis • Game 1/)
  assert.deepEqual(paper.league?.scores.map(g=>g.score),[game.score])
  const news=paper.league!.briefs
  assert.equal(news[0].title,names[1]+' cleared')
  assert.match(news[0].text,/1 game with a sprained wrist/)
  assert.match(news[1].title,/out for season/)
  assert.ok(!JSON.stringify(news).includes('bruised knee'))
  s.injuries=[]
  assert.equal(edition(undefined,s).league,undefined)
})

test('career-ending injuries get a retirement notice, and a 1–0 forfeit leads with the roster shortage',()=>{
  const {s,fixture,rival}=opening()
  const other=s.games.find(g=>g.round===1&&g!==fixture)!
  s.injuries=[{name:captainBio(other.home)[0],team:other.home,stage:'regular',week:1,
    kind:'severe knee injury',games:'career',remaining:1}]
  other.score=[8,7]
  fixture.forfeit=s.team
  fixture.winner=rival
  fixture.score=fixture.home===s.team?[0,1]:[1,0]
  const article=edition(undefined,s)
  assert.equal(article.instant,false)
  assert.equal(article.forfeit,true)
  assert.match(article.title,/win by forfeit/)
  assert.match(article.lead,/could not field two players/)
  assert.match(article.lead,/1–0 win/)
  assert.equal(article.league!.briefs[0].tag,'Forfeit')
  assert.ok(article.league!.scores.some(g=>g.forfeit))
  const game=createGame({home:s.team,away:rival})
  Object.assign(game.ref,{score:[0,1],winner:1,phase:'final'})
  const live=edition(game,s)
  assert.equal(live.simulated,false)
  assert.equal(live.instant,false)
  assert.equal(live.title,article.title)
  assert.equal(live.lead,article.lead)
  const retirement=article.league!.briefs.find(b=>b.title.endsWith('to retire'))!
  assert.ok(retirement.title.includes(captainBio(other.home)[0]))
  assert.match(retirement.text,/ended his NDL career/)
  const awayNews=leagueNews(s,other)!.briefs
  assert.equal(awayNews.filter(b=>b.tag==='Forfeit').length,1)
  assert.ok(!awayNews.some(b=>b.tag==='Shutout'||b.tag==='Instant win'))
})
