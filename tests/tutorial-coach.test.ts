import assert from 'node:assert/strict'
import {test} from 'node:test'
import {meterSample} from '../src/game/meter.ts'
import {timedRelease} from '../src/game/shooting.ts'
import {stepGame} from '../src/game/step.ts'
import {coach,feedback} from '../src/practice/coach.ts'
import {createSimpleLesson,inspectSimpleLesson,practiceText,simpleLessons} from '../src/practice/simple.ts'
import {neutral} from '../src/shared.ts'

const lesson=(kind:typeof simpleLessons[number]['kind'])=>
  createSimpleLesson(simpleLessons.findIndex(d=>d.kind===kind))

// Follow only the live coaching prompts, without a script or tick targets.
// A bad cue for a catch, a bobble or an opponent's shot breaks the drill.
for(const drill of simpleLessons)test('The coach teaches '+drill.name,()=>{
  const g=lesson(drill.kind),first=coach(g)
  const steps=new Set<number>()
  let result=inspectSimpleLesson(g),releases=0
  for(let tick=0;tick<650 && result.result==='playing';tick++){
    const {step,total,instruction,detail,action}=coach(g)
    assert.equal(total,first.total)
    assert.ok(step>=1 && step<=total)
    steps.add(step)
    assert.ok(instruction.length<=31,instruction)
    assert.ok(detail.length<=54,detail)
    assert.doesNotMatch(instruction+detail,/[a-z:]/)
    const input=neutral()
    switch(action){
      case 'move':input.x=1;break
      case 'redirect':input.redirect=true;break
      case 'pass':input.pass=true;break
      case 'shoot':input.shoot=true;break
      case 'two':input.mod=true;break
      case 'watch':break
      case 'release':{
        const sample=meterSample(g,g.players[g.controlled[0]!])
        assert.ok(sample && timedRelease(sample.vz,sample.window).green)
        releases++
      }
    }
    stepGame(g,[input,neutral()])
    result=inspectSimpleLesson(g)
  }
  assert.equal(result.result,'success',result.message+' '+result.hint)
  assert.equal(releases,drill.points?1:0)
  assert.equal(steps.size,first.total)
  const {title,detail}=feedback(g,result)
  assert.ok(title && detail.length<=54,detail)
  assert.doesNotMatch(title+detail,/[a-z:]|TRY AGAIN/)
})

test('The coach teaches the active binding and relates the shot to ball status',()=>{
  const show=(kind:'header'|'spens')=>practiceText(coach(lesson(kind)).instruction,k=>k==='Q'?'TWO':k)
  assert.match(show('header'),/HOLD TWO TO HEAD/)
  assert.match(show('spens'),/HOLD TWO BEFORE THE POP/)
  const g=lesson('spens')
  stepGame(g,[{...neutral(),mod:true},neutral()])
  assert.match(coach(g).detail,/LEGS/)
})

test('The movement cue follows the target when the learner overshoots',()=>{
  const g=lesson('move')
  assert.match(coach(g).instruction,/RIGHT/)
  const directions=new Set<string>()
  for(let n=0;n<200;n++){
    stepGame(g,[{...neutral(),x:1},neutral()])
    directions.add(coach(g).instruction)
  }
  assert.ok([...directions].some(text=>text.includes('STOP')))
  assert.ok([...directions].some(text=>text.includes('LEFT')))
})

for(const early of [true,false])test('Shot feedback corrects an '+(early?'early':'overdue')+' release',()=>{
  const g=lesson('one')
  let result=inspectSimpleLesson(g)
  for(let n=0;n<650 && result.result==='playing';n++){
    stepGame(g,[{...neutral(),shoot:n<(early?5:60)},neutral()])
    result=inspectSimpleLesson(g)
  }
  assert.equal(result.result,'miss')
  const {title,detail}=feedback(g,result)
  assert.match(title,early?/EARLY/:/LATE/)
  assert.match(detail,early?/LONGER/:/SOONER/)
})

test('A made one in the header drill teaches the correct shot instead of repeating timing advice',()=>{
  const g=lesson('header')
  let result=inspectSimpleLesson(g)
  for(let tick=0;tick<650 && result.result==='playing';tick++){
    stepGame(g,[{...neutral(),shoot:tick<41},neutral()])
    result=inspectSimpleLesson(g)
  }
  assert.equal(result.result,'miss')
  assert.match(feedback(g,result).detail,/HOLD Q TO HEAD/)
})
