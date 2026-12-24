import assert from 'node:assert/strict'
import { test } from 'node:test'
import { teams } from '../src/fixture.ts'
import { advance, clubs, createSeason, nextGame, playoffSize, seriesPairings, standings, validSeason, winnerOf } from '../src/season.ts'
import type { Fixture, Season } from '../src/season.ts'

const start=(team=0)=>createSeason(team,1995,120,'pro')
const involves=(f:Fixture,t:number)=>f.home===t || f.away===t
const restore=(s:Season)=>{
  const data:unknown=JSON.parse(JSON.stringify(s))
  assert.ok(validSeason(data))
  return data
}
function play(s:Season,win:boolean){
  const game=nextGame(s)!
  return advance(s,(game.home===s.team)===win?[21,16]:[16,21])
}
function regular(win:boolean){
  let s=start()
  for(let n=0;n<32;n++){
    assert.equal(nextGame(s)?.stage,'regular')
    s=play(s,win)
  }
  return s
}

test('all 17 clubs play every opponent at home and away with one bye per leg',()=>{
  assert.deepEqual(clubs(),teams.map((_,i)=>i))
  assert.equal(clubs().length,17)
  assert.equal(teams[15].logo,'stallions')
  assert.equal(teams[16].logo,'bobcats')
  for(const team of clubs()){
    const s=start(team)
    assert.equal(s.games.length,272)
    assert.equal(nextGame(s)?.round,1)
    assert.ok(s.games.every(f=>f.stage==='regular' && !f.score))
    for(let round=1;round<=34;round++){
      const today=s.games.filter(f=>f.round===round)
      assert.equal(today.length,8)
      assert.equal(new Set(today.flatMap(f=>[f.home,f.away])).size,16)
    }
    for(const t of clubs()){
      const opponents=clubs().filter(id=>id!==t)
      const home=s.games.filter(f=>f.home===t).map(f=>f.away)
      assert.equal(home.length,16)
      assert.deepEqual(new Set(home),new Set(opponents))
      for(const leg of [0,1]){
        const games=s.games.filter(f=>involves(f,t)&&Math.floor((f.round-1)/17)===leg)
        assert.equal(games.length,16)
        assert.deepEqual(new Set(games.map(f=>f.home===t?f.away:f.home)),new Set(opponents))
      }
    }
    assert.ok(validSeason(s))
  }
})

test('sim is repeatable after a reload, uses quarter length and leaves the managed result independent',()=>{
  const source=start(),sim=advance(source),played=advance(source,[9,42])
  assert.deepEqual(source,start())
  assert.deepEqual(advance(restore(source)),sim)
  assert.deepEqual(advance(restore(sim)),advance(sim))
  assert.deepEqual(sim.games.filter(f=>!involves(f,0)),played.games.filter(f=>!involves(f,0)))
  assert.deepEqual(played.games.find(f=>involves(f,0))?.score,[9,42])
  const totals=(quarter:number)=>advance(createSeason(0,1995,quarter,'pro')).games
    .reduce((sum,f)=>sum+(f.score?f.score[0]+f.score[1]:0),0)
  assert.ok(totals(120)>totals(15)*3)
  assert.notDeepEqual(advance({...source,seed:12345}).games,sim.games)
})

test('standings use wins, losses, point differential, points for and stable club order',()=>{
  const s=start()
  const match=(home:number,away:number,a:number,b:number):Fixture=>({stage:'regular',round:1,home,away,score:[a,b]})
  s.games=[match(0,6,8,4),match(1,7,9,5),match(2,8,6,1),match(3,9,6,1),
    match(4,10,10,1),match(5,4,2,1),match(5,11,1,0)]
  assert.deepEqual(standings(s).slice(0,6).map(r=>r.team),[5,2,3,1,0,4])
  assert.deepEqual(standings(s)[0],{team:5,wins:2,losses:0,pf:3,pa:1})
})

test('an away instant win counts even if the score is tied or lower',()=>{
  const s=start()
  assert.equal(nextGame(s)?.away,0)
  for(const points of [3,28]){
    const out=restore(advance(s,[points,3],0))
    assert.equal(winnerOf(out.games.find(f=>involves(f,0))!),0)
    assert.deepEqual(standings(out).find(row=>row.team===0),{team:0,wins:1,losses:0,pf:3,pa:points})
  }
  assert.throws(()=>advance(s,[21,21]))
  assert.throws(()=>advance(s,[7,2],0))
  assert.throws(()=>advance(s,[7,2],9))
  assert.throws(()=>advance(s,[-1,2]))
})

