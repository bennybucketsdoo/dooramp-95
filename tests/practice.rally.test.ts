import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createRally, inspectRally, rallyCue} from '../src/practice/rally.ts'
import {stepGame} from '../src/game/step.ts'
import {neutral} from '../src/shared.ts'
import type {Input} from '../src/shared.ts'
import {reconcile} from '../src/rules/index.ts'

for(const [finish,points] of [['hand',1],['self',2],['kick',3],['tip',1],['header',3],['bar',0]] as const){
  test('Guided full rally uses ordinary contacts for '+finish,()=>{
    const g=createRally(),seen:string[]=[],gates:number[]=[]
    let result=inspectRally(g)
    for(let i=0;i<550 && result.result==='playing';i++){
      const cue=rallyCue(g)
      const input:Input=neutral()
      if(cue){
        assert.ok(!cue.ready(input))
        gates.push(i)
        if(i===0)input.pump=true
        if(i===45)input.toss=true
        if(i===137)input.redirect=true
        if(i===272){
          if(finish==='hand')input.toss=true
          else if(finish==='self')input.redirect=true
          else if(finish==='kick')input.mod=input.pass=true
          else input.pass=true
        }
        if(i===282){
          if(finish==='tip')input.shoot=true
          else input.redirect=true
        }
        if(i===323)input.shoot=true
        if(g.pass?.low)input.redirect=true
        assert.ok(cue.ready(input))
      }
      if(finish==='hand' && i>323 && g.players[0].v.z>0 && g.ball.holder===0)input.shoot=true
      if(i>=282 && finish==='bar')input.x=-1
      stepGame(g,[input,neutral()])
      for(const c of g.contacts){
        if(c.action)seen.push(c.action)
        if(c.kind==='bounce')seen.push(c.surface+'-bounce')
      }
      result=inspectRally(g)
    }
    assert.equal(result.result,'success')
    const pass=!['hand','self'].includes(finish)
    const last=finish==='hand'?[323]:!pass?[]:finish==='kick'?[330]:[282]
    assert.deepEqual(gates,[0,45,137,272,...last])
    for(const action of ['bobble','mat','mat-bounce','pop','catch'])assert.ok(seen.includes(action))
    assert.equal(seen.includes('pass'),pass)
    if(finish==='bar')assert.ok(seen.includes('bar-bounce'))
    if(finish==='header')assert.ok(seen.includes('header'))
    if(finish==='kick'||finish==='self'){
      assert.ok(seen.includes(finish==='kick'?'kick':'header'))
      assert.equal(result.message,finish==='kick'?'KICK   +3':'SELF HEADER   +2')
    }
    assert.deepEqual(g.ref.score,[points,0])
    assert.deepEqual(reconcile(g.ref.events),{score:g.ref.score,stats:g.ref.stats})
  })
}
