import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { App } from '../src/app.ts'
import { draftSelection, draftStageMs, stageMotion } from '../src/ui/draftStage.ts'
import { teamCourt } from '../src/courts.ts'
import { teams } from '../src/fixture.ts'
import { availablePlayers, captainBio, draftPlayer, openingDraft, pickKey } from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { MYSTERY_PLAYER, overall, ROSTER } from '../src/preset.ts'
import { createSeason, nextGame, simulateNext, standings } from '../src/season.ts'
import { SeasonBook, slotKey } from '../src/seasonSaves.ts'
import { homes } from '../src/ui/brand.ts'
import { choices } from '../src/ui/overlay.ts'
import { hubPages } from '../src/ui/seasonHub.ts'
import { defaults } from '../src/ui/settings.ts'
import type { Nav } from '../src/ui/input.ts'

Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:()=>({}),hidden:false}})
after(()=>{Reflect.deleteProperty(globalThis,'document')})

function memory(){
  const entries=new Map<string,string>()
  return {
    getItem:(k:string)=>entries.get(k)??null,
    setItem:(k:string,v:string)=>{entries.set(k,v)},
  }
}
for(const [club,first,expected] of [
  ['jackracker',0,[['Finn Anderegg',76],['Jack Baker',38]]],
  ['vatos',4,[['Denize Rodrigez',76],['Ben Quadernos',70]]],
  ['sharks',6,[['Benson Macklemore',88],['Rodrick Hemsworth',78]]],
  ['berries',5,[['Carter Thompson',46],['Tyler Thueson',12]]],
  ['hoppers',2,[['Zach Collier',78],['Max Culligan',67]]],
  ['hoppers',4,[['Langston Crawford',60],['Isaac Smith',55]]],
  ['stallions',6,[['Asher Pickins',66],['Max Turner',65]]],
  ['bobcats',5,[['Parker Spens',72],['Malaki Jackson',59]]],
] as const)test(`a saved ${club} season retains starters in slots ${first+1} and ${first+2} after simulation`,()=>{
  const disk=memory(),book=new SeasonBook(disk),team=teams.findIndex(t=>t.logo===club)
  book.start(createSeason(team,25,60,'pro'))
  book.prepare(defaults())
  book.active!.prefs.lineups[0][team]=[first,first+1]
  book.saveTeam()
  book.simulate()
  const reopened=new SeasonBook(disk)
  reopened.prepare(defaults())
  const g=createGame(reopened.setup())
  assert.deepEqual(g.players.filter(p=>p.active&&p.team===0).map(p=>[p.name,p.ovr]),expected)
})

test('old Jackracker seasons use Finn first by default and retain custom starters after saving',()=>{
  const disk=memory(),team=teams.findIndex(t=>t.logo==='jackracker')
  const season=createSeason(team,25,60,'pro')
  for(const [lineup,expected] of [
    [[0,1],['Finn Anderegg','Jack Baker']],
    [[1,0],['Finn Anderegg','Jack Baker']],
    [[2,0],['Cooper Armijo','Jack Baker']],
  ] as const){
    disk.setItem(slotKey(0),JSON.stringify({season,lineup,tactic:'balanced'}))
    for(let i=0;i<2;i++){
      const book=new SeasonBook(disk)
      book.prepare(defaults())
      assert.deepEqual(createGame(book.setup()).players.slice(0,2).map(p=>p.name),expected)
      book.saveTeam()
    }
  }
})

function boot(disk=memory()){
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement)
  const v=app.v
  v.seasons=new SeasonBook(disk)
  Object.assign(v.prefs,{broadcast:false,highlights:false})
  const nav=(...keys:Nav[])=>{for(const key of keys)app.nav(key)}
  v.layer.row=homes.indexOf('FRANCHISE MODE')
  nav('ok')
  return {v,app,nav}
}

const kruck=teams.findIndex(team=>team.logo==='kruck')
function finishOpeningDraft(nav:(...keys:Nav[])=>void){
  for(let round=0;round<3;round++)nav('ok','ok','ok')
}

