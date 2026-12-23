import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { App } from '../src/app.ts'
import { teamCourt } from '../src/courts.ts'
import { teams } from '../src/fixture.ts'
import { createSeason, nextGame, simulateNext, standings } from '../src/season.ts'
import { SeasonBook, slotKey } from '../src/seasonSaves.ts'
import { homes } from '../src/ui/brand.ts'
import { choices } from '../src/ui/overlay.ts'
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
function boot(disk=memory()){
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement)
  const v=app.v
  v.seasons=new SeasonBook(disk)
  Object.assign(v.prefs,{broadcast:false,highlights:false})
  const nav=(...keys:Nav[])=>{for(const key of keys)app.nav(key)}
  v.layer.row=homes.indexOf('SEASON MODE')
  nav('ok')
  return {v,app,nav}
}
test('cancel, save, resume, replace and independent local season slots',()=>{
  const disk=memory()
  const {v,nav}=boot(disk)
  nav('ok','left','down','left','down','left','down','ok')
  const s=v.seasons.current!
  assert.equal(s.team,14)
  assert.equal(s.quarter,90)
  assert.equal(s.difficulty,'rookie')
  nav('down','ok','ok')
  assert.deepEqual(new SeasonBook(disk).current,s)
  nav('ok','right','ok')
  const played=new SeasonBook(disk).current!
  assert.equal(played.games.filter(g=>g.score).length,7)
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
    assert.deepEqual(sim.current,simulateNext(season,[0,2]))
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
