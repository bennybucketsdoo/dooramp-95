import assert from 'node:assert/strict'
import {test} from 'node:test'
import { createGame, lineUp } from '../src/game/flow.ts'
import type { Game } from '../src/game/model.ts'
import { stepGame } from '../src/game/step.ts'
import { createLesson, lessons } from '../src/practice/index.ts'
import { beginInbound, callPenalty } from '../src/rules/index.ts'
import type { Input } from '../src/shared.ts'
import { touchActions, touchHint, touchLessonKeys } from '../src/ui/touchActions.ts'
import { Controls, defaultKeys } from '../src/ui/input.ts'
import { touchSizes } from '../src/ui/settings.ts'
import { TouchHolds, directions, touchSize } from '../src/ui/touch.ts'

// Compare to an idle device sample, including the inverted Y stick.
const neutral=()=>new Controls(defaultKeys).sample(1)[0]

test('the touch rails fit beside a landscape court or below a portrait court',()=>{
  for(const size of touchSizes)for(const [w,h] of [[320,490],[375,583],[390,844],[768,1024],[568,300],[667,375],[844,390],[1024,768],[1366,1024]]){
    const {stacked,width,height,rail,depth,gap,pad,bar,key}=touchSize(w,h,size)
    assert.equal(stacked,h>=w)
    assert.ok(Math.abs(width*.75-height)<=.5)
    assert.ok(width+(stacked?0:2*(rail+2*gap))<=w)
    assert.ok(stacked?height+depth+2*gap<=h && rail*2<=w:depth<=h && height<=h)
    assert.ok(pad<=rail && pad+bar+key+gap*2<=depth)
    assert.ok((rail-gap)/2>=44 && (depth-bar-key-gap*3)/2>=44)
  }
  assert.equal(touchSize(844,390).width,520,'the rails use the unused margins')
})

test('larger touch sizes give more room to the directional pad and action buttons',()=>{
  for(const [w,h] of [[320,490],[390,844],[568,300],[844,390],[1024,768]]){
    const [small,medium,large]=touchSizes.map(size=>touchSize(w,h,size))
    assert.ok(small.rail<medium.rail && medium.rail<large.rail)
    assert.ok(small.pad<medium.pad && medium.pad<large.pad)
    assert.deepEqual(medium,touchSize(w,h))
  }
})

test('the direction pad has a neutral center, diagonal movement and one menu choice per press',()=>{
  assert.deepEqual(directions(.05,.03,false),[])
  assert.deepEqual(directions(-.7,-.13,false),['left'])
  assert.deepEqual(directions(.8,-.7,false),['right','up'])
  assert.deepEqual(directions(-.5,.6,false),['left','down'])
  assert.deepEqual(directions(-.5,.6,true),['down'])
  assert.deepEqual(directions(.8,-.7,true),['right'])
})

test('finger ownership permits movement, charged shots and quick taps independently of both remapped seats',()=>{
  const bindings=structuredClone(defaultKeys)
  bindings.keys.reverse()
  const input=new Controls(bindings),touch=new TouchHolds(input)
  touch.set(1,['up','right'])
  touch.set(2,['shoot'])
  touch.set(3,['shoot'])
  assert.deepEqual(input.sample(2),[{...neutral(),x:1,y:1,shoot:true},neutral()])
  assert.equal(input.device,'touch')
  assert.equal(input.label('L'),'SHOOT')
  assert.equal(input.label('L',1),'L')
  touch.set(2,[])
  touch.set(1,['left'])
  assert.deepEqual(input.sample(2)[0],{...neutral(),x:-1,shoot:true})
  touch.set(3,[])
  touch.set(1,[])
  touch.set(4,['mod']);touch.set(5,['pass'])
  touch.set(4,[]);touch.set(5,[])
  assert.deepEqual(input.sample(2),[{...neutral(),mod:true,pass:true},neutral()])
  assert.deepEqual(input.sample(2),[neutral(),neutral()])
})

test('page changes clear touch holds without cancelling a physical keyboard or reusing a held touch',()=>{
  const input=new Controls(defaultKeys),touch=new TouchHolds(input)
  input.press('KeyA')
  touch.set(1,['redirect']);touch.set(2,['toss'])
  assert.deepEqual(input.sample(1)[0],{...neutral(),x:-1,redirect:true,toss:true})
  touch.clear()
  assert.deepEqual(input.sample(1)[0],{...neutral(),x:-1})
  input.release('KeyA')
  touch.set(3,['pump'])
  input.clear()
  touch.clear()
  assert.deepEqual(input.sample(1)[0],neutral())
  touch.set(4,['pump'])
  assert.deepEqual(input.sample(1)[0],{...neutral(),pump:true})
})

