import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { App } from '../src/app.ts'
import { availablePlayers } from '../src/franchise.ts'
import { GamePlayback, GameRecorder } from '../src/game/archive.ts'
import { createGame } from '../src/game/flow.ts'
import { snapshot } from '../src/game/model.ts'
import { Replay } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { injuryForfeit } from '../src/rules/book.ts'
import { createFranchise } from '../src/season.ts'
import { SeasonBook } from '../src/seasonSaves.ts'
import { neutral, type Pair, type Input, type Snapshot } from '../src/shared.ts'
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
      g.setup.manualSwitch=true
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

test('a full game replays through period skips, live CPU substitutions and the final whistle',()=>{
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
