import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { App } from '../src/app.ts'
import { availablePlayers } from '../src/franchise.ts'
import { GamePlayback, GameRecorder, restoreRecordedNames } from '../src/game/archive.ts'
import { personality } from '../src/art/personality.ts'
import { specialty } from '../src/game/specialties.ts'
import { LEGACY_GOLD, ROSTER } from '../src/preset.ts'
import { createGame } from '../src/game/flow.ts'
import { setSeatConnected, snapshot } from '../src/game/model.ts'
import { Replay } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { injuryForfeit } from '../src/rules/book.ts'
import { createFranchise } from '../src/season.ts'
import { SeasonBook } from '../src/seasonSaves.ts'
import { neutral, type MatchInputs, type Pair, type Input, type Snapshot } from '../src/shared.ts'
import { defaults } from '../src/ui/settings.ts'

Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:()=>({})}})
after(()=>{Reflect.deleteProperty(globalThis,'document')})

function boot(){
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement)
  Object.assign(app.v.prefs,{broadcast:false,highlights:false})
  return app
}

test('Franchise playback recreates ball, players, motion and calls after seeking in either direction',()=>{
  const book=new SeasonBook()
  book.start(createFranchise(13,108,15,'pro'))
  for(let i=0;i<3;i++)book.pick(availablePlayers(book.current!.franchise!)[0][0])
  book.prepare(defaults())
  const g=createGame(book.setup()),tape=new Replay(),recorder=new GameRecorder()
  tape.record(g)
  const expected:Snapshot[]=[]
  for(let t=0;t<2850;t++){
    if(t===435){
      g.ref.config.assisted=false
      recorder.changed=true
    }
    const inputs:Pair<Input>=[
      {...neutral(),x:t%7===0?-.3855:0,y:t%30<12?.5625:0,pump:t%99<10,toss:t%129<38,
        pass:t%66<8,shoot:t%175<52,redirect:t%101<15,mod:t%220<26,switch:t%190===0},
      {...neutral(),x:t%150<22?1:0,pass:t%11===0},
    ]
    recorder.before(g,inputs,tape)
    stepGame(g,inputs)
    tape.record(g)
    if(t%159===0)expected.push(tape.present(snapshot(g)))
  }
  assert.equal(recorder.finish(g,tape),undefined)
  injuryForfeit(g.ref,0)
  const recording=structuredClone(recorder.finish(g,tape,1)!)
  assert.equal(recording.year,1)
  assert.ok(recording.segments.length>=3)
  const player=new GamePlayback(recording)
  for(const s of [...expected,...expected.slice().reverse()]){
    assert.deepEqual(player.at(s.tick),s,'seek to tick '+s.tick)
  }
  assert.deepEqual(player.at(1e8),recording.final)
  assert.equal(player.at(0).players[0].name,g.players[0].name)
  assert.equal(recording.segments[0].game.tick,0)
})

test('legacy recordings show Bret Gold in thumbnails, every segment and the final box score',()=>{
  const gold=structuredClone(ROSTER.scooters[5])
  gold[0]=LEGACY_GOLD
  const g=createGame({rosters:[[gold,ROSTER.scooters[1]],ROSTER.mice],limited:[[LEGACY_GOLD],[]],
    captains:[LEGACY_GOLD,ROSTER.mice[0][0]]})
  const tape=new Replay(),recorder=new GameRecorder()
  tape.record(g)
  for(let t=0;t<2;t++){
    const inputs:Pair<Input>=[neutral(),neutral()]
    recorder.changed=true
    recorder.before(g,inputs,tape)
    stepGame(g,inputs)
    tape.record(g)
  }
  injuryForfeit(g.ref,0)
  const recording=restoreRecordedNames(recorder.finish(g,tape,1)!),playback=new GamePlayback(recording)
  for(const {game} of recording.segments){
    assert.equal(game.players[0].name,'Bret Gold')
    assert.equal(game.setup.rosters![0][0][0],'Bret Gold')
    assert.equal(game.setup.captains![0],'Bret Gold')
    assert.deepEqual(game.setup.limited![0],['Bret Gold'])
  }
  for(const t of [0,1,2]){
    const s=playback.at(t),p=s.players[0]
    assert.equal(s.teams[0].draftedNames![0],'Bret Gold')
    assert.equal(p.name,'Bret Gold')
    assert.equal(specialty(p),'anchor')
    assert.equal(personality(p),'competitor')
  }
})

test('an archived manual command only changes players in old replay segments',()=>{
  const g=createGame({simpleControls:true,benny:true}),tape=new Replay(),recorder=new GameRecorder()
  tape.record(g)
  assert.equal(g.ball.holder,1)
  for(let t=0;t<3;t++){
    const inputs:Pair<Input>=[{...neutral(),switch:t===0},neutral()]
    recorder.before(g,inputs,tape)
    stepGame(g,inputs)
    tape.record(g)
  }
  injuryForfeit(g.ref,0)
  const recording=recorder.finish(g,tape)!
  assert.equal(new GamePlayback(recording).at(1).controlled[0],1)
  Object.assign(recording.segments[0].game.setup,{manualSwitch:true})
  assert.equal(new GamePlayback(recording).at(1).controlled[0],0)
  assert.equal(g.controlled[0],1)
})

