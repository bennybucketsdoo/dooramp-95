import assert from 'node:assert/strict'
import {test} from 'node:test'
import {command,createGame,defaultSetup,lineUp,nextBen,preparePeriodSubs,queueBenRule,requiresBenWarning} from '../src/game/flow.ts'
import type {Game} from '../src/game/model.ts'
import {stepGame} from '../src/game/step.ts'
import {beginInbound,officiate,reconcile,tickRef} from '../src/rules/index.ts'
import {neutral,vec} from '../src/shared.ts'
import type {Pair} from '../src/shared.ts'

const fixtures=[[0,1,0],[1,0,1],[5,1,0],[1,5,1],[0,0,0],[5,5,0],[5,0,0],[0,5,0]] as const
const pairs:Pair<Pair<number>>=[[2,3],[2,3]]
const next=(g:Game)=>assert.ok(command(g,{kind:'next'}))
function endQuarter(g:Game){
  const r=g.ref
  assert.equal(r.phase,'inbound')
  const keys=[neutral(),neutral()] as const
  keys[r.possession].pass=true
  stepGame(g)
  stepGame(g,[...keys])
  assert.equal(r.phase,'play')
  assert.equal(g.ball.holder,null)
  officiate(r,{kind:'bounce',surface:'mat',tick:++g.tick,p:vec(),before:vec(0,0,-8),after:vec(0,0,6)})
  g.tick+=r.clock
  tickRef(r,g.tick)
  assert.equal(r.phase,'period')
}
function inbound(g:Game,id:number){
  const r=g.ref,p=g.players[id]
  assert.equal(r.phase,'inbound')
  assert.equal(r.possession,p.team)
  assert.equal(r.restartPlayer,id)
  assert.equal(r.holder,id)
  assert.equal(g.ball.holder,id)
  assert.equal(g.controlled[p.team],id)
  assert.ok(p.active && r.active.includes(id))
  assert.equal(new Set(r.active).size,4)
  assert.ok(g.players.every(p=>p.active===r.active.includes(p.id)))
}
test('queueing or cancelling the Ben Rule leaves the current game untouched, then follows the actual roster',()=>{
  for(const [home,away,side] of fixtures){
    const g=createGame({home,away,humans:2,lineups:pairs,labels:['The renamed Mice']})
    const r=g.ref
    const ben=g.players.find(p=>p.team===side && p.name==='Ben Martinsen')!
    assert.ok(!ben.active)
    const before=structuredClone(g)
    assert.ok(queueBenRule(g,true))
    assert.equal(nextBen(g),ben.id)
    assert.equal(r.config.ben,null)
    assert.ok(queueBenRule(g,false))
    assert.deepEqual(g,before)
    beginInbound(r,0)
    lineUp(g)
    const original=r.active.slice()
    assert.ok(queueBenRule(g,true))
    assert.deepEqual(r.active,original)
    inbound(g,0)
    endQuarter(g)
    next(g)
    inbound(g,ben.id)
    assert.ok(r.benRequired && ben.ben)
    assert.equal(r.active[2*side],original[2*side])
    assert.equal(g.players.filter(p=>p.ben).length,1)
    assert.equal(g.setup.config.ben,ben.id)
    assert.equal(r.pendingBen,undefined)
    const enabled=structuredClone(g)
    assert.ok(queueBenRule(g,false))
    assert.equal(nextBen(g),null)
    assert.ok(queueBenRule(g,true))
    assert.deepEqual(g,enabled)
    assert.ok(queueBenRule(g,false))
    inbound(g,ben.id)
    endQuarter(g)
    preparePeriodSubs(g)
    assert.ok(!requiresBenWarning(g,ben.id))
    assert.ok(command(g,{kind:'sub',out:ben.id,into:original[2*side+1]}))
    next(g)
    inbound(g,2)
    assert.equal(r.config.ben,null)
    assert.ok(!ben.ben && !ben.active && !r.benRequired)
  }
})

