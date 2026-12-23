import assert from 'node:assert/strict'
import { test } from 'node:test'
import { teamCourt } from '../src/courts.ts'
import { teams } from '../src/fixture.ts'
import { createGame } from '../src/game/flow.ts'
import { edition } from '../src/game/paper.ts'
import { paperPose } from '../src/ui/paper.ts'
import { log } from '../src/rules/state.ts'
import { advance, createSeason, nextGame, simulateNext } from '../src/season.ts'
import type { Season } from '../src/season.ts'

const start=()=>createSeason(0,1995,120,'pro')

test('the paper lands in place and stays tilted with the entire sheet above the controls',()=>{
  for(const side of [-1,1]){
    const drop=paperPose(0,side),hit=paperPose(135,side),rest=paperPose(310,side)
    assert.ok(drop.scale>hit.scale && drop.shadow>hit.shadow)
    assert.equal(hit.scale,1)
    assert.ok(paperPose(195,side).scale>hit.scale)
    assert.equal(rest.scale,1)
    assert.ok(side*rest.tilt>.04 && side*rest.tilt<.06)
    assert.deepEqual(paperPose(30000,side),rest)
    for(const x of [-300,300])for(const y of [-205,205]){
      const px=320+x*Math.cos(rest.tilt)-y*Math.sin(rest.tilt)
      const py=223+x*Math.sin(rest.tilt)+y*Math.cos(rest.tilt)
      assert.ok(px>=0 && px<640 && py>=0 && py<451)
    }
  }
})

test('a quick game needs a decision and prints the winner first, including bench contributions',()=>{
  const g=createGame({labels:['Otters','Ravens'],court:'alley',humans:2})
  assert.throws(()=>edition(g))
  Object.assign(g.ref,{phase:'final',score:[12,19],winner:1})
  const reserve=g.players.find(p=>p.team===1&&!p.active)!
  Object.assign(g.ref.stats[reserve.id],{points:11,assists:3})
  Object.assign(g.ref.stats[2],{points:8,assists:1})
  Object.assign(g.ref.stats[0],{points:12,assists:2})
  const before=structuredClone(g)
  const paper=edition(g)
  assert.deepEqual([paper.winning.name,paper.won,paper.losing.name,paper.lost],['Ravens',19,'Otters',12])
  assert.equal(paper.court,'alley')
  assert.equal(paper.simulated,false)
  assert.equal(paper.instant,false)
  assert.ok(paper.lead.includes(reserve.name))
  assert.equal(new Map(paper.rows).get('assists'),'4 / 2')
  assert.deepEqual(g,before)
})

test('a redirect gives the trailing side the win and credits the shooter over the points leader',()=>{
  const g=createGame()
  Object.assign(g.ref,{phase:'final',score:[11,22],winner:0})
  g.ref.stats[0].points=8
  Object.assign(g.ref.stats[1],{points:3,specials:1})
  const paper=edition(g)
  assert.equal(paper.instant,true)
  assert.deepEqual([paper.winning,paper.won,paper.losing,paper.lost],[g.teams[0],11,g.teams[1],22])
  assert.ok(paper.lead.includes(g.players[1].name))
  assert.match(paper.opinion,/\b22\b/)
  assert.match(paper.opinion,/\b11\b/)
  // A redirect can also end a game when the shooter was already ahead.
  g.ref.score[1]=5
  assert.equal(edition(g).instant,true)
})

test('a simulated road game uses the host court and only other scores from the same round',()=>{
  const s=start(),f=nextGame(s)!
  assert.equal(f.away,s.team)
  assert.throws(()=>edition(undefined,s))
  const played=simulateNext(s,[0,1])
  const before=structuredClone(played)
  const paper=edition(undefined,played)
  const result=played.games[s.games.indexOf(f)]
  const [home,away]=result.score!
  assert.equal(paper.simulated,true)
  assert.equal(paper.court,teamCourt(teams[f.home]))
  assert.deepEqual(paper.winning,teams[home>away?f.home:f.away])
  assert.deepEqual([paper.won,paper.lost],[Math.max(home,away),Math.min(home,away)])
  const others=played.games.filter(other=>other!==result&&other.round===f.round&&other.stage===f.stage)
  assert.deepEqual(paper.rows,others.map(other=>[
    teams[other.away].short+' '+other.score![1],teams[other.home].short+' '+other.score![0],
  ]))
  assert.deepEqual(played,before)
})

test('a played road game maps player one to the away score and keeps the actual winning shooter',()=>{
  const s=start(),f=nextGame(s)!
  assert.equal(f.away,s.team)
  const g=createGame({home:s.team,away:f.home,road:true,court:teamCourt(teams[f.home])})
  Object.assign(g.ref,{phase:'final',score:[3,17],winner:0})
  Object.assign(g.ref.stats[1],{points:3,specials:1})
  const played=advance(s,[17,3],s.team)
  const paper=edition(g,played)
  assert.equal(paper.simulated,false)
  assert.equal(paper.instant,true)
  assert.deepEqual([paper.winning,paper.won,paper.losing,paper.lost],[teams[s.team],3,teams[f.home],17])
  assert.ok(paper.lead.includes(g.players[1].name))
  assert.match(paper.detail,/\b1[–-]0\b/)
})

