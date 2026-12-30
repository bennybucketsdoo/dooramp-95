import assert from 'node:assert/strict'
import {test} from 'node:test'
import {simpleLessons,createSimpleLesson,inspectSimpleLesson,practiceText,demoInput} from '../src/practice/simple.ts'
import {stepGame} from '../src/game/step.ts'
import {neutral} from '../src/shared.ts'
import {reconcile} from '../src/rules/index.ts'
import {Controls,defaultKeys} from '../src/ui/input.ts'

for(const [i,drill] of simpleLessons.entries())test('simple practice • '+drill.name,()=>{
  const g=createSimpleLesson(i)
  assert.equal(g.practice,i)
  assert.equal(g.setup.simpleControls,true)
  assert.ok(!('manualSwitch' in g.setup))
  assert.equal(g.setup.humans,1)
  assert.equal(g.controlled[0],0)
  assert.equal(g.ref.phase==='play'||g.ref.phase==='freeThrow'||g.ref.phase==='inbound',true)
  let result=inspectSimpleLesson(g)
  assert.equal(result.result,'playing')
  const seen=new Set<string>()
  const {kind}=drill
  if(kind==='kick')assert.equal(g.ball.holder,null)
  let released=false
  for(let n=0;n<620 && result.result==='playing';n++){
    const input=neutral()
    switch(kind){
      case 'move':case 'combo':Object.assign(input,demoInput(g));break
      case 'pop':input.redirect=!n;break
      case 'pass':case 'steal':case 'block':input.pass=!n;break
      case 'defense':input.x=n===0?1:0;break
      default:
        if(/^RELEASE (Q|L) NOW\.$/.test(result.hint))released=true
        if(kind==='header'||kind==='spens')input.mod=!released
        else input.shoot=!released
    }
    stepGame(g,[input,neutral()])
    for(const c of g.contacts)if(c.action){
      seen.add(c.action)
      if(kind==='pop' && c.action==='pop'){
        assert.equal(c.part,'knee')
        assert.equal(g.players[0].grounded,true)
      }
    }
    result=inspectSimpleLesson(g)
  }
  assert.equal(result.result,'success',result.message+' / '+result.hint+' / '+[...seen])
  assert.deepEqual(g.ref.score,[drill.points??0,0])
  assert.deepEqual(reconcile(g.ref.events),{score:g.ref.score,stats:g.ref.stats})
  if(kind==='alley'||kind==='solo')assert.equal(g.ref.review?.shot?.rack,kind)
  if(kind==='pass')assert.ok(seen.has('pass')&&seen.has('catch'))
  if(kind==='pop'){
    assert.ok(seen.has('pop')&&seen.has('catch'))
    assert.equal(g.ref.status,'live')
    assert.equal(g.ball.holder,0)
    assert.equal(g.players[0].grounded,false)
    assert.ok(g.players[0].v.z>0,'normal bounce should resume before the drill ends')
  }
  if(kind==='block'||kind==='steal')assert.ok(seen.has(kind))
  if(kind==='defense'){
    assert.ok(seen.has('catch'))
    assert.equal(g.ball.holder,3)
    assert.equal(g.controlled[0],1)
  }
  for(const action of ['rear','tip','explosion'])assert.ok(!seen.has(action))
})

test('Practice prompts follow actual bindings and never expose obsolete inputs',()=>{
  const controls=new Controls(structuredClone(defaultKeys))
  assert.equal(practiceText('K, E, L, Q',k=>controls.label(k)),'RMB, E, LMB, Q')
  for(const drill of simpleLessons)assert.doesNotMatch(drill.keys,/\b(U|SHIFT|J|I|PUMP|JUMP)\b/)
})

test('One tap in midair waits for landing, then pops the mat rebound with a knee',()=>{
  const g=createSimpleLesson(simpleLessons.findIndex(d=>d.kind==='pop'))
  const p=g.players[0],events:string[]=[]
  let tapped=false
  for(let n=0;n<620 && inspectSimpleLesson(g).result==='playing';n++){
    const input=neutral()
    if(n===0)input.y=1
    if(!tapped && !p.grounded && p.p.z>.4 && g.ball.holder===0){
      input.redirect=true
      tapped=true
    }
    stepGame(g,[input,neutral()])
    if(!tapped)continue
    for(const c of g.contacts){
      if(c.action==='mat'){
        assert.ok(p.grounded,'the ball carrier must plant first')
        events.push('drop')
      }
      if(c.kind==='bounce' && (c.surface==='mat' || c.surface==='springs'))events.push('bounce')
      if(c.action==='pop')events.push(c.part!)
      if(c.action==='catch')events.push('catch')
    }
  }
  assert.ok(tapped)
  assert.deepEqual(events.slice(0,4),['drop','bounce','knee','catch'])
  assert.equal(inspectSimpleLesson(g).result,'success')
})

test('A made one-pointer does not complete the self header drill',()=>{
  const g=createSimpleLesson(simpleLessons.findIndex(d=>d.kind==='header'))
  let result=inspectSimpleLesson(g)
  for(let n=0;n<620 && result.result==='playing';n++){
    stepGame(g,[{...neutral(),shoot:n<41},neutral()])
    result=inspectSimpleLesson(g)
  }
  assert.deepEqual(g.ref.score,[1,0])
  assert.equal(result.result,'miss')
  assert.equal(result.message,'DIFFERENT FINISH.')
})