test('a confirmed pregame replacement takes only the opening inbound in either starting slot',()=>{
  for(const [home,away,side] of fixtures)for(const slot of [0,1] as const){
    const g=createGame({home,away,humans:2,benny:true,lineups:pairs,benBenchSlot:slot})
    const r=g.ref,ben=r.config.ben!,index=side*2+slot,partner=side*2+1-slot
    inbound(g,index)
    assert.ok(!g.players[ben].active && !r.benRequired)
    assert.equal(g.players[ben].name,'Ben Martinsen')
    assert.equal(r.events[0].player,index)
    endQuarter(g)
    next(g)
    inbound(g,ben)
    assert.equal(r.active[index],ben)
    assert.equal(r.active[partner],partner)
    assert.ok(r.benRequired)
  }
})

test('confirming Ben at an inbound timeout transfers play to his replacement, while ordinary restrictions still apply',()=>{
  for(const [home,away,side] of fixtures){
    const g=createGame({home,away,humans:2,benny:true})
    const r=g.ref,ben=r.config.ben!
    const reserve=g.players.find(p=>p.team===side && !p.active)!.id
    const wrong=g.players.find(p=>p.team!==side && !p.active)!.id
    const sub={kind:'sub' as const,out:ben,into:reserve}
    assert.ok(!command(g,{...sub,confirmBen:true}))
    assert.ok(command(g,{kind:'timeout',team:side}))
    assert.ok(requiresBenWarning(g,ben))
    assert.ok(!command(g,sub))
    assert.ok(!command(g,{...sub,into:wrong,confirmBen:true}))
    inbound(g,ben)
    assert.ok(command(g,{...sub,confirmBen:true}))
    inbound(g,reserve)
    assert.equal(r.lastHand,reserve)
    assert.equal(r.lastTouch,reserve)
    assert.ok(!r.benRequired && !g.players[ben].active)
    assert.ok(command(g,{kind:'resume'}))
    endQuarter(g)
    next(g)
    inbound(g,ben)
    assert.equal(r.timeouts[side],0)
    assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  }
})

test('an interval confirmation survives reopening the bench and a replacement swap for exactly one start',()=>{
  const g=createGame({home:1,away:5,humans:2,lineups:pairs})
  const r=g.ref
  beginInbound(r,0)
  lineUp(g)
  endQuarter(g)
  assert.ok(queueBenRule(g,true))
  const ben=nextBen(g)!
  preparePeriodSubs(g)
  assert.ok(requiresBenWarning(g,ben))
  assert.equal(r.config.ben,null)
  assert.ok(!command(g,{kind:'sub',out:ben,into:3}))
  assert.ok(command(g,{kind:'sub',out:ben,into:3,confirmBen:true}))
  const reserve=g.players.find(p=>p.team===1 && !p.active && p.id!==ben)!.id
  assert.ok(command(g,{kind:'sub',out:3,into:reserve}))
  preparePeriodSubs(g)
  assert.ok(!g.players[ben].active)
  next(g)
  inbound(g,reserve)
  assert.ok(!r.benRequired)
  endQuarter(g)
  next(g)
  inbound(g,ben)
  assert.ok(r.benRequired)
  endQuarter(g)
  next(g)
  inbound(g,ben)
  assert.equal(r.period,4)
  assert.ok(!queueBenRule(g,false))
  endQuarter(g)
  assert.equal(nextBen(g),null)
  assert.ok(!requiresBenWarning(g,ben))
  assert.ok(command(g,{kind:'sub',out:ben,into:reserve}))
  next(g)
  assert.equal(r.phase,'opening')
  assert.ok(!r.benRequired && !g.players[ben].active)
})

test('no deferred Ben Rule in Classic, practice or a match without Martinsen',()=>{
  const classic=createGame({config:{...defaultSetup.config,mode:'classic'},benny:true})
  const practice=createGame()
  practice.practice=0
  for(const g of [classic,practice,createGame({home:1,away:2})]){
    const copy=structuredClone(g)
    assert.ok(!queueBenRule(g,true))
    assert.equal(nextBen(g),null)
    assert.deepEqual(g,copy)
  }
})