test('top eight play a fixed bracket with home advantage and a deciding fifth finals game',()=>{
  let s=regular(true)
  const table=standings(s), ids=table.map(row=>row.team)
  assert.equal(table[0].team,0)
  assert.equal(table[0].wins,32)
  assert.equal(playoffSize,8)
  assert.deepEqual(seriesPairings(s,'quarter'),[[ids[0],ids[7]],[ids[3],ids[4]],[ids[1],ids[6]],[ids[2],ids[5]]])
  assert.deepEqual(seriesPairings(s,'semi'),[])
  for(const stage of ['quarter','semi','final'] as const){
    const homes=stage==='final'?[true,true,false,false,true]:[true,false,true]
    for(const [i,home] of homes.entries()){
      const f=nextGame(s)!
      assert.equal(f.stage,stage)
      assert.equal(f.round,i+1)
      assert.equal(f.home===0,home)
      assert.equal(s.champion,undefined)
      s=restore(stage==='final' && i===4?advance(s,[3,27],0):play(s,i%2===0))
    }
  }
  assert.equal(s.champion,0)
  assert.equal(nextGame(s),undefined)
  assert.deepEqual(standings(s),table)
  assert.equal(advance(s),s)
  const semis=seriesPairings(s,'semi'),final=seriesPairings(s,'final')
  assert.ok([ids[3],ids[4]].includes(semis[0][1]))
  assert.ok(semis[1].some(id=>[ids[1],ids[6]].includes(id)))
  assert.ok(semis[1].some(id=>[ids[2],ids[5]].includes(id)))
  assert.ok(semis[1].includes(final[0][1]))
})

test('elimination finishes the remaining CPU games, and sweeps skip unnecessary games',()=>{
  const missed=restore(regular(false))
  assert.equal(standings(missed).at(-1)?.losses,32)
  assert.ok(!missed.games.some(f=>f.stage!=='regular' && involves(f,0)))
  const playoff=regular(true)
  const eliminated=restore(play(play(playoff,false),false))
  assert.equal(eliminated.games.filter(f=>f.stage!=='regular' && involves(f,0)).length,2)
  for(const s of [eliminated,missed]){
    assert.notEqual(s.champion,undefined)
    assert.notEqual(s.champion,0)
    assert.ok(s.games.every(f=>f.score && winnerOf(f)!==undefined))
    assert.equal(nextGame(s),undefined)
  }
  let sweep=playoff
  for(let i=0;i<7;i++)sweep=play(sweep,true)
  assert.equal(restore(sweep).champion,0)
})

test('all managed clubs can sim to completion, including reloads and upsets',()=>{
  for(const team of clubs()){
    let s=start(team),rounds=0
    while(nextGame(s)){
      assert.ok(++rounds<=43)
      s=advance(restore(s))
    }
    assert.ok(validSeason(s))
    const table=standings(s)
    assert.ok(table.every(row=>row.wins+row.losses===32))
    assert.equal(table.reduce((n,r)=>n+r.wins,0),272)
    assert.equal(table.reduce((n,r)=>n+r.pf-r.pa,0),0)
    assert.ok(table.slice(0,8).some(row=>row.team===s.champion))
    for(const stage of ['quarter','semi','final'] as const){
      for(const [high,low] of seriesPairings(s,stage)){
        const games=s.games.filter(f=>f.stage===stage && involves(f,high))
        assert.ok(table.findIndex(r=>r.team===high)<table.findIndex(r=>r.team===low))
        assert.ok(games.every(f=>involves(f,low) && f.score && f.score[0]!==f.score[1]))
        assert.equal(games[0].home,high)
        const wins=games.filter(f=>f.winner===high).length
        assert.equal(Math.max(wins,games.length-wins),stage==='final'?3:2)
      }
    }
  }
})

test('save validation rejects malformed or partially resolved rounds and broken playoff trees',()=>{
  const fresh=start(),done=regular(false)
  for(const bad of [null,{},[],{...fresh,team:17},{...fresh,difficulty:'bad'},{...fresh,quarter:0},
    {...fresh,clubCount:15},{...fresh,clubCount:16},{...fresh,clubCount:18},{...fresh,clubCount:16.5},
    {...fresh,clubCount:null},{...fresh,clubCount:undefined},
    {...fresh,seed:NaN},{...fresh,games:fresh.games.slice(1)},{...done,champion:undefined}]){
    assert.equal(validSeason(bad),false)
  }
  const partial=start()
  partial.games[0]={...partial.games[0],score:[8,3],winner:partial.games[0].home}
  assert.equal(validSeason(partial),false)
  for(const edit of [
    (s:Season)=>{s.games[0].score=[2.5,6]},
    (s:Season)=>{s.games[1].winner=99},
    (s:Season)=>{s.games[5].round++},
    (s:Season)=>{s.games[272].home=s.games[272].away},
    (s:Season)=>{s.games.pop()},
    (s:Season)=>{s.games.push(s.games.at(-1)!)},
  ]){
    const bad=structuredClone(done)
    edit(bad)
    assert.equal(validSeason(bad),false)
  }
})