test('draft stage shows the confirmed pick, skips safely, and allows replaying CPU selections',()=>{
  const disk=memory(),{v,app,nav}=boot(disk)
  app.draw=()=>{}
  nav('ok','up','ok')
  const pick=v.seasons.current!.franchise!.picks.length
  nav('down','ok','ok')
  assert.equal(v.layer.page,'seasonStage')
  assert.equal(Number(v.layer.note),pick)
  const s=v.seasons.current!,f=s.franchise!,selection=draftSelection(f,pick)!
  assert.equal(selection.club,s.team)
  assert.equal(selection.round,1)
  assert.equal(selection.bio[0],f.picks[pick])
  assert.ok(f.picks.length>pick+1)
  const saved=disk.getItem(slotKey(0))
  nav('right','trade','view','ok')
  assert.equal(v.layer.page,'seasonDraft')
  assert.equal(v.layer.row,0)
  nav('extra','view')
  assert.equal(v.layer.page,'seasonStage')
  assert.notEqual(draftSelection(f,Number(v.layer.note))!.club,s.team)
  app.update(draftStageMs-1)
  assert.equal(v.layer.page,'seasonStage')
  app.update(draftStageMs)
  assert.equal(v.layer.page,'seasonDraft')
  assert.equal(v.layer.tab,1)
  assert.equal(v.layer.row,f.picks.length-1)
  assert.equal(disk.getItem(slotKey(0)),saved)
  nav('back','view','right','ok')
  assert.equal(v.layer.page,'seasonDraft')
  assert.equal(draftSelection(v.seasons.current!.franchise!,f.picks.length),undefined)
  nav('ok','ok')
  assert.equal(v.layer.page,'seasonStage')
  assert.equal(draftSelection(v.seasons.current!.franchise!,Number(v.layer.note))!.round,3)
  nav('back')
  assert.equal(v.layer.page,'seasonHub')
})

test('the draft walk reaches center stage, stops and turns to salute',()=>{
  const entry=stageMotion(0),walk=stageMotion(800),pose=stageMotion(2300)
  assert.ok(entry.x<walk.x&&walk.x<pose.x&&pose.x===320)
  assert.ok(Math.hypot(walk.v.x,walk.v.y)>0)
  assert.equal(Math.hypot(pose.v.x,pose.v.y),0)
  assert.equal(walk.salute,0)
  assert.ok(pose.salute>0&&pose.salute<1)
  assert.notDeepEqual(walk.face,pose.face)
})

test('a traded selection wears the drafting team jersey and keeps the pool bio intact',()=>{
  const f=openingDraft(4),club=f.order.find(id=>teams[id].logo==='jackracker')!
  const captain=captainBio(club)
  const prospect=availablePlayers(f).find(b=>b[1]===captain[1])!
  f.rights={[pickKey(1,1,f.order[0])]:club}
  draftPlayer(f,prospect[0])
  const selection=draftSelection(f,0)!
  assert.equal(selection.club,club)
  assert.equal(selection.bio[0],prospect[0])
  assert.notEqual(selection.bio[1],captain[1])
  assert.equal(prospect[1],captain[1])
})

function mysteryRatings(g:ReturnType<typeof createGame>){
  const p=g.players.find(p=>p.name===MYSTERY_PLAYER)!
  const skills=[p.speed,p.jump,p.shooting,p.popUps,p.defense,p.control] as const
  assert.ok(skills.every(n=>Number.isInteger(n)&&n>=0&&n<=10))
  assert.ok([1,2,3].includes(p.stamina))
  assert.equal(p.ovr,overall([p.name,p.number,...skills,p.stamina,p.signature,p.skin,p.hair]))
  return [...skills,p.stamina]
}

test('Quick Game rerolls Mickey on rematch and preserves the original game and roster',t=>{
  const {v,app}=boot()
  v.prefs.home=kruck
  const roster=structuredClone(ROSTER.kruck)
  const rand=t.mock.method(Math,'random',()=>.2)
  app.newGame()
  const game=v.game,first=mysteryRatings(game)
  assert.deepEqual(mysteryRatings(createGame(game.setup)),first)
  rand.mock.mockImplementation(()=>.8)
  app.newGame(game.setup.court)
  assert.notDeepEqual(mysteryRatings(v.game),first)
  assert.deepEqual(mysteryRatings(game),first)
  assert.deepEqual(ROSTER.kruck,roster)
})

