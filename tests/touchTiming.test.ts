import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGame } from '../src/game/flow.ts'
import { kickTiming } from '../src/game/kicking.ts'
import type { Game } from '../src/game/model.ts'
import { timingWindow } from '../src/game/shooting.ts'
import { stepGame } from '../src/game/step.ts'
import { createLesson } from '../src/practice/index.ts'
import { neutral } from '../src/shared.ts'
import type { Input } from '../src/shared.ts'
import { touchActions, touchTiming } from '../src/ui/touchActions.ts'

const step=(g:Game,buttons:Partial<Input>={})=>stepGame(g,[{...neutral(),...buttons},neutral()])
const glow=(g:Game)=>touchTiming(g,touchActions(g))

test('hand, foot and Spens releases light only the held action at the airborne peak',()=>{
  for(const [g,slot] of [
    [createGame(),'shoot'],[createLesson(3),'shoot'],[createLesson(6),'shoot'],
    [createLesson(6),'redirect'],[createLesson(8),'redirect'],
  ] as const){
    let green=0
    for(let n=0;n<80;n++){
      const p=g.players[0]
      const perfect=!p.grounded && g.ball.holder===p.id && Math.abs(p.v.z)<=timingWindow
      assert.equal(glow(g),perfect?slot:undefined)
      if(perfect)green++
      step(g,slot==='shoot'?{shoot:true}:{mod:true,redirect:true})
    }
    assert.ok(green>0)
    assert.equal(glow(g),undefined)
  }
})

test('no green hand release for a non-live ball, required bobble, or buffered early shot',()=>{
  for(const kind of ['not live','bobble','early']){
    const g=createLesson(3)
    if(kind==='not live')g.ref.status='half'
    if(kind==='bobble')g.ref.mustBobble=0
    for(let n=0;n<50;n++){
      step(g,{shoot:kind!=='early' || n===0})
      assert.equal(glow(g),undefined)
    }
  }
})

test('the Kick glow tracks the real assisted and manual windows on low passes and drops',()=>{
  for(const low of [true,false])for(const kicking of [true,false]){
    const g=createLesson(low?7:9)
    g.ref.config.assists={kicking}
    step(g,low?{mod:true,pass:true}:{redirect:true})
    const target=low?g.pass!:g.agents[0].kick!
    const {window,late}=kickTiming(g,target)
    let green=0
    while(g.tick<=target.arrive){
      const perfect=kickTiming(g,target).grade==='ON TIME'
      assert.equal(glow(g),perfect?'redirect':undefined)
      if(perfect)green++
      step(g)
    }
    assert.equal(green,window+late+1)
    assert.equal(glow(g),undefined)
  }
})

test('early low-pass taps can be retried, but a drop or accepted tap never asks for another kick',()=>{
  for(const low of [true,false]){
    const g=createLesson(low?7:9)
    step(g,low?{mod:true,pass:true}:{redirect:true})
    const target=low?g.pass!:g.agents[0].kick!
    step(g)
    step(g,{redirect:true})
    assert.equal(kickTiming(g,target,target.kickAt).grade,'EARLY')
    while(kickTiming(g,target).grade==='EARLY')step(g)
    assert.equal(glow(g),low?'redirect':undefined)
    step(g,{redirect:true})
    assert.equal(kickTiming(g,target,target.kickAt).grade,low?'ON TIME':'EARLY')
    assert.equal(glow(g),undefined)
  }
})
