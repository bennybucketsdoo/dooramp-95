import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { teams } from '../src/fixture.ts'
import { MYSTERY_PLAYER, overall } from '../src/preset.ts'
import type { Bio } from '../src/preset.ts'
import { command, createGame, preparePeriodSubs } from '../src/game/flow.ts'
import { stepGame } from '../src/game/step.ts'
import { bios, matchBio, teamLabel, validLineup } from '../src/game/roster.ts'
import { snapshot } from '../src/game/model.ts'
import { finishAttempt, nextPeriod, officiate, reconcile, tickRef } from '../src/rules/index.ts'
import { neutral, vec } from '../src/shared.ts'
import type { Input, Pair } from '../src/shared.ts'
import { defaults, loadPrefs, matchSettings, savePrefs, starters } from '../src/ui/settings.ts'

const expected = [
  ['Murray Mice','Adam Swartzfager','Ben Martinsen','Clark Sheffield','Jaxon Gladhart','Frank Patrone'],
  ['Trampoline Titans','Finn Anderegg','Eros Mejia','Ben Hoag','Jameson Bench'],
  ['River Kings','Ashton Anderegg','Eli Huntsman','Jack Baker','Daniel Hassan'],
  ["BDT's",'David Anderegg','Devin Murray','Zachary Armijo','Aiden Shipp'],
  ['Freaky Fredholers','Grant Bowers','Isaac Cameron','Archer Rugh','Isaac Solomon'],
  ['Murray Mice','Adam Swartzfager','Ben Martinsen','Orion Anderegg','Isaac Cameron','Frank Patrone'],
  ['Reno Reapers','Ashton Anderegg','Eli Huntsman','Jaxon Gladhart','Zachary Armijo'],
  ['Jolly Jackracker','Finn Anderegg','Jack Baker','Cooper Armijo','Archer Rugh'],
  ['Bowling Bobblers','Owen Buckwalter','Grant Bowers','Owen Simmons','Liam Cook','Max Goodman'],
  ['Vatos','Marcus Lopez','Bernardo Lopez','Pedro Martinez','Dan Johnson','Denize Rodrigez','Ben Quadernos'],
  ['Centerville Sharks','Henry Richeston','Tony Johnston','Joseph Garig','Nate Clackston','Mack Diaz','Richard Long','Benson Macklemore','Rodrick Hemsworth'],
  ['Midwood Berry Pickers','Alwick Inglewood','Marcus Eubanc','Arnold Smitts','Kenny Smith','Thannagon Inglewood','Carter Thompson','Tyler Thueson'],
  ['Green Hollow Grasshoppers','Dakary Simons','Markus Johnson','Zach Collier','Max Culligan','Langston Crawford','Isaac Smith'],
  ['KruckBuckles','Doofus Kruckbuckles','John Spuns','David Dooey','Mickey Houston'],
  ['Scooter Cutters','David Anderegg','Creighton Strong','Tim Spens','Tim Daley','John Spens','Brett Gold','Joey Anderson','Tyler Herd'],
  ['Midville Stallions','Markus Smith','Mack Seymour','Arthur Moore','Ricky Berg','Thomas White','Thomas Black','Asher Pickins','Max Turner'],
  ['Sleepy Hills Bobcats','Tony Patchouli','Justin Barrington','Arthur Barrington','Clint Roughwood','John Leon','Parker Spens','Malaki Jackson'],
]
test('OVR weights six independent skills and excludes all three stamina levels',()=>{
  const bio:Bio=[...bios(teams[0])[0]]
  for(const index of [2,3,4,5,6,7] as const)bio[index]=1
  assert.equal(overall(bio),10)
  for(const [index,expected] of [[2,21],[3,21],[4,31],[5,21],[6,31],[7,26]] as const){
    bio[index]=10
    assert.equal(overall(bio),expected)
    bio[index]=1
  }
  for(const index of [2,3,4,5,6,7] as const)bio[index]=10
  assert.equal(overall(bio),100)
  for(const row of teams.flatMap(bios)){
    const copy:Bio=[...row]
    for(const level of [1,2,3] as const){
      copy[8]=level
      assert.equal(overall(copy),overall(row))
    }
  }
})

