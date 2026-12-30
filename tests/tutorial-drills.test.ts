import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultSetup } from '../src/game/flow.ts'
import { meterSample } from '../src/game/meter.ts'
import { distance, type Game } from '../src/game/model.ts'
import { timedRelease } from '../src/game/shooting.ts'
import { stepGame } from '../src/game/step.ts'
import { HZ } from '../src/preset.ts'
import { neutral, type Input } from '../src/shared.ts'
import {
  comboStage, createSimpleLesson, demoInput, inspectSimpleLesson,
  movementRadius, movementTarget, simpleLessons,
} from '../src/practice/simple.ts'

const step=(g:Game,input:Partial<Input>)=>stepGame(g,[{...neutral(),...input},neutral()])

test('Every preview completes its own drill using ordinary controls',()=>{
  assert.equal(simpleLessons.length,14)
  for(const [index,{kind}] of simpleLessons.entries()){
    const g=createSimpleLesson(index,{...defaultSetup,seed:1995})
    for(let i=0;i<HZ*10 && inspectSimpleLesson(g).result==='playing';i++)step(g,demoInput(g))
    const result=inspectSimpleLesson(g)
    assert.equal(result.result,'success',kind+' '+result.message)
  }
})

test('The movement target takes a real landing, even after a delayed start',()=>{
  for(const delay of [0,27,HZ*4]){
    const g=createSimpleLesson(12),target=movementTarget(g),p=g.players[0]
    let crossed=false
    for(let t=0;t<delay+2*HZ && inspectSimpleLesson(g).result==='playing';t++){
      if(!p.grounded && distance(p.p,target)<=movementRadius)crossed=true
      step(g,{x:t>=delay && !crossed?1:0})
    }
    assert.ok(crossed)
    assert.ok(p.grounded && p.launchTick>g.start && distance(p.p,target)<=movementRadius)
    assert.equal(inspectSimpleLesson(g).result,'success')
    assert.equal(g.ball.holder,1)
    assert.equal(g.controlled[0],0)
  }
})

test('Bouncing in place never completes the movement lesson or incurs a handling penalty',()=>{
  const g=createSimpleLesson(12)
  for(let t=0;t<HZ*8 && inspectSimpleLesson(g).result==='playing';t++)step(g,{})
  assert.equal(inspectSimpleLesson(g).result,'miss')
  assert.ok(!g.ref.penalty)
})

test('A pass on the first rise can be finished after an automatic bobble',()=>{
  const g=createSimpleLesson(13),stages=new Set<string>()
  let bobble=false
  for(let t=0;t<600 && inspectSimpleLesson(g).result==='playing';t++){
    const stage=comboStage(g)
    stages.add(stage)
    const sample=meterSample(g,g.players[1])
    if(stage==='shoot'){
      assert.equal(g.controlled[0],1)
      if(g.ball.holder==null)bobble=true
    }
    step(g,{
      redirect:t===0,
      pass:stage==='pass' && !g.players[0].grounded,
      shoot:stage==='shoot' && !(sample && timedRelease(sample.vz,sample.window).green),
    })
  }
  assert.deepEqual([...stages],['pop','pass','catch','shoot','finish'])
  assert.ok(bobble && g.agents[0].popAt>g.start)
  assert.equal(inspectSimpleLesson(g).result,'success')
  assert.equal(g.ref.review?.shot?.player,1)
  assert.equal(g.ref.review?.shot?.assist,0)
  assert.deepEqual(g.ref.score,[1,0])
})

test('The last drill requires a pop before the pass and a green release to finish',()=>{
  const skipped=createSimpleLesson(13)
  step(skipped,{pass:true})
  assert.equal(inspectSimpleLesson(skipped).result,'miss')
  assert.match(inspectSimpleLesson(skipped).message,/POP UP/)

  const early=createSimpleLesson(13)
  for(let t=0;t<600 && inspectSimpleLesson(early).result==='playing';t++){
    const input=demoInput(early),sample=meterSample(early,early.players[1])
    if(sample && sample.vz<sample.window+.5)input.shoot=false
    step(early,input)
  }
  assert.deepEqual(early.ref.score,[1,0])
  assert.equal(inspectSimpleLesson(early).result,'miss')
  assert.match(inspectSimpleLesson(early).message,/EARLY/)
})