test('Mickey keeps his roll when starting, saving or simulating the same fixture and changes next game',()=>{
  const disk=memory(),book=new SeasonBook(disk)
  book.start(createSeason(kruck,310,60,'pro'))
  book.prepare(defaults())
  const first=mysteryRatings(createGame(book.setup()))
  book.active!.prefs.lineups[0][kruck]=[3,0]
  book.saveTeam()
  const reload=new SeasonBook(disk)
  reload.prepare(defaults())
  const game=createGame(reload.setup())
  assert.equal(game.players[0].name,MYSTERY_PLAYER)
  assert.deepEqual(mysteryRatings(game),first)
  book.simulate()
  reload.simulate()
  assert.deepEqual(reload.current,book.current)
  reload.prepare(defaults())
  assert.notDeepEqual(mysteryRatings(createGame(reload.setup())),first)
})
for(const count of [15,16])test(`older ${count}-team slots keep their schedules, standings and results through the playoffs`,()=>{
  for(const team of [0,count-2,count-1]){
    const disk=memory(),s=createSeason(team,1995,60,'pro',count)
    if(count===15)delete s.clubCount
    const saved=simulateNext(s,[0,1])
    assert.equal(saved.games.length,count===15?210:240)
    assert.equal(nextGame(saved)!.round,team===13?3:2)
    assert.equal(hubPages(saved,1),2)
    assert.equal(hubPages(saved,2),3)
    if(count===16){
      assert.equal(s.games[0].home,15)
      assert.equal(teamCourt(teams[s.games[0].home]),'school')
      assert.equal(new Set(s.games.filter(f=>f.home===team||f.away===team).map(f=>f.round)).size,30)
    }
    const first=saved.games.filter(f=>f.score)
    disk.setItem(slotKey(0),JSON.stringify({season:saved,lineup:[0,1],tactic:'balanced'}))
    const book=new SeasonBook(disk)
    assert.deepEqual(book.current,saved)
    assert.equal(standings(book.current!).length,count)
    let played=1
    while(nextGame(book.current!)){
      assert.ok(++played<=(count===15?39:41))
      book.simulate()
    }
    const final=new SeasonBook(disk).current!
    assert.deepEqual(final.games.slice(0,first.length),first)
    assert.ok(standings(final).every(t=>t.wins+t.losses===(count===15?28:30)))
    assert.ok(final.games.every(f=>f.home<count&&f.away<count))
    assert.notEqual(final.champion,undefined)
  }
})
test('Extras opens independently of the three save slots and never changes a draft',()=>{
  const disk=memory(),{v,nav}=boot(disk)
  nav('up','ok')
  assert.equal(v.layer.page,'seasonExtras')
  nav('up','right','down','left','back')
  assert.equal(v.layer.page,'seasonSlots')
  assert.equal(v.layer.row,3)
  assert.deepEqual(v.seasons.slots,[null,null,null])
  nav('down','down','ok','up','ok')
  assert.equal(v.layer.page,'seasonDraft')
  const saved=disk.getItem(slotKey(1))
  assert.ok(saved)
  nav('back','down','down','extra')
  assert.equal(v.layer.page,'seasonSlots')
  assert.equal(v.seasons.slot,1)
  nav('ok','extra','ok')
  assert.equal(v.layer.page,'seasonSlots')
  assert.equal(v.seasons.slot,1)
  assert.equal(disk.getItem(slotKey(1)),saved)
  nav('up','up','ok')
  assert.equal(v.layer.page,'seasonDraft')
})

test('Franchise Settings cancel, save and resume with independent clocks and CPU difficulty',()=>{
  const disk=memory(),{v,nav}=boot(disk)
  v.prefs.config.overtime=45
  nav('ok','up','ok')
  finishOpeningDraft(nav)
  const original=disk.getItem(slotKey(0))
  assert.equal(v.seasons.current!.overtime,45)
  nav('up','up','ok')
  assert.equal(v.layer.note,'settings')
  assert.deepEqual(v.layer.seasonSettings,{difficulty:'pro',quarter:120,overtime:45})
  nav('left','down','right','down','left','back')
  assert.equal(v.layer.page,'seasonHub')
  assert.equal(disk.getItem(slotKey(0)),original)
  nav('ok','right','down','left','down','right','down','left','ok')
  assert.equal(v.layer.page,'seasonHub')
  assert.equal(disk.getItem(slotKey(0)),original)
  v.input.device='pad'
  nav('ok','right','down','left','down','right','down','ok')
  assert.equal(v.layer.page,'seasonHub')
  const reopened=new SeasonBook(disk)
  assert.deepEqual(reopened.current,{...JSON.parse(original!).season,difficulty:'allstar',quarter:90,overtime:60})
  assert.equal(v.prefs.config.overtime,45)
  assert.equal(v.prefs.config.difficulty,'pro')
  assert.equal(v.prefs.config.quarter,120)
  assert.equal(disk.getItem(slotKey(1)),null)
})

