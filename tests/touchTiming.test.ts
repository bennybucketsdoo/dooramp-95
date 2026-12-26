import assert from 'node:assert/strict'
import { test } from 'node:test'
import {createGame,lineUp} from '../src/game/flow.ts'
import {beginInbound} from '../src/rules/index.ts'
import {finishWindow,type Finish} from '../src/game/shooting.ts'
import {createSimpleLesson} from '../src/practice/simple.ts'
import {kickPeak} from '../src/game/meter.ts'
import {touchActions,touchTiming} from '../src/ui/touchActions.ts'

test('all held shots light their own button using their own green window',()=>{
  for(const finish of ['shot','header','spens','rack'] as Finish[]){
    const g=createGame({simpleControls:true})
    beginInbound(g.ref,0,0)
    lineUp(g)
    g.ref.phase='play'
    g.ref.status=finish==='spens'?'half':'live'
    const p=g.players[0],a=g.agents[0]
    p.grounded=false
    a.charge=g.tick
    const two=finish==='header'||finish==='spens'
    if(two)a.current.mod=true
    else a.current.shoot=true
    a.finish=finish
    a.setupReady=true
    const glow=()=>touchTiming(g,touchActions(g))
    for(const distance of [4,10,16]){
      p.p.y=11-distance
      const size=finishWindow(finish,p.p)
      for(const ratio of [-1.1,-1,0,1,1.1]){
        p.v.z=ratio*size
        assert.equal(glow(),Math.abs(ratio)>1?undefined:two?'two':'shoot')
      }
    }
    p.v.z=0
    a.setupReady=false
    assert.equal(glow(),undefined)
    a.setupReady=true
    g.ref.mustBobble=p.id
    assert.equal(glow(),undefined)
    g.ref.mustBobble=null
    a.fire=g.tick
    assert.equal(glow(),undefined)
    a.fire=a.charge=-1
    assert.equal(glow(),undefined)
  }
})

test('a nearby loose ball offers a ground kick timed from the start of the hold',()=>{
  const g=createSimpleLesson(5)
  assert.equal(touchActions(g).shoot,'KICK 3')
  g.ball.p.z+=2
  assert.equal(touchActions(g).shoot,'-')
  g.ball.p.z-=2
  const p=g.players[0],a=g.agents[0]
  a.finish='kick'
  a.charge=g.tick
  a.current.shoot=true
  p.grounded=true
  p.v.z=0
  const glow=()=>touchTiming(g,touchActions(g))
  assert.equal(glow(),undefined)
  g.tick+=kickPeak
  assert.equal(glow(),'shoot')
  g.tick+=kickPeak
  assert.equal(glow(),undefined)
})