function play(s:Season,win:boolean){
  const home=nextGame(s)!.home===s.team
  return advance(s,home===win?[24,18]:[18,24])
}
function qualify(){
  let s=start()
  while(nextGame(s)?.stage==='regular')s=play(s,true)
  assert.equal(nextGame(s)?.stage,'quarter')
  return s
}

test('after elimination the paper still covers the managed team, even as the CPU completes the playoffs',()=>{
  const s=play(qualify(),false),f=nextGame(s)!
  const out=play(s,false)
  assert.equal(nextGame(out),undefined)
  assert.ok(out.champion!==undefined)
  const paper=edition(undefined,out)
  const opponent=f.home===s.team?f.away:f.home
  assert.deepEqual([paper.winning,paper.losing],[teams[opponent],teams[s.team]])
  assert.deepEqual([paper.won,paper.lost],[24,18])
  assert.match(paper.detail,/\b2[–-]0\b/)
})

test('the finals sidebar tracks each game winner across venue changes and stops at the clincher',()=>{
  let s=qualify()
  for(let i=0;i<4;i++)s=play(s,true)
  const f=nextGame(s)!
  assert.equal(f.stage,'final')
  const rival=f.home===s.team?f.away:f.home
  for(const win of [true,false,true,true])s=play(s,win)
  assert.equal(s.champion,s.team)
  const paper=edition(undefined,s)
  assert.deepEqual(paper.winning,teams[s.team])
  assert.match(paper.detail,/\b3[–-]1\b/)
  assert.match(paper.opinion,/\b4\b/)
  assert.deepEqual(paper.rows.map(row=>row[1]),[s.team,rival,s.team,s.team].map(t=>teams[t].short+' 24–18'))
})

test('the fourth-quarter column uses the corrected deficit and the actual final quarter',()=>{
  const g=createGame(),r=g.ref
  for(let q=1;q<=4;q++){
    r.period=q
    const score=(player:number,value:number)=>log(r,{kind:'score',player,value,text:''})
    if(q<4){
      score(0,1)
      score(2,3)
      if(q===3){
        score(2,2)
        log(r,{kind:'review',player:2,value:-2,stat:'void',text:''})
      }
      log(r,{kind:'period',text:''})
      log(r,{kind:'restart',text:''})
    }else{
      for(let n=0;n<3;n++)score(0,3)
      score(2,1)
    }
  }
  Object.assign(r,{phase:'final',winner:0})
  const paper=edition(g)
  assert.deepEqual([paper.won,paper.lost],[12,10])
  assert.match(paper.detail,/3[–-]9/)
  assert.match(paper.detail,/9[–-]1/)
  assert.match(paper.opinion,/\b6\b/)
})

test('the columnist notices playmakers and the chair only comes out after Baker loses',()=>{
  const g=createGame({home:2,away:0})
  Object.assign(g.ref,{phase:'final',score:[19,14],winner:0})
  g.ref.stats[0].points=10
  Object.assign(g.ref.stats[1],{points:9,assists:7})
  const playmaker=edition(g)
  assert.match(playmaker.opinion,/\b7\b/)
  assert.ok(playmaker.opinion.includes(g.players[1].name.split(' ').at(-1)!))
  assert.doesNotMatch(playmaker.opinion,/chair/i)
  Object.assign(g.ref,{score:[19,20],winner:1})
  const chair=edition(g)
  assert.match(chair.opinion,/chair/i)
  assert.ok(chair.opinion.includes(g.players[2].name))
})

test('a full simulated season produces varied, repeatable copy that fits the paper',()=>{
  let s=start()
  const titles=new Set<string>(),opinions=new Set<string>()
  while(nextGame(s)){
    s=simulateNext(s,[0,1])
    const p=edition(undefined,s)
    assert.deepEqual(edition(undefined,s),p)
    assert.ok(p.byline.length>0 && p.byline.length<=20)
    assert.ok(p.title.length<=29,p.title)
    assert.ok(p.lead.length<=78,p.lead)
    assert.ok(p.detail.length<=79,p.detail)
    const second=p.opinion.slice(p.opinion.lastIndexOf(' ',45)+1)
    assert.ok(p.opinion.length<=86 && second.length<=45,p.opinion)
    assert.doesNotMatch(p.opinion,/chair/i)
    titles.add(p.title)
    opinions.add(p.opinion)
  }
  assert.ok(titles.size>=10)
  assert.ok(opinions.size>=12)
})
