import assert from 'node:assert/strict'
import test from 'node:test'
import { command, createGame, nextBen, preparePeriodSubs, queueBenRule } from '../src/game/flow.ts'
import { checkInjuries, isLimited } from '../src/game/injuries.ts'
import type { Game, Setup } from '../src/game/model.ts'
import { Replay } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { MYSTERY_PLAYER, ROSTER } from '../src/preset.ts'
import { reconcile, substitute } from '../src/rules/index.ts'
import { log } from '../src/rules/state.ts'
import { vec } from '../src/shared.ts'
import { injuryStatus } from '../src/ui/hud.ts'
import { choices } from '../src/ui/overlay.ts'
import type { View } from '../src/ui/view.ts'

// These fixture seeds put the first qualifying impact on opposite sides of
// the severity thresholds. Use real motion and the normal step/command path.
function live(seed:number,setup:Partial<Setup>={}){
  const g=createGame({benny:true,seed,injuries:true,...setup})
  g.ref.phase='play'
  g.ref.benRequired=false
  return g
}
function land(g:Game,id=1,x=6.6,speed=10){
  const p=g.players[id]
  p.grounded=false
  p.p=vec(x,0,.02)
  p.v=vec(0,0,-speed)
  stepGame(g)
}
function benchMenu(g:Game){
  const v={game:g,layer:{page:'sub',tab:0,note:'0'},tape:new Replay()} as View
  return choices(v).map(([action])=>action)
}

test('a knock limits mobility once and leaves gameplay randomness and the permanent roster untouched',()=>{
  const g=live(530),normal=live(530,{injuries:false})
  land(g);land(normal)
  const p=g.players[1],base=normal.players[1]
  assert.equal(g.rng,normal.rng)
  assert.equal(normal.injuries,undefined)
  assert.equal(normal.injuryStream,undefined)
  assert.deepEqual(g.injuries,[{name:p.name,team:0,kind:'tight calf',games:0}])
  assert.ok(isLimited(g,p) && p.active && p.ovr<base.ovr)
  assert.deepEqual([p.speed,p.jump],[base.speed-1,base.jump-1])
  assert.deepEqual([base.speed,base.jump],ROSTER.mice[1].slice(2,4))
  assert.ok(g.injuryNotice && g.injuryNotice.until>g.tick)
  const previous=structuredClone(g.injuries)
  delete g.injuryStream
  land(g,0)
  assert.deepEqual(g.injuries,previous)
})

test('a serious injury transfers the live ball and control, and keeps Ben out across quarter changes',()=>{
  const g=live(671),r=g.ref
  const ben=g.players[1]
  land(g)
  const sub=r.active[1]
  assert.notEqual(sub,ben.id)
  assert.deepEqual(g.injuries,[{name:ben.name,team:0,kind:'sprained ankle',games:3}])
  assert.equal(g.injuryNotice?.replacement,g.players[sub].name)
  assert.deepEqual([r.holder,g.ball.holder,g.controlled[0]],[sub,sub,sub])
  assert.deepEqual(r.timeouts,[1,1])
  assert.equal(r.timeout,null)
  assert.deepEqual(g.players[sub].p,ben.p)
  assert.deepEqual(g.players[sub].v,ben.v)
  assert.ok(!ben.active && !benchMenu(g).includes('slot1'))
  assert.ok(command(g,{kind:'injury'}))
  assert.ok(!command(g,{kind:'sub',out:sub,into:ben.id}))
  assert.ok(command(g,{kind:'resume'}))
  r.phase='period';r.clock=0
  assert.equal(nextBen(g),null)
  assert.ok(!queueBenRule(g,true))
  assert.ok(!substitute(r,sub,ben.id,true))
  preparePeriodSubs(g)
  g.setup.humans=0
  g.players[sub].energy=0
  assert.ok(command(g,{kind:'next'}))
  assert.equal(r.config.ben,null)
  assert.ok(!r.active.includes(ben.id))
  assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
})

test('an opposing shoulder collision can force a CPU substitution and uses club identity on the road',()=>{
  const g=live(530,{away:11,road:true})
  for(const [id,sign] of [[1,-1],[2,1]]){
    const p=g.players[id]
    p.grounded=false
    p.p=vec(sign*.63,0,1)
    p.v=vec(-sign*7,0,0)
  }
  stepGame(g)
  assert.ok(g.contacts.some(c=>c.kind==='collision'&&c.part==='torso'))
  assert.deepEqual(g.injuries,[{team:11,name:g.players[2].name,kind:'sprained wrist',games:3}])
  assert.ok(!g.players[2].active)
  assert.equal(g.ref.active.filter(id=>g.players[id].team===1).length,2)
  assert.equal(g.ref.timeout,null)
})

