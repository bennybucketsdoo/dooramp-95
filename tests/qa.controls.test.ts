import assert from 'node:assert/strict'
import { test } from 'node:test'
import { command, createGame, defaultSetup, place, stopped } from '../src/game/flow.ts'
import type { Game } from '../src/game/model.ts'
import { featuredGame, featuredKeys } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { bodyPoint, stepPlayers, timeToLand } from '../src/physics/index.ts'
import { createLesson } from '../src/practice/index.ts'
import { COURT, HZ, PRESET } from '../src/preset.ts'
import { reconcile, towardDome } from '../src/rules/index.ts'
import { neutral, vec } from '../src/shared.ts'
import { stillFeet } from '../src/fixture.ts'
import { handleFact } from '../src/game/contacts.ts'
import { toScreen } from '../src/game/model.ts'
import type { Input } from '../src/shared.ts'

function play(g:Game, keys:Partial<Input> = {}) {
  stepGame(g, [{...neutral(),...keys},neutral()])
}

test('an opponent pushing a defender off only excuses immediate attempts to clear the lane',()=>{
  for(const [delay,clear,points] of [[8,true,0],[8,false,1],[48,true,1]] as const){
    const g=createLesson(4)
    g.players[0].p.y=6.8
    handleFact(g,{kind:'collision',tick:++g.tick,player:2,other:0,part:'torso',
      p:vec(0,5.8),before:vec(0,4),after:vec(0,1)})
    g.tick+=delay
    g.players[0].p.y=7.5
    Object.assign(g.agents[0].current,toScreen({x:0,y:clear?-1:0}))
    handleFact(g,{kind:'touch',action:'deflect',part:'torso',player:0,intentional:false,
      tick:g.tick,p:vec(0,7.5,4),before:vec(0,15,0),after:vec(0,-2,1),feet:stillFeet(0,7.5)})
    assert.equal(g.ref.score[1],points)
  }
})

function manualPossession() {
  return createLesson(3,{...defaultSetup,config:{...defaultSetup.config,assisted:false,buffer:20}})
}

test('the same green one-pointer can be blocked at release or in the lane, but clears a late contest',()=>{
  for(const [y,delay,blocked] of [[-1.15,0,true],[3.2,29,true],[3.2,55,false]] as const){
    const g=createLesson(4)
    g.players[0].p.y=y
    let height=0
    for(let tick=0;tick<145 && !stopped(g);tick++){
      play(g,{shoot:tick>=delay})
      height=Math.max(height,g.ball.p.z)
    }
    assert.equal(g.ref.stats[0].blocks,blocked?1:0)
    assert.equal(g.ref.score[1],blocked?0:1)
    if(!blocked)assert.ok(height>8 && height<9)
  }
})

test('the shoot button sets arc on both sides of the meter even when assistance buffers an early tap',()=>{
  for(const assisted of [true,false]){
    const shoot=(hold:number)=>{
      const g=createLesson(2,{...defaultSetup,config:{...defaultSetup.config,assisted}})
      for(let t=0;t<95;t++){
        const speed=g.players[0].v.z
        play(g,{shoot:t<hold})
        if(t===hold)assert.equal(g.agents[0].meterVz??g.contacts.find(c=>c.action==='shot')?.meterVz,speed)
        const shot=g.contacts.find(c=>c.action==='shot')
        if(shot){
          assert.equal(g.agents[0].meterVz,undefined)
          return {tick:t,peak:shot.p.z+Math.max(0,shot.after.z)**2/(2*COURT.gravity)}
        }
      }
      throw Error('No release')
    }
    const [early,rising,green,late]=[22,40,54,80].map(shoot)
    assert.ok(early.peak<rising.peak && rising.peak<green.peak && late.peak<green.peak-1)
    if(assisted)assert.equal(early.tick,rising.tick)
  }
})