test('all roster entries appear in order, with distinct jerseys per club and numeric abilities',()=>{
  const sheet=readFileSync(new URL('../docs/rosters.md',import.meta.url),'utf8')
  assert.deepEqual(teams.map(t=>[t.name,...bios(t).map(row=>row[0])]),expected)
  assert.deepEqual(teams.map(t=>t.year),[2026,2026,2026,2026,2026,2025,2025,2025,2025,...Array(8).fill(undefined)])
  for(const team of teams.slice(9))assert.equal(teamLabel(team),team.name)
  assert.equal(new Set(teams.map(teamLabel)).size,teams.length)
  assert.equal(new Set(teams.map(t=>t.short)).size,teams.length)
  const names=teams.flatMap(team=>bios(team).map(row=>row[0]))
  assert.equal(names.length,93)
  assert.equal(new Set(names).size,80)
  // Check the individual ratings for each team in roster order, including returning players.
  const expectedOvr=[
    [96,68,41,66,57],[88,55,60,65],[94,66,69,46],[96,35,59,48],[77,66,24,35],
    [86,56,12,55,42],[89,46,56,55],[76,38,24,18],[79,78,49,59,42],
    [85,62,58,58,76,70],[99,96,97,95,94,94,88,78],[86,95,78,65,24,46,12],
    [98,93,78,67,60,55],[78,39,25,'???'],[100,98,98,89,96,96,95,78],
    [85,78,74,71,69,68,66,65],
    [87,82,75,68,65,72,59],
  ]
  for(const [i,team] of teams.entries()){
    const rows=bios(team)
    assert.equal(new Set(rows.map(row=>row[1])).size,rows.length)
    const section=sheet.split('## '+team.name+(team.year?' ('+team.year+')':''))[1]?.split('\n## ')[0]
    assert.ok(section)
    assert.deepEqual(rows.map(b=>b[0]===MYSTERY_PLAYER?'???':overall(b)),expectedOvr[i],teamLabel(team))
    for(const bio of rows){
      const [,number,speed,jump,shooting,popUps,defense,control,stamina]=bio
      assert.ok(Number.isInteger(number) && number>=1 && number<=99)
      const abilities=[speed,jump,shooting,popUps,defense,control]
      assert.ok(abilities.every(n=>Number.isInteger(n) && n>=0 && n<=10))
      assert.ok([1,2,3].includes(stamina))
      const total=abilities.reduce((a,b)=>a+b)
      const ovr=overall(bio)
      assert.equal(ovr,Math.round((2*total+2*shooting+2*defense+control)*10/17))
      const ratings=bio[0]===MYSTERY_PLAYER?Array(8).fill('???'):[ovr,...bio.slice(2,9)]
      assert.ok(section.includes('| '+[bio[0],number,...ratings,bio[9]].join(' | ')+' |'))
    }
  }
})

test('Finn captains the Jackrackers with Jack second for both home and away defaults',()=>{
  const club=teams.findIndex(t=>t.logo==='jackracker')
  const g=createGame({home:club,away:club})
  for(const side of [0,1] as const){
    const pair=g.players.filter(p=>p.team===side&&p.active)
    assert.deepEqual(pair.map(p=>[p.name,p.ovr]),[['Finn Anderegg',76],['Jack Baker',38]])
    assert.equal(pair[0].number,g.teams[side].captainNumber)
  }
  assert.equal(teams.find(t=>t.logo==='titans')!.captainNumber,undefined)
})

test('legacy Quick Game lineups keep a chosen Jackracker alongside a reserve across reloads',()=>{
  const club=teams.findIndex(t=>t.logo==='jackracker'),p=defaults()
  p.home=p.away=club
  p.lineups[0][club]=[0,2]
  p.lineups[1][club]=[3,1]
  let saved=JSON.stringify(p)
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>saved,setItem:(_key:string,value:string)=>{saved=value},
  }})
  try{
    for(let i=0;i<2;i++){
      const prefs=loadPrefs(),g=createGame(matchSettings(prefs))
      assert.deepEqual(g.players.slice(0,4).map(p=>p.name),['Jack Baker','Cooper Armijo','Archer Rugh','Finn Anderegg'])
      assert.ok(savePrefs(prefs))
    }
  }finally{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})

test('only Cutters David reaches 100 and the two Cutters at 98 have distinct strengths',()=>{
  const cutters=teams.find(t=>t.logo==='scooters')!
  const [david,creighton,tim]=bios(cutters)
  assert.deepEqual(teams.flatMap(bios).filter(b=>overall(b)===100),[david])
  assert.equal(overall(bios(teams.find(t=>t.logo==='bdt')!)[0]),96)
  assert.equal(creighton[6],10)
  assert.ok(creighton[6]>tim[6] && tim[2]>creighton[2] && tim[5]>creighton[5])
  assert.equal(overall(creighton),overall(tim))
})

