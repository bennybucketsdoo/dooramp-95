import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createLesson} from '../src/practice/index.ts'
import {defaultSetup, stopped} from '../src/game/flow.ts'
import {stepGame} from '../src/game/step.ts'
import {neutral} from '../src/shared.ts'
import {frame} from '../src/game/model.ts'
import {callPenalty, reconcile} from '../src/rules/index.ts'
import {featuredGame} from '../src/game/replay.ts'
import {HZ} from '../src/preset.ts'

test('Tap a live pass for a one-point hand tip or a three-point clean header without auto-catching',()=>{
  for(const header of [false,true])for(const at of [0,1,17,31]){
    const g=createLesson(3), r=g.ref
    assert.equal(frame(g).ready,true)
    let action,controlled
    for(let i=0;i<2*HZ && !stopped(g);i++){
      stepGame(g,[{...neutral(),pass:i===0,shoot:i===at,redirect:header && i===at},neutral()])
      const hit=g.contacts.find(c=>c.kind==='touch' && c.player===1)
      if(hit){action=hit.action;controlled=g.controlled[0]}
      assert.notEqual(g.ball.holder,1)
    }
    assert.equal(action,header?'header':'tip')
    assert.equal(controlled,0)
    assert.deepEqual(r.score,[header?3:1,0])
    assert.equal(r.hands[1],!header)
    assert.equal(r.stats[0].assists,1)
    assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  }
})

test('A second J press on descent is a real release with a steal window at every input buffer',()=>{
  for(const assisted of [false,true])for(const buffer of [0,6,12,20,24,30,36]){
    const g=createLesson(3,{...defaultSetup,config:{...defaultSetup.config,buffer,assisted}})
    const p=g.players[0]
    while(p.v.z>=-1 && !stopped(g) && g.tick-g.start<HZ)stepGame(g)
    stepGame(g,[{...neutral(),toss:true},neutral()])
    assert.ok(g.contacts.some(c=>c.kind==='release' && c.action==='explosion'))
    assert.equal(g.ref.holder,null)
    const loose=g.tick
    while(g.ball.holder===null && g.tick-loose<HZ)stepGame(g)
    assert.equal(g.ref.holder,0)
    assert.ok(g.tick-loose>=10)
    assert.equal(g.ref.explosion,0)
    for(let i=0;i<HZ && !p.grounded;i++)stepGame(g)
    assert.ok(p.grounded)
    assert.equal(g.ref.penalty,null)
    assert.equal(g.ref.explosion,null)
  }
})

test('Only the offended seat can accept its pending whistle with the pass button',()=>{
  for(const side of [0,1] as const){
    const g=featuredGame()
    callPenalty(g.ref,{kind:'np',player:side*2})
    const accept={...neutral(),pass:true}
    stepGame(g,side===0?[accept,neutral()]:[neutral(),accept])
    assert.ok(g.ref.penalty)
    assert.equal(g.ref.phase,'stoppage')
    assert.deepEqual(g.ref.teamInfractions,[0,0])
    stepGame(g,side===0?[neutral(),accept]:[accept,neutral()])
    assert.equal(g.ref.penalty,null)
    assert.equal(g.ref.possession,1-side)
    assert.equal(g.ref.teamInfractions[1-side],1)
  }
})