test('normal landings, minor impacts, practice and already limited players are protected',()=>{
  const mat=live(671),soft=live(671),practice=live(671),limited=live(671,{limited:[['Ben Martinsen'],[]]})
  practice.practice=1
  land(mat,1,2,14);land(soft,1,6.6,7);land(practice);land(limited)
  for(const g of [mat,soft,practice,limited])assert.equal(g.injuries,undefined)
  for(const g of [mat,soft,practice])assert.equal(g.injuryStream,undefined)
  const g=live(671)
  g.contacts=[{kind:'collision',action:'pump',player:0,other:2,tick:0,p:vec(),before:vec(7),after:vec()}]
  checkInjuries(g)
  g.contacts[0].part='torso';g.contacts[0].other=1
  checkInjuries(g)
  assert.equal(g.injuryStream,undefined)
})

test('fatigue increases risk, and a limited reserve plays if no healthy bench player remains',()=>{
  const fresh=live(629),tired=live(629)
  tired.players[1].energy=0
  land(fresh);land(tired)
  assert.equal(fresh.injuries,undefined)
  assert.equal(tired.injuries?.length,1)
  const g=live(671,{rosters:[ROSTER.mice.slice(0,3),ROSTER.titans],limited:[['Clark Sheffield'],[]]})
  land(g)
  assert.equal(g.players[g.ref.active[1]].name,'Clark Sheffield')
  assert.equal(g.injuries?.[0].games,3)
})

test('Mickey keeps his per-match roll, then receives the limited mobility penalty',()=>{
  const base=createGame({home:13,seed:629})
  const hurt=createGame({home:13,seed:629,injuries:true,limited:[[MYSTERY_PLAYER],[]]})
  const a=base.players.find(p=>p.name===MYSTERY_PLAYER)!,b=hurt.players[a.id]
  assert.deepEqual([b.speed,b.jump],[Math.max(0,a.speed-1),Math.max(0,a.jump-1)])
  assert.deepEqual([b.shooting,b.defense,b.control,b.popUps],[a.shooting,a.defense,a.control,a.popUps])
})

test('season and career injuries rule a player out immediately and identify the duration',()=>{
  for(const [seed,games,label] of [[112571,'season','OUT FOR SEASON'],[152479,'career','CAREER ENDED']] as const){
    const g=live(seed)
    land(g)
    assert.equal(g.injuries?.[0].games,games)
    assert.equal(injuryStatus(games),label)
    assert.ok(!g.players[1].active && !g.ref.active.includes(1))
    assert.equal(g.ref.phase,'play')
    assert.equal(g.forfeit,undefined)
  }
})

test('a team that loses its second eligible player forfeits 1-0 without fictitious players or stats',()=>{
  const home=ROSTER.mice.slice(0,2),away=ROSTER.titans.slice(0,2)
  for(const seat of [0,1] as const){
    const g=live(671,{rosters:[home,away],road:true}),r=g.ref
    const id=seat===0?1:2
    const tape=new Replay()
    log(r,{kind:'score',player:id,team:seat,value:2,text:'TWO POINTS'})
    const stats=structuredClone(r.stats)
    tape.record(g)
    land(g,id)
    tape.record(g)
    assert.equal(g.forfeit,seat)
    assert.equal(g.injuries?.[0].name,g.players[id].name)
    assert.equal(g.injuryNotice,undefined)
    assert.equal(r.phase,'final')
    assert.equal(r.winner,1-seat)
    assert.deepEqual(r.score,[seat,1-seat])
    assert.deepEqual(r.stats,stats)
    assert.deepEqual(reconcile(r.events),{score:r.score,stats})
    assert.equal(r.active.filter(i=>g.players[i].team===seat).length,1)
    assert.ok(!g.players[id].active)
    assert.deepEqual(tape.frames.map(s=>s.players.length),[4,4])
    assert.equal(tape.frames.at(-1)?.phase,'final')
    const tick=g.tick
    stepGame(g)
    assert.equal(g.tick,tick)
  }
  const minor=live(530,{rosters:[home,away]})
  land(minor)
  assert.equal(minor.ref.phase,'play')
  assert.equal(minor.injuries?.[0].games,0)
  assert.equal(minor.forfeit,undefined)
})