test('Zach Collier has 9 Shooting and Langston Crawford has six even skills',()=>{
  const rows=bios(teams.find(t=>t.logo==='hoppers')!)
  assert.equal(rows.find(b=>b[0]==='Zach Collier')![4],9)
  assert.deepEqual(rows.find(b=>b[0]==='Langston Crawford')!.slice(2,8),[6,6,6,6,6,6])
})

test('Tyler Thueson keeps all three zero ratings on the court and in replays',()=>{
  const home=teams.findIndex(t=>t.logo==='berries')
  const g=createGame({home,away:0,lineups:[[6,0],[0,1]]})
  for(const p of [g.players[0],snapshot(g).players[0]]){
    assert.equal(p.name,'Tyler Thueson')
    assert.deepEqual([p.speed,p.jump,p.shooting,p.popUps,p.defense,p.control,p.stamina],[2,2,0,0,3,0,1])
    assert.equal(p.ovr,12)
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
          const row=matchBio(list.find(row=>row[0]===p.name)!,g.setup.seed)
          assert.equal(p.ovr,overall(row))
          assert.deepEqual([p.name,p.number,p.speed,p.jump,p.shooting,p.popUps,p.defense,p.control,p.stamina,
            p.signature,p.skin,p.hair],row)
        }
      }
    }
  }
})

test('all 289 matchups can substitute the last listed player on each side and retain the replay',()=>{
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
      assert.equal(into.ovr,overall(matchBio(bios(g.teams[side]).at(-1)!,g.setup.seed)))
      assert.equal(before.players[into.id].ovr,into.ovr)
      assert.equal(g.players.filter(p=>p.team===side && p.active).length,2)
      assert.ok(before.players[out].active && !before.players[into.id].active)
    }
    assert.ok(command(g,{kind:'resume'}))
    assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  }
})

test('cross-year matchups keep ratings separate, including fatigue, reordering and renames',()=>{
  const g=createGame({home:5,away:0,lineups:[[1,0],[0,1]],labels:['Current','','','','','Original']})
  assert.deepEqual(g.teams.map(teamLabel),["Original '25","Current '26"])
  const bens=g.players.filter(p=>p.name==='Ben Martinsen')
  assert.deepEqual(bens.map(p=>[p.team,p.number,p.ovr]),[[0,95,56],[1,95,68]])
  bens[0].energy=12
  assert.deepEqual(bens.map(p=>p.ovr),[56,68])
  assert.equal(bens[1].energy,100)
  const prior=teams.filter(t=>t.year===2025).flatMap(bios)
  for(const row of teams.slice(0,5).flatMap(bios)){
    const old=prior.find(b=>b[0]===row[0])
    if(!old)continue
    assert.deepEqual([old[1],...old.slice(9)],[row[1],...row.slice(9)])
    assert.notDeepEqual(old.slice(2,9),row.slice(2,9))
  }
})

test('Ben Quadernos and Ben Hoag can both start without triggering Ben Rule',()=>{
  const prefs=defaults()
  prefs.benny=true
  prefs.home=teams.findIndex(t=>t.logo==='vatos')
  prefs.away=teams.findIndex(t=>t.logo==='titans')
  prefs.lineups[0][prefs.home]=[5,4]
  prefs.lineups[1][prefs.away]=[2,0]
  const g=createGame(matchSettings(prefs))
  assert.equal(g.players[0].name,'Ben Quadernos')
  assert.equal(g.players[2].name,'Ben Hoag')
  assert.ok(g.players.every(p=>!p.ben))
  assert.equal(g.ref.config.ben,null)
  assert.equal(g.ref.phase,'opening')
})

test('Ben Rule follows Ben Martinsen through both seasons, team renames, lineup order and both sides',()=>{
  for(const [home,away,side] of [[0,1,0],[1,0,1],[0,0,0],[1,4,null],[2,1,null],[0,5,0],[5,0,0],[5,5,0],[8,5,1],[5,6,0]] as const){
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
      if(side===null){
        assert.equal(r.config.ben,null)
        assert.equal(r.phase,'opening')
        assert.equal(r.events[0].text,'SHOOT FOR BALL')
        continue
      }
      assert.deepEqual(starters(prefs,side),pair.includes(1)?pair:[pair[0],1])
      const id=r.config.ben!
      assert.equal(g.players[id].name,'Ben Martinsen')
      assert.equal(r.phase,'inbound')
      assert.equal(r.tick,0)
      assert.equal(g.ball.holder,id)
      assert.equal(r.possession,side)
      assert.equal(r.events.length,1)
      assert.equal(r.events[0].text,'BEN RULE')
      assert.equal(command(g,{kind:'next'}),false)
      assert.equal(r.holder,id)
      for(let q=2;q<=5;q++){
        officiate(r,{kind:'release',player:id,part:'hands',action:'mat',tick:r.tick+1,
          p:vec(0,-3,4),before:vec(),after:vec(0,0,-8)})
        officiate(r,{kind:'bounce',surface:'mat',tick:r.tick+1,p:vec(),before:vec(0,0,-8),after:vec(0,0,6)})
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
      assert.equal(createGame(matchSettings(prefs)).ref.phase,'opening')
    }
  }
})