test('Franchise Teams wraps both ways without changing tabs, the managed team or the save',()=>{
  const disk=memory(),{v,nav}=boot(disk)
  nav('ok','up','ok')
  finishOpeningDraft(nav)
  const saved=disk.getItem(slotKey(0)),team=v.seasons.current!.team
  const page=()=>[v.layer.tab,v.layer.newsPage]
  nav('left','prev')
  assert.deepEqual(page(),[5,15])
  nav('extra')
  assert.deepEqual(page(),[5,0])
  v.input.device='pad'
  nav('prev')
  assert.deepEqual(page(),[5,15])
  nav('next')
  assert.deepEqual(page(),[5,0])
  nav('extra')
  assert.deepEqual(page(),[5,1])
  nav('left')
  assert.deepEqual(page(),[4,0])
  nav('right')
  assert.deepEqual(page(),[5,0])
  assert.equal(v.seasons.current!.team,team)
  assert.equal(disk.getItem(slotKey(0)),saved)
})
test('cancel, save, resume, replace and independent local season slots',()=>{
  const disk=memory()
  const {v,nav}=boot(disk)
  nav('ok','left','down','left','down','left','down','ok')
  assert.equal(v.layer.page,'seasonDraft')
  finishOpeningDraft(nav)
  const s=v.seasons.current!
  assert.equal(teams[s.team].logo,'bobcats')
  assert.equal(nextGame(s)?.home,s.team)
  assert.equal(hubPages(s,1),2)
  assert.equal(hubPages(s,2),2)
  assert.equal(s.quarter,90)
  assert.equal(s.difficulty,'rookie')
  nav('down','ok','ok')
  assert.deepEqual(new SeasonBook(disk).current,s)
  nav('ok','right','ok')
  const played=new SeasonBook(disk).current!
  assert.equal(played.games.filter(g=>g.score).length,8)
  assert.equal(nextGame(played)?.away,s.team)
  assert.equal(teamCourt(teams[s.team]),'hills')
  assert.equal(v.layer.page,'paper')
  assert.equal(v.layer.note,'simulation')
  nav('ok')
  assert.equal(v.layer.page,'seasonHub')
  nav('back','down','ok','up','ok')
  assert.equal(v.seasons.current!.team,0)
  nav('back','up','extra','up','ok')
  assert.equal(v.layer.page,'seasonConfirm')
  nav('back','back')
  assert.deepEqual(new SeasonBook(disk).current,played)
  nav('extra','up','ok','right','ok')
  assert.equal(v.seasons.current!.team,0)
  assert.equal(v.seasons.current!.games.some(g=>g.score),false)
  assert.equal(v.seasons.slots[1]!.team,0)
  disk.setItem(slotKey(1),'{bad')
  assert.equal(new SeasonBook(disk).slots[1],null)
  assert.equal(new SeasonBook(disk).current!.team,0)
})
test('opening an away fixture keeps P1 controls and hosts on the scheduled court, then saves once at the final whistle',()=>{
  const disk=memory()
  const {app,v,nav}=boot(disk)
  const prefs=structuredClone(v.prefs)
  nav('ok','up','ok')
  finishOpeningDraft(nav)
  const s=v.seasons.current!,f=nextGame(s)!
  assert.equal(f.away,s.team)
  nav('down','down','ok','ok','down','down','ok')
  nav('up','up','up','up','ok','down','ok')
  assert.equal(v.layer.page,'lineup')
  nav('back','up','up','ok')
  assert.equal(v.layer.page,'game')
  const g=v.game,r=g.ref
  assert.equal(g.setup.humans,1)
  assert.equal(g.setup.court,teamCourt(teams[f.home]))
  assert.equal(g.setup.road,true)
  assert.equal(g.teams[0].logo,teams[f.away].logo)
  assert.deepEqual(g.setup.lineups![0],[2,1])
  assert.equal(g.tactics[0],'pressure')
  assert.equal(g.coaches[0].changed,-1)
  assert.equal(g.coaches[1].changed,0)
  assert.deepEqual(v.prefs,prefs)
  Object.assign(r,{phase:'play',clock:1,clockTick:r.tick,period:4,score:[7,4],attempt:null,shooter:null})
  app.tick()
  assert.equal(v.layer.page,'result')
  assert.equal(choices(v)[0][0],'season')
  const saved=new SeasonBook(disk).current!
  const final=saved.games[s.games.indexOf(f)]
  assert.deepEqual(final.score,[4,7])
  assert.equal(final.winner,s.team)
  nav('down','ok','back','back')
  assert.equal(v.layer.page,'paper')
  assert.equal(v.layer.note,'season')
  nav('ok')
  assert.equal(v.layer.page,'seasonHub')
  assert.deepEqual(v.seasons.current,saved)
  nav('ok','back','up','ok','down','ok')
  assert.equal(v.layer.page,'seasonHub')
  assert.deepEqual(new SeasonBook(disk).current,saved)
  nav('back','back')
  assert.equal(v.layer.page,'home')
  assert.deepEqual(v.prefs,prefs)
  assert.equal(v.seasons.active,undefined)
})
test('NDL News runs once per result and can be disabled for played and simulated games',()=>{
  const {app,v,nav}=boot()
  assert.equal(v.prefs.ndlNews,true)
  nav('ok','up','ok')
  finishOpeningDraft(nav)
  v.prefs.ndlNews=false
  nav('down','ok','right','ok')
  assert.equal(v.layer.page,'seasonHub')
  assert.ok(v.seasons.current!.games.some(g=>g.score))
  nav('up','ok')
  assert.equal(v.layer.page,'game')
  Object.assign(v.game.ref,{phase:'play',clock:1,clockTick:v.game.ref.tick,period:4,score:[4,7],attempt:null,shooter:null})
  app.tick()
  assert.equal(v.layer.page,'result')
  assert.equal(app.openPaper(),false)
  v.prefs.ndlNews=true
  assert.equal(app.openPaper(),true)
  assert.equal(v.layer.page,'paper')
  nav('back')
  assert.equal(v.layer.page,'result')
  assert.equal(app.openPaper(),false)
  nav('ok')
  assert.equal(v.layer.page,'seasonHub')
})
test('a corrected ruling replaces the same fixture and a resumed game removes the premature result',()=>{
  const disk=memory(),book=new SeasonBook(disk),prefs=defaults()
  const s=createSeason(1,12,30,'pro')
  book.start(s)
  book.prepare(prefs)
  assert.equal(book.setup().road,false)
  book.record([1,2],1)
  book.record([3,2],0)
  const record=standings(new SeasonBook(disk).current!).find(r=>r.team===1)!
  assert.deepEqual([record.wins,record.losses,record.pf,record.pa],[1,0,3,2])
  book.record([1,2],null)
  assert.deepEqual(new SeasonBook(disk).current,s)
})