test('A buffered explosion exposes a loose ball, then protects only one landing', () => {
  const g=manualPossession(), p=g.players[0], r=g.ref
  for (let t=0;t<HZ && p.v.z>=-1;t++) play(g)
  play(g,{toss:true})
  const start=g.tick
  assert.ok(g.contacts.some(c=>c.kind==='release' && c.action==='explosion'))
  assert.equal(g.ball.holder,null)
  assert.equal(r.holder,null)
  assert.equal(r.explosion,null)
  for (let t=0;t<r.config.buffer && g.ball.holder===null;t++) play(g)
  assert.ok(g.tick>start+1)
  assert.ok(g.contacts.some(c=>c.kind==='catch' && c.player===0))
  assert.equal(r.explosion,0)
  for (let t=0;t<HZ && !p.grounded;t++) play(g)
  assert.equal(p.grounded,true)
  assert.equal(r.explosion,null)
  assert.equal(r.penalty,null)
  for (let t=0;t<2*HZ && !stopped(g);t++) play(g)
  assert.equal(g.ref.penalty?.kind,'grounding')
})

test('A landing-frame recovery requires a genuine shot release', () => {
  for (const release of [true,false]) {
    const g=manualPossession(), p=g.players[0]
    for (let t=0;t<HZ && !p.grounded;t++) {
      const frames=Math.ceil(timeToLand(p)*HZ)
      play(g,{shoot:frames<=5 && (!release || frames>1)})
    }
    assert.ok(p.grounded)
    if (!release) {
      assert.equal(g.ref.penalty?.kind,'grounding')
      continue
    }
    assert.equal(g.ref.penalty,null)
    for (let t=0;t<HZ && !stopped(g) && !g.ref.shot;t++) play(g)
    assert.equal(g.ref.shot?.action,'shot')
    assert.equal(g.ref.shot?.player,0)
    assert.equal(g.ball.holder,null)
  }
})

test('Intercepting a cross-court pass wide of the dome permits an immediate counter', () => {
  const g=featuredGame(568), r=g.ref
  for (let t=1;t<=360 && !stopped(g) && r.holder!==2;t++) {
    // Let go early enough to settle in the lane now that the helper clears it.
    const stick=t<=215 ? {x:1,y:-1} : {}
    const attack=t<273 ? featuredKeys(t,false)[0] : t===273 ? {...neutral(),pass:true,x:-1,y:1} : neutral()
    const passer=g.pass?.from
    stepGame(g,[attack,{...neutral(),...stick,toss:true}])
    if (g.ball.holder===2) assert.equal(passer,0)
  }
  const catchBall=g.contacts.find(c=>c.kind==='catch' && c.player===2)
  assert.ok(catchBall)
  assert.ok(catchBall.before.y>0)
  assert.equal(towardDome(catchBall.p,catchBall.before),false)
  assert.equal(g.controlled[1],2)
  assert.equal(r.holder,2)
  assert.equal(r.stats[2].steals,1)
  assert.equal(r.mustBobble,null)
  stepGame(g,[neutral(),{...neutral(),shoot:true}])
  for (let t=0;t<70 && !stopped(g) && !r.shot;t++) stepGame(g)
  assert.equal(r.shot?.player,2)
  assert.equal(r.penalty,null)
})

test('A header after landing in the yard cannot use an earlier trampoline launch', () => {
  const g=createLesson(3), p=g.players[1]
  // Give the receiver a physical mat takeoff and a completed landing in the yard.
  place(p,-3,0)
  for (let tick=g.tick-145;tick<g.tick;tick++) {
    const x=p.launchTick>0 && p.grounded ? 0 : -.95
    stepPlayers([p],[undefined,{x,y:0,edge:true}],tick)
  }
  assert.ok(p.landTick>p.launchTick && p.grounded)
  assert.ok(p.launch.every(f=>f.surface==='mat'))
  assert.ok(p.feet.every(f=>f.surface==='ground'))
  for (let t=0;t<2*HZ && !stopped(g);t++) play(g,{pass:t===0,redirect:true})
  const header=g.recent.find(c=>c.action==='header')
  assert.ok(header?.feet?.every(f=>f.surface==='ground'))
  assert.ok(g.recent.some(c=>c.kind==='goal'))
  assert.match(g.ref.review?.text ?? '',/OUTSIDE/)
  assert.deepEqual(g.ref.score,[0,0])
  assert.equal(g.ref.stats[0].assists,0)
})