test('Ben can inbound from the first input in League and Classic with no shot or points',()=>{
  for(const mode of ['league','classic'] as const){
    const prefs=defaults()
    prefs.benny=true; prefs.home=1; prefs.away=5; prefs.config.mode=mode
    const g=createGame({...matchSettings(prefs),humans:2})
    const r=g.ref,id=r.config.ben!
    assert.equal(g.controlled[1],id)
    assert.equal(g.ball.holder,id)
    stepGame(g,[neutral(),{...neutral(),pass:true}])
    assert.equal(r.phase,'play')
    assert.equal(r.benRequired,false)
    assert.equal(r.lastRelease?.action,'inbound')
    assert.equal(r.lastRelease?.player,id)
    assert.deepEqual(r.stats[id].attempts,[0,0,0])
    assert.deepEqual(r.score,[0,0])
    assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  }
})

test('Quarter subs restore Ben in his original slot, keep his selected partner and unlock both in OT',()=>{
  for(const side of [0,1] as const)for(const slot of [0,1] as const){
    const pair:Pair<number>=slot===0?[1,2]:[2,1]
    const g=createGame({home:side?1:0,away:side?5:1,lineups:[pair,pair],humans:2,benny:true})
    const r=g.ref,ben=r.config.ben!,partner=side*2+1-slot
    const [reserve,newPartner]=g.players.filter(p=>p.team===side && !p.active).map(p=>p.id)
    const advanceToBreak=()=>{
      const inputs:Pair<Input>=[neutral(),neutral()]
      inputs[side].pass=true
      stepGame(g)
      stepGame(g,inputs)
      assert.equal(r.phase,'play')
      assert.ok(command(g,{kind:'injury'}))
      assert.ok(command(g,{kind:'sub',out:ben,into:reserve}))
      assert.ok(command(g,{kind:'resume'}))
      officiate(r,{kind:'bounce',surface:'mat',tick:++g.tick,p:vec(),before:vec(0,0,-8),after:vec(0,0,6)})
      g.tick+=r.clock
      tickRef(r,g.tick)
      assert.equal(r.phase,'period')
    }
    advanceToBreak()
    preparePeriodSubs(g)
    preparePeriodSubs(g)
    assert.deepEqual(r.active,[0,1,2,3])
    assert.equal(r.events.filter(e=>e.kind==='sub'&&e.player===ben).length,1)
    assert.equal(command(g,{kind:'sub',out:ben,into:reserve}),false)
    assert.ok(command(g,{kind:'sub',out:partner,into:newPartner}))
    assert.ok(command(g,{kind:'next'}))
    assert.equal(g.ball.holder,ben)
    assert.equal(r.active[partner],newPartner)
    // Skipping the sub screen and doing another quarter must preserve the pair too.
    advanceToBreak()
    assert.ok(command(g,{kind:'next'}))
    assert.equal(g.ball.holder,ben)
    assert.equal(r.active[partner],newPartner)
    advanceToBreak()
    preparePeriodSubs(g)
    assert.ok(command(g,{kind:'next'}))
    assert.equal(g.ball.holder,ben)
    assert.equal(g.players[newPartner].active,true)
    assert.deepEqual(r.timeouts,[1,1])
    advanceToBreak()
    preparePeriodSubs(g)
    assert.equal(g.players[ben].active,false)
    assert.ok(command(g,{kind:'sub',out:reserve,into:ben}))
    assert.ok(command(g,{kind:'sub',out:ben,into:reserve}))
    assert.ok(command(g,{kind:'next'}))
    assert.equal(r.phase,'opening')
    assert.equal(r.period,5)
    assert.equal(r.benRequired,false)
    assert.equal(g.players[ben].active,false)
    assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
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