const step=(g:Game,keys:Partial<Input>)=>stepGame(g,[{...neutral(),...keys},neutral()])

test('the same hold sends the ball to the mat, pops it and leaves Catch ready',()=>{
  const g=createLesson(0)
  assert.equal(touchActions(g).redirect,'DROP')
  step(g,{redirect:true})
  assert.equal(touchActions(g).redirect,'POP UP')
  for(let i=0;i<150 && g.ref.status!=='live';i++)step(g,{redirect:true})
  assert.equal(g.ref.status,'live')
  assert.equal(touchActions(g).toss,'CATCH')
  assert.equal(touchActions(g).redirect,'-')
  step(g,{toss:true})
  for(let i=0;i<40 && g.ball.holder==null;i++)step(g,{toss:true})
  assert.equal(touchActions(g).toss,'BOBBLE')
  assert.equal(touchActions(g).redirect,'HEADER')
})

test('a live ball and a free throw each offer a one-tap self header',()=>{
  for(const i of [6,9]){
    const g=createLesson(i)
    const keys=touchActions(g)
    assert.equal(keys.redirect,'HEADER')
    assert.match(touchHint(g,keys).join(' '),/HEADER/)
    for(let n=0;n<260 && g.ref.phase!=='stoppage';n++){
      step(g,{redirect:n===0})
      const labels=touchActions(g)
      assert.notEqual(labels.redirect,'KICK')
      if(i===6 && g.ref.attempt && !g.ref.attempt.released){
        assert.equal(labels.redirect,'HEADER')
        assert.equal(touchHint(g,labels)[0],'HEADER')
      }
    }
    assert.deepEqual(g.ref.score,[2,0])
    assert.equal(g.ref.review?.shot?.action,'header')
  }
})

test('touch defense follows possession and player switches, then changes on a steal',()=>{
  const g=createGame()
  beginInbound(g.ref,1,2)
  lineUp(g)
  const before=g.controlled[0]
  step(g,{pass:true})
  assert.notEqual(g.controlled[0],before)
  const actions=touchActions(g)
  assert.equal(actions.shoot,'BLOCK')
  assert.equal(actions.toss,'STEAL')
  assert.equal(actions.pass,'SWITCH')
  const drill=createLesson(4)
  assert.equal(touchActions(drill).toss,'STEAL')
  step(drill,{toss:true})
  assert.equal(drill.ball.holder,0)
  assert.equal(touchActions(drill).toss,'BOBBLE')
  assert.equal(touchActions(drill).pass,'PASS')
  assert.equal(touchActions(drill).shoot,'SHOOT')
  assert.equal(touchActions(createLesson(5)).redirect,'SAVE')
})

test('pass height, Shift, charged shots and Spens follow the active move',()=>{
  const high=createLesson(3),low=createLesson(7),legs=createLesson(8)
  assert.equal(touchActions(high).pass,'PASS')
  step(high,{pass:true})
  const receiver=touchActions(high)
  assert.equal(receiver.redirect,'HEADER')
  assert.equal(receiver.shoot,'TIP')
  assert.equal(receiver.pass,'-')
  assert.equal(touchActions(low,true).pass,'LOW PASS')
  step(low,{pass:true,mod:true})
  assert.equal(touchActions(low,true).redirect,'KICK')
  assert.equal(touchActions(legs,true).redirect,'SPENS')
  step(legs,{mod:true,redirect:true})
  assert.equal(touchActions(legs,true).redirect,'RELEASE')
  const shot=createLesson(2)
  assert.equal(touchActions(shot).shoot,'SHOOT')
  step(shot,{shoot:true})
  assert.equal(touchActions(shot).shoot,'RELEASE')
  const free=createLesson(6)
  assert.equal(touchActions(free,true).redirect,'KICK')
  step(free,{mod:true,redirect:true})
  assert.equal(touchActions(free,true).redirect,'RELEASE')
})

test('mobile guidance covers every drill, inbounds, foul choices and spectator mode',()=>{
  assert.equal(touchLessonKeys.length,lessons.length)
  const g=createGame()
  beginInbound(g.ref,0,0)
  lineUp(g)
  assert.equal(touchActions(g).pump,'ENTER')
  callPenalty(g.ref,{kind:'foul',player:2,victim:0})
  assert.equal(touchActions(g).pass,'ACCEPT')
  assert.equal(touchActions(g).toss,'PLAY ON')
  assert.ok(Object.values(touchActions(createGame({humans:0}))).every(v=>v==='-'))
})
