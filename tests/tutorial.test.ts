import assert from 'node:assert/strict'
import {test} from 'node:test'
import {teams} from '../src/fixture.ts'
import {defaultSetup} from '../src/game/flow.ts'
import {bios} from '../src/game/roster.ts'
import {stepGame} from '../src/game/step.ts'
import {neutral} from '../src/shared.ts'
import {course,ready,Tutorial,type Guidance} from '../src/practice/tutorial.ts'
import {createSimpleLesson,demoInput,inspectSimpleLesson,simpleLessons} from '../src/practice/simple.ts'

test('The whole course can be previewed on a loop without earning credit',()=>{
  const tutorial=new Tutorial()
  assert.equal(new Set(course).size,simpleLessons.length)
  let now=0
  for(const [row,index] of course.entries()){
    const demo=tutorial.preview(row,now)
    assert.equal(demo.game.practice,index)
    const first=demo.game
    for(let i=0;i<165 && demo.result.result==='playing';i++)tutorial.preview(row,now+=100)
    assert.equal(demo.result.result,'success',simpleLessons[index].kind)
    for(let i=0;i<15;i++)tutorial.preview(row,now+=100)
    assert.notEqual(first,demo.game)
    assert.equal(demo.game.tick,demo.game.start)
    assert.equal(tutorial.completed.size,0)
  }
})

test('Progress resumes at the first gap and ignores unknown or duplicated lessons',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else Reflect.deleteProperty(globalThis,'localStorage')
  })
  let saved='{"completed":["move","move","unknown","pass"]}'
  const storage={getItem:()=>saved,setItem:(_:string,v:string)=>{saved=v}}
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  const tutorial=new Tutorial()
  assert.equal(tutorial.completed.size,2)
  assert.equal(tutorial.resumeRow,1)
  tutorial.mark(course[1])
  tutorial.toggle()
  assert.equal(new Tutorial().resumeRow,3)
  assert.equal(new Tutorial().assist,false)
  saved='malformed'
  assert.equal(new Tutorial().resumeRow,0)
  Object.defineProperty(globalThis,'localStorage',{get(){throw Error('unavailable')}})
  const privateSession=new Tutorial()
  privateSession.mark(course[0])
  assert.equal(privateSession.resumeRow,1)
})

test('Timing help waits for the right action, then only the held shot button keeps green paused',()=>{
  const g=createSimpleLesson(3),state:Guidance={waiting:true}
  assert.ok(!ready(g,state,{...neutral(),pass:true},true,50))
  assert.ok(state.waiting && state.correctionUntil!>50)
  const hold={...neutral(),mod:true}
  for(let i=0;i<150 && ready(g,state,hold,true,50+i);i++)stepGame(g,[hold,neutral()])
  assert.ok(!state.waiting && state.green)
  assert.equal(state.correctionUntil,undefined)
  assert.ok(!ready(g,state,hold,true,5000))
  assert.ok(ready(g,state,hold,false,5000))
  assert.ok(ready(g,state,neutral(),true,5000))
})

test('The first rightward bounce reaches the ring with every regular starter',()=>{
  for(const [home,team] of teams.entries()){
    const count=bios(team).length
    for(let i=0;i<count;i++){
      const g=createSimpleLesson(course[0],{...defaultSetup,home,away:(home+1)%teams.length,lineups:[[i,(i+1)%count],[0,1]]})
      for(let t=0;t<120;t++){
        stepGame(g,[demoInput(g),neutral()])
        if(g.players[0].grounded && g.players[0].launchTick>g.start)break
      }
      assert.equal(inspectSimpleLesson(g).result,'success',g.players[0].name)
    }
  }
})
