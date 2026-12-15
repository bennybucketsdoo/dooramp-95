import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { teams } from '../src/fixture.ts'
import { command, createGame } from '../src/game/flow.ts'
import { bios, validLineup } from '../src/game/roster.ts'
import { snapshot } from '../src/game/model.ts'
import { finishAttempt, nextPeriod, officiate, reconcile, tickRef } from '../src/rules/index.ts'
import { vec } from '../src/shared.ts'
import type { Pair } from '../src/shared.ts'
import { defaults, matchSettings, starters } from '../src/ui/settings.ts'

const expected = [
  ['Murray Mice','Adam Swartzfager','Ben Martinsen','Clark Sheffield','Jaxon Gladhart','Frank Patrone'],
  ['Trampoline Titans','Finn Anderegg','Eros Mejia','Ben Hoag','Jameson Bench'],
  ['River Kings','Ashton Anderegg','Eli Huntsman','Jack Baker','Daniel Hassan'],
  ["BDT's",'David Anderegg','Devin Murray','Zachary Armijo','Aiden Shipp'],
  ['Freaky Fredholers','Grant Bowers','Isaac Cameron','Archer Rugh','Isaac Solomon'],
]
test('all 21 supplied names appear in order, with distinct jerseys per club and numeric abilities',()=>{
  const sheet=readFileSync(new URL('../docs/rosters.md',import.meta.url),'utf8')
  assert.deepEqual(teams.map(t=>[t.name,...bios(t).map(row=>row[0])]),expected)
  assert.equal(new Set(teams.flatMap(team=>bios(team).map(row=>row[0]))).size,21)
  for(const [i,team] of teams.entries()){
    const rows=bios(team)
    assert.equal(new Set(rows.map(row=>row[1])).size,rows.length)
    assert.ok(sheet.includes('## '+team.name))
    for(const [j,bio] of rows.entries()){
      const [,number,speed,jump,shooting,passing,defense,control,stamina]=bio
      assert.ok(Number.isInteger(number) && number>=1 && number<=99)
      const abilities=[speed,jump,shooting,passing,defense,control,stamina]
      assert.ok(abilities.every(n=>Number.isInteger(n) && n>=1 && n<=10))
      const total=abilities.reduce((a,b)=>a+b)
      const developing=[[2],[1],[3],[1],[2,3]][i].includes(j)
      if(j===0)assert.equal(total,63)
      else if(developing)assert.ok(total<=43 && shooting<=6)
      else assert.ok(total>=52 && total<=57 && shooting>=7 && shooting<=8)
      assert.ok(sheet.includes('| '+bio.slice(0,10).join(' | ')+' |'))
    }
  }
})

test('every ordered pair can start for either seat without duplicates or missing teammates',()=>{
  for(const [i,team] of teams.entries()){
    const list=bios(team)
    for(const a of list.keys())for(const b of list.keys()){
      if(a===b)continue
      const lineup:Pair<Pair<number>>=[[a,b],[b,a]]
      const g=createGame({home:i,away:i,lineups:lineup})
      assert.deepEqual(g.ref.active,[0,1,2,3])
      for(const side of [0,1] as const){
        const group=g.players.filter(p=>p.team===side)
        assert.deepEqual(group.filter(p=>p.active).map(p=>p.name),lineup[side].map(k=>list[k][0]))
        assert.deepEqual(group.map(p=>p.name).sort(),list.map(row=>row[0]).sort())
        for(const p of group){
          assert.equal(g.players[p.id],p)
          assert.equal(g.ref.sides[p.id],p.team)
          assert.deepEqual([p.name,p.number,p.speed,p.jump,p.shooting,p.passing,p.defense,p.control,p.stamina,
            p.signature,p.skin,p.hair],list.find(row=>row[0]===p.name))
        }
      }
    }
  }
})