test('four-player replays restore late inputs and both sides of CPU handoffs, including reverse seeks',()=>{
  const g=createGame({multiplayer:'duos'}),tape=new Replay(),recorder=new GameRecorder()
  const expected:Snapshot[]=[]
  tape.record(g)
  for(let t=0;t<1540;t++){
    if(t===203||t===512)setSeatConnected(g,3,t===512)
    if(t===700||t===910)setSeatConnected(g,0,t===910)
    // Like a substitution, a handoff applies at the current tick, before the next step.
    if(t%113===0||[202,203,204,511,512,513,700,910].includes(t))expected.push(tape.present(snapshot(g)))
    const inputs:MatchInputs=[
      {...neutral(),shoot:t<66,pass:t===190},
      {...neutral(),x:t%50<25?1:-.4,pump:t%70<32},
      {...neutral(),y:t%60<16?.6:-.2,toss:t%35<17},
      {...neutral(),x:t%47<17?-.4:.7,redirect:t%30===5,pass:t%97===0},
    ]
    recorder.before(g,inputs,tape)
    stepGame(g,inputs)
    tape.record(g)
  }
  injuryForfeit(g.ref,0)
  const recording=structuredClone(recorder.finish(g,tape)!)
  assert.deepEqual(recording.segments.map(s=>s.game.tick),[0,203,512,700,910])
  assert.ok(recording.segments.every(s=>s.changes.some(c=>c.length===13)))
  const playback=new GamePlayback(recording)
  for(const frame of [...expected,...expected.slice().reverse()])assert.deepEqual(playback.at(frame.tick),frame,'tick '+frame.tick)
})

test('Quick Game has exactly two mutually exclusive modes and defaults to Solo',()=>{
  const app=boot(),v=app.v
  app.nav('ok')
  assert.equal(v.layer.page,'matchup')
  assert.equal(v.humans,1)
  app.nav('up')
  assert.equal(v.layer.row,4)
  for(const [button,expected] of [['right',0],['right',0],['left',1],['left',1],['ok',0],['ok',1],['ok',0]] as const){
    app.nav(button)
    assert.equal(v.humans,expected)
    assert.equal(v.layer.page,'matchup')
  }
  app.nav('down');app.nav('ok')
  assert.equal(v.game.setup.humans,0)
  assert.deepEqual(v.game.controlled,[null,null])
  assert.equal(v.game.seats,undefined)
  app.newGame(v.game.setup.court)
  assert.equal(v.game.setup.humans,0)
  app.root('home');app.nav('ok');app.nav('ok')
  assert.equal(v.game.seats,undefined)
  assert.equal(v.game.setup.humans,1)
})

test('CPU replacements finish every online format without a human coach',()=>{
  for(const mode of ['versus','coop','duos'] as const){
    const g=createGame({multiplayer:mode,simpleControls:true,config:{...defaults().config,quarter:15}})
    const tape=new Replay(),recording=new GameRecorder()
    g.seats!.forEach((_,i)=>setSeatConnected(g,i,false))
    assert.ok(g.seats!.every(s=>!s.connected))
    tape.record(g)
    const inputs:MatchInputs=[neutral(),neutral(),neutral(),neutral()]
    while(g.ref.phase!=='final' && g.tick<80000){
      recording.before(g,inputs,tape)
      stepGame(g,inputs)
      tape.record(g)
    }
    assert.equal(g.ref.phase,'final',mode)
    assert.equal(recording.finish(g,tape)?.final.seats?.length,mode==='duos'?4:2)
  }
})

test('a full game replays through period skips, live CPU substitutions and the final whistle',t=>{
  // Keep this replay fixture within its tick budget even when other
  // exhibitions get different inbound routes or multiple overtimes.
  t.mock.method(Math,'random',()=>1995/0x100000000)
  const app=boot(),v=app.v
  v.humans=0;v.prefs.config.quarter=15
  app.newGame()
  const g=v.game,expected:Snapshot[]=[]
  while(g.ref.phase!=='final' && g.tick<40000){
    if(g.ref.phase==='period')app.key('Enter','ok','Enter')
    app.tick()
    if(g.tick%411===0)expected.push(v.tape.present(snapshot(g)))
  }
  assert.equal(v.layer.page,'result')
  assert.ok(g.ref.events.some(e=>e.kind==='sub'))
  assert.equal(v.archive.games.length,1)
  const before=structuredClone(g)
  app.root('home')
  app.go('chooser')
  app.nav('ok')
  const clip=v.clip!
  assert.equal(v.layer.page,'replay')
  assert.equal(clip.speed,1)
  assert.equal(clip.tick,0)
  assert.ok(clip.full)
  for(const s of expected)assert.deepEqual(clip.full.at(s.tick),s,'seek to tick '+s.tick)
  assert.deepEqual(clip.full.at(g.tick),v.tape.present(snapshot(g)))
  app.nav('ok')
  app.key('KeyE','extra','e')
  assert.equal(clip.tick,1200)
  app.nav('left')
  assert.equal(clip.tick,1198)
  app.nav('prev')
  assert.equal(clip.tick,0)
  app.nav('back')
  assert.equal(v.layer.page,'chooser')
  assert.deepEqual(g,before)
  assert.equal(v.archive.games.length,1)
})

test('newest three finished games survive blocked storage, quits and practice without duplicate slots',async()=>{
  const app=boot(),v=app.v
  for(let i=0;i<5;i++){
    v.prefs.labels[v.prefs.home]='Club '+i
    app.newGame()
    app.tick()
    injuryForfeit(v.game.ref,0)
    app.tick()
    assert.equal(v.layer.page,'result')
    app.root('home')
  }
  app.newGame()
  app.tick()
  app.root('home')
  app.practice(0)
  app.tick()
  await Promise.resolve()
  assert.equal(v.archive.saved,false)
  assert.deepEqual(v.archive.games.map(m=>m.final.teams[0].name),['Club 4','Club 3','Club 2'])
})