test('the season slot remembers a confirmed Ben replacement separately from quick play',()=>{
  for(const team of [0,5]){
    const disk=memory(),{v,nav}=boot(disk)
    v.prefs.benny=true
    const season=createSeason(team,25,60,'pro')
    v.seasons.start(season)
    nav('ok','down','down','ok')
    assert.equal(v.layer.page,'lineup')
    nav('down','ok','down','ok')
    assert.equal(v.layer.page,'benWarning')
    nav('right','ok','back')
    assert.equal(v.seasons.active,undefined)
    assert.deepEqual(v.prefs.lineups[0][team],[0,1])
    assert.equal(v.prefs.benBench[0][team],undefined)
    const sim=new SeasonBook(disk)
    sim.simulate(true)
    assert.deepEqual(sim.current,simulateNext(season,[0,2],true,true))
    v.seasons=new SeasonBook(disk)
    nav('up','up','ok')
    assert.equal(v.layer.page,'game')
    const g=v.game
    assert.deepEqual(g.setup.lineups![0],[0,2])
    assert.equal(g.setup.benBenchSlot,1)
    assert.equal(g.players[g.ref.config.ben!].active,false)
    assert.equal(g.ref.holder,1)
  }
})
test('blocked browser storage keeps a playable season for this session',()=>{
  const book=new SeasonBook({getItem:()=>{throw Error()},setItem:()=>{throw Error()}})
  assert.equal(book.saved,false)
  book.start(createSeason(0,1,15,'pro'))
  book.simulate()
  assert.equal(book.saved,false)
  assert.ok(book.current!.games.some(g=>g.score))
})
test('simulations use the selected starters without changing other clubs’ results',()=>{
  let changed=false
  for(let seed=0;seed<12;seed++){
    const s=createSeason(0,seed,120,'pro'),index=s.games.indexOf(nextGame(s)!)
    const a=simulateNext(s,[0,1]).games,b=simulateNext(s,[2,3]).games
    if(a[index].score!.join()!==b[index].score!.join())changed=true
    assert.deepEqual(a.filter((_,i)=>i!==index),b.filter((_,i)=>i!==index))
  }
  assert.equal(changed,true)
})