test('all 25 matchups can substitute the last listed player on each side and retain the replay',()=>{
  for(const home of teams.keys())for(const away of teams.keys()){
    const g=createGame({home,away,humans:2}), r=g.ref
    const size=bios(teams[home]).length+bios(teams[away]).length
    assert.equal(g.players.length,size)
    assert.equal(g.agents.length,size)
    assert.equal(r.stats.length,size)
    const before=snapshot(g)
    finishAttempt(r)
    assert.ok(command(g,{kind:'next'}))
    assert.ok(command(g,{kind:'timeout',team:r.possession}))
    for(const side of [0,1] as const){
      const into=g.players.filter(p=>p.team===side).at(-1)!
      const out=side*2
      assert.equal(into.name,bios(g.teams[side]).at(-1)![0])
      assert.equal(command(g,{kind:'sub',out:2-out,into:into.id}),false)
      assert.ok(command(g,{kind:'sub',out,into:into.id}))
      assert.equal(g.controlled[side],into.id)
      assert.equal(g.players.filter(p=>p.team===side && p.active).length,2)
      assert.ok(before.players[out].active && !before.players[into.id].active)
    }
    assert.ok(command(g,{kind:'resume'}))
    assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  }
})

test('Benny Buckets follows Ben Martinsen through team renames, lineup order and both sides',()=>{
  for(const [home,away,side] of [[0,1,0],[1,0,1],[0,0,0],[1,4,null],[2,1,null]] as const){
    for(const pair of [[0,1],[1,4],[4,2]] as Pair<number>[]){
      const prefs=defaults()
      prefs.home=home;prefs.away=away;prefs.labels[0]='New Name'
      prefs.lineups[0][home]=[...pair];prefs.lineups[1][away]=[...pair]
      prefs.benny=true
      const before=structuredClone(prefs)
      const g=createGame(matchSettings(prefs)), r=g.ref
      assert.deepEqual(prefs,before)
      assert.deepEqual(g.players.filter(p=>p.ben).map(p=>[p.name,p.number,p.team]),side==null?[]:[['Ben Martinsen',95,side]])
      assert.ok(g.players.every(p=>p.name!=='Ben Hoag'||!p.ben))
      if(side===null){assert.equal(r.config.ben,null);continue}
      assert.deepEqual(starters(prefs,side),pair.includes(1)?pair:[pair[0],1])
      const id=r.config.ben!
      assert.equal(g.players[id].name,'Ben Martinsen')
      finishAttempt(r)
      assert.ok(command(g,{kind:'next'}))
      assert.equal(r.holder,id)
      for(let q=2;q<=5;q++){
        officiate(r,{kind:'release',player:id,part:'hands',action:'mat',tick:r.tick+1,
          p:vec(0,-3,4),before:vec(),after:vec(0,0,-8)})
        tickRef(r,r.tick+r.clock)
        assert.equal(r.phase,'period')
        if(q===5){nextPeriod(r,id===0?2:0);break}
        assert.ok(command(g,{kind:'next'}))
        assert.equal(r.holder,id)
        assert.equal(g.ball.holder,id)
        assert.equal(r.period,q)
      }
      assert.equal(r.period,5)
      assert.equal(r.phase,'opening')
      assert.notEqual(r.holder,id)
      prefs.benny=false
      assert.deepEqual(starters(prefs,side),pair)
    }
  }
})

test('malformed saved pairs never select the same player twice or borrow a fifth slot',()=>{
  for(const pair of [null,[],[1],[0,0],[1,2,3],[-1,1],[0,1.5],['2',0],[0,4]]){
    assert.equal(validLineup(teams[4],pair),false)
  }
  assert.equal(validLineup(teams[0],[4,0]),true)
  const g=createGame({home:1,away:0,lineups:[[0,4],[1,1]]})
  assert.deepEqual(g.players.slice(0,4).map(p=>p.name),['Finn Anderegg','Eros Mejia','Adam Swartzfager','Ben Martinsen'])
})