test('An injury stop cannot bench a provisional blocker before the landing decision', () => {
  for (const kind of ['injury','referee'] as const) {
    const g=createLesson(4), r=g.ref
    for (let t=0;t<90 && !r.block;t++) play(g,{toss:true})
    assert.equal(r.block?.player,0)
    assert.equal(r.mustBobble,0)
    assert.equal(g.players[0].grounded,false)
    assert.ok(command(g,{kind}))
    const tick=g.tick, clock=r.clock
    assert.equal(command(g,{kind:'sub',out:0,into:4}),false)
    play(g)
    assert.equal(g.tick,tick)
    assert.equal(r.clock,clock)
    assert.equal(g.controlled[0],0)
    assert.equal(g.ball.holder,0)
    assert.ok(command(g,{kind:'resume'}))
    for (let t=0;t<120 && r.block;t++) play(g,{toss:g.tick-g.agents[0].got>=4})
    assert.equal(r.block,null)
    assert.equal(r.mustBobble,null)
    assert.equal(r.stats[0].blocks,1)
    assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  }
})

test('A foot free throw carries the ball at the foot before takeoff and through release', () => {
  for (const assisted of [false,true]) {
    const g=createLesson(6,{...defaultSetup,config:{...defaultSetup.config,assisted}})
    const p=g.players[0]
    let set=false, airborne=false, released=false
    for (let t=0;t<2*HZ && !stopped(g) && !released;t++) {
      const z=g.ball.p.z
      play(g,{redirect:t<66,mod:true})
      const release=g.contacts.find(c=>c.kind==='release')
      if (release) {
        assert.equal(release.action,'kick')
        assert.equal(release.part,'foot')
        assert.ok(set && airborne && !p.grounded)
        assert.ok(Math.abs(release.p.z-z)<.25,'ball changed height abruptly on the release tick')
        assert.equal(g.ref.shot?.value,3)
        released=true
      } else if (g.ball.holder===0) {
        const foot=bodyPoint(p,'foot')
        if (p.grounded && Math.abs(g.ball.p.z-foot.z)<.1) set=true
        if (!p.grounded) {
          airborne=true
          assert.ok(Math.abs(g.ball.p.z-foot.z)<.1,'a hands-free attempt must stay at foot height')
        }
      }
    }
    assert.ok(released)
  }
})

test('Two local seats can play from the opening through a rear instant winner while still trailing', () => {
  // A recorded input trace. Every point, stoppage and restart comes from play.
  const g=createGame({humans:2,seed:25,lineups:[[0,3],[0,2]],
    config:{...defaultSetup.config,difficulty:'rookie'}})
  const r=g.ref
  for (let t=1;t<4*HZ && !stopped(g);t++) play(g,{shoot:t<66})
  assert.equal(r.possession,0)
  assert.ok(command(g,{kind:'next'}))
  for (let i=0;i<2;i++) {
    for (let t=0;t<HZ*PRESET.delaySeconds && !stopped(g);t++) play(g)
    assert.equal(r.penalty?.kind,'technical')
    assert.ok(command(g,{kind:'next'}))
    assert.equal(r.possession,1)
    for (let t=1;t<5*HZ && !stopped(g);t++) {
      const [attack,defend]=featuredKeys(t,false)
      // Keep the ball after the pop and time a drop-kick instead of feeding a header.
      attack.pass=false
      const drop=g.agents[2].kick
      if(drop)attack.redirect=g.tick+8===drop.arrive
      stepGame(g,[defend,attack])
    }
    assert.equal(r.review?.shot?.value,2)
    assert.ok(command(g,{kind:'next'}))
  }
  assert.deepEqual(r.score,[0,4])
  for (let t=1;t<=268;t++) stepGame(g,featuredKeys(t,false))
  for (let t=1;t<2*HZ && !stopped(g);t++) {
    const stick=t<12?{}:t===12?{x:-1}:{x:-1,y:-1}
    play(g,{...stick,pass:t===12,redirect:t>=12,mod:t>12})
  }
  assert.equal(r.phase,'final')
  assert.deepEqual(r.score,[3,4])
  assert.equal(r.winner,0)
  assert.equal(r.review?.shot?.action,'rear')
  assert.equal(r.review?.shot?.instant,true)
  assert.equal(r.hands[1],false)
  assert.equal(r.stats[0].assists,1)
  assert.equal(r.stats[1].specials,1)
  const tick=g.tick
  assert.equal(command(g,{kind:'next'}),false)
  play(g,{pass:true})
  assert.equal(g.tick,tick)
  assert.equal(r.events.filter(e=>e.kind==='final').length,1)
  assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
})
