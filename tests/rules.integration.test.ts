import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ballAt } from '../src/fixture.ts'
import { command, defaultSetup, stopped } from '../src/game/flow.ts'
import type { Game } from '../src/game/model.ts'
import { featured, featuredGame } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { createLesson } from '../src/practice/index.ts'
import { COURT, HZ, PRESET } from '../src/preset.ts'
import { beginInbound, callPenalty, canChallenge, endPlay, officiate, reconcile, tickRef } from '../src/rules/index.ts'
import { neutral, vec } from '../src/shared.ts'
import type { Input } from '../src/shared.ts'

function frame(g: Game, controls: Partial<Input> = {}) {
  stepGame(g, [{...neutral(),...controls},neutral()])
}
function audit(g: Game) {
  const r = g.ref
  assert.deepEqual(reconcile(r.events), {score:r.score,stats:r.stats})
  if (!stopped(g)) assert.equal(g.ball.holder,r.holder)
}

test('the recorded bar miss times only the interval from first mat impact to first ground contact', () => {
  const {frames,game} = featured(true)
  const hit = (surface:string) => frames.find(f=>f.contacts.some(c=>
    c.tick===f.tick && c.kind==='bounce' && c.surface===surface))!.tick
  const start=hit('mat'), ground=hit('ground')
  assert.ok(start>0 && hit('bar')>start && ground>hit('bar') && game.tick>ground)
  for (const f of frames) {
    const elapsed = Math.max(0,Math.min(f.tick,ground)-start)
    assert.equal(f.clock,frames[0].clock-elapsed,'replay tick '+f.tick)
  }
  assert.equal(game.ref.clock,frames[0].clock-(ground-start))
})
test('a rolling ball can leave the trampoline and return without another bounce', () => {
  const g=featuredGame()
  g.freeze=[...g.ref.active]
  officiate(g.ref,{kind:'release',action:'mat',part:'hands',tick:0,player:0,p:vec(),before:vec(),after:vec()})
  g.ball=ballAt(COURT.springs-.1,0,COURT.ball)
  g.ball.v.x=6
  const start=g.ref.clock
  for(let t=0;t<10;t++)frame(g)
  assert.ok(g.ball.p.x>COURT.ring)
  const paused=g.ref.clock
  assert.ok(paused<start)
  frame(g)
  assert.equal(g.ref.clock,paused)
  g.ball.v.x=-10
  for(let t=0;t<12;t++)frame(g)
  assert.ok(g.ball.p.x<COURT.springs && g.ref.clock<paused)
  assert.ok(!g.recent.some(c=>c.kind==='bounce'))
})

test('Control transfers at a secured reception and stays with the passer for a queued header', () => {
  for (const redirect of [false,true]) {
    const g = createLesson(3)
    for (let t=0;t<150 && !stopped(g);t++) {
      frame(g,{pass:t===0,redirect})
      if (!redirect && g.ref.holder === 1) {
        assert.equal(g.controlled[0],1)
        break
      }
      assert.equal(g.controlled[0],0)
    }
    assert.equal(redirect ? g.ref.score[0] : g.ref.holder,redirect ? 3 : 1)
    audit(g)
  }
})
test('A defensive switch occurs once per press, with no oscillation while held', () => {
  const g = createLesson(4)
  for (let t=0;t<7;t++) {
    frame(g,{pass:true})
    assert.equal(g.controlled[0],1)
  }
  frame(g)
  frame(g,{pass:true})
  assert.equal(g.controlled[0],0)
  audit(g)
})
test('A real leg clamp can span a landing. Only then is the Spens 2 available', () => {
  const g = createLesson(3)
  let clamped = false, landed = false
  for (let t=0;t<240 && !stopped(g);t++) {
    frame(g,{mod:true,redirect:t<117})
    if (g.ref.clamp === 0) {
      clamped = true
      if (g.players[0].grounded) landed = true
    }
  }
  assert.equal(clamped && landed,true)
  assert.deepEqual(g.ref.score,[2,0])
  assert.equal(g.ref.review?.shot?.action,'spens')
  audit(g)
  const q = createLesson(3)
  officiate(q.ref, {kind:'release',action:'spens',part:'legs',player:0,
    tick:q.tick,p:vec(),before:vec(),after:vec(0,15,1)})
  assert.equal(q.ref.penalty?.text,'NO LEG CLAMP')
})
test('Free throws from the real controls can score 1, 2 and 3 and wait for both feet', () => {
  for (const assisted of [false,true]) for (const value of [1,2,3]) {
    const g = createLesson(6,{...defaultSetup,config:{...defaultSetup.config,assisted}})
    const r = g.ref
    assert.equal(r.shooter,0)
    for (const p of g.players.filter(p=>p.active && p.id!==r.shooter))
      assert.ok(p.feet.every(f=>Math.abs(f.x)>7))
    for (let t=0;t<400 && !stopped(g);t++) {
      const input = value===1 ? {shoot:t<66} : value===2 ? {redirect:t===0 || t===67}
        : {redirect:t<66,mod:true}
      frame(g,input)
      if (!g.players[0].grounded) assert.equal(r.score[0],0)
    }
    assert.equal(r.score[0],value)
    assert.equal(r.stats[0].attempts[value-1],1)
    assert.ok(g.players[0].feet.every(f=>f.surface==='ground' && f.y<0))
    audit(g)
  }
})
test('A declined premature counter-shot releases the physical and referee holders together', () => {
  const g = createLesson(4)
  for (let t=0;t<90 && !stopped(g);t++) frame(g,{toss:t<16,shoot:t>=16 && t<22})
  assert.equal(g.ref.penalty?.rule,'9.3')
  assert.equal(command(g,{kind:'decline'}),true)
  assert.equal(g.ref.holder,null)
  assert.equal(g.ball.holder,null)
  assert.equal(g.ref.mustBobble,0)
  audit(g)
})
test('Advantage preserves a header in flight, while acceptance restarts without that score', () => {
  for (const accept of [false,true]) {
    const g = createLesson(3)
    for (let t=0;t<68;t++) frame(g,{pass:t===0,redirect:true})
    assert.equal(g.ref.shot?.value,3)
    callPenalty(g.ref,{kind:'foul',player:2,victim:1})
    assert.equal(command(g,{kind:accept?'next':'decline'}),true)
    if (!accept) for (let t=0;t<100 && !stopped(g);t++) frame(g)
    assert.equal(g.ref.score[0],accept ? 0 : 3)
    assert.equal(g.ref.personal[1],accept ? 1 : 0)
    assert.equal(g.ref.events.filter(e=>e.kind==='score').length,accept ? 0 : 1)
    assert.equal(command(g,{kind:'decline'}),false)
    audit(g)
  }
})
test('A whole crossing later in the same step as a contact whistle survives play-on once', () => {
  const g = createLesson(3)
  for (let t=0;t<68;t++) frame(g,{pass:t===0,redirect:true})
  const tick = g.tick
  officiate(g.ref,{kind:'collision',tick,sub:.1,player:2,other:1,interference:true,
    intentional:true,p:vec(),before:vec(),after:vec()})
  const crossed = {kind:'goal' as const,tick,sub:.9,p:vec(0,11.32,2),before:vec(0,15,1),after:vec(0,15,1)}
  officiate(g.ref,crossed)
  assert.equal(g.ref.score[0],0)
  assert.equal(command(g,{kind:'decline'}),true)
  officiate(g.ref,crossed)
  assert.equal(g.ref.score[0],3)
  assert.equal(g.ref.personal[1],0)
  audit(g)
})
test('A declined inbound delay creates a fresh chance to put the ball into play', () => {
  const g = createLesson(0)
  beginInbound(g.ref,0)
  tickRef(g.ref,g.tick+PRESET.delaySeconds*HZ)
  assert.equal(g.ref.penalty?.kind,'technical')
  command(g,{kind:'decline'})
  tickRef(g.ref,g.ref.tick+1)
  assert.equal(g.ref.penalty,null)
  assert.deepEqual(g.ref.teamInfractions,[0,0])
})
test('A last-tick penalty may decide Q4 at the line. A decline on a tie starts OT', () => {
  for (const decision of ['personal','technical','decline']) {
    const g = createLesson(2)
    const r = g.ref
    g.practice = null
    r.period = 4
    r.clock = 1
    r.personal[0] = 2
    r.teamInfractions[0] = 2
    g.tick++
    officiate(r,{kind:'collision',tick:g.tick,player:2,other:0,p:vec(),before:vec(),after:vec(),
      interference:true,intentional:true,technical:decision==='technical',official:true})
    tickRef(r,g.tick)
    assert.equal(r.clock,0)
    if (decision==='decline') {
      assert.equal(command(g,{kind:'decline'}),true)
      assert.equal(r.phase,'period')
      assert.equal(r.freeThrow,null)
      assert.equal(r.personal[0],2)
      assert.equal(command(g,{kind:'next'}),true)
      assert.equal(r.period,5)
      continue
    }
    assert.equal(command(g,{kind:'next'}),true)
    assert.equal(r.phase,'stoppage')
    assert.equal(r.freeThrow?.player,decision==='personal' ? 0 : null)
    assert.equal(command(g,{kind:'shooter',player:0}),true)
    for(let t=0;t<240 && !stopped(g);t++) frame(g,{shoot:t<66})
    assert.equal(r.clock,0)
    assert.equal(r.phase,'final')
    assert.equal(r.winner,0)
    assert.equal(r.review?.shot?.free,true)
    assert.equal(canChallenge(r,1),true)
    audit(g)
  }
})

function buzzer(ticks: number, excess = 0) {
  const g = createLesson(2)
  g.practice = null
  g.ref.period = 4
  g.ref.clock = ticks
  // Deliberately offset the measured landing within the live line tolerance.
  // The subsequent takeoff, flight, contact times and basket are all simulated.
  g.ref.lines[0] = g.ref.lines[0]! - excess
  for (let t=0;t<200 && !stopped(g);t++) frame(g,t<54 ? {x:1,y:1,shoot:true} : {})
  return g
}
test('The Q4 clock consumes the scoring step. An exact buzzer winner can be upheld', () => {
  const reference = buzzer(200)
  const duration = reference.tick - reference.start
  assert.equal(reference.ref.clock,200-duration)
  const g = buzzer(duration)
  assert.equal(g.ref.phase,'final')
  assert.equal(g.ref.clock,0)
  assert.equal(g.ref.winner,0)
  assert.equal(command(g,{kind:'challenge',team:1}),true)
  assert.equal(g.ref.review?.result,'upheld')
  assert.equal(g.ref.winner,0)
  assert.equal(command(g,{kind:'next'}),false)
  audit(g)
})
test('A catch on the final tick waits for both blocking feet without a grounding whistle', () => {
  const g = createLesson(4,{...defaultSetup,config:{...defaultSetup.config,assisted:false}})
  g.ref.period = 4
  g.ref.clock = 15
  let caught = false
  for (let i=0;i<120 && !stopped(g);i++) {
    frame(g,{toss:i<20})
    if (g.ref.block && g.ref.holder===0 && g.ref.clock===0) caught=true
    audit(g)
  }
  assert.equal(caught,true)
  assert.equal(g.ref.phase,'period')
  assert.equal(g.ref.stats[0].blocks,1)
  assert.equal(g.ref.stats[0].attempts[0],0)
  assert.equal(g.ref.penalty,null)
  assert.deepEqual(g.ref.score,[0,0])
})
test('Advancing a whistle at zero cannot skip the newly opened quarter break', () => {
  const g=createLesson(3)
  g.practice=null
  g.ref.clock=0
  endPlay(g.ref,1,'OUT OF BOUNDS')
  assert.equal(g.ref.phase,'stoppage')
  frame(g,{pass:true})
  assert.equal(g.ref.phase,'period')
  assert.equal(g.ref.period,1)
  assert.equal(g.stopped,0)
  assert.ok(command(g,{kind:'sub',out:1,into:4}))
  assert.ok(command(g,{kind:'next'}))
  assert.equal(g.ref.period,2)
  assert.ok(g.players[4].active)
  audit(g)
})
test('Full-precision review changes a buzzer win to a tie. Next immediately starts OT', () => {
  const g = buzzer(80,PRESET.liveLineTolerance/2)
  assert.equal(g.ref.winner,0)
  assert.equal(canChallenge(g.ref,1,true),true)
  assert.equal(command(g,{kind:'computer',team:1}),true)
  assert.equal(g.ref.review?.result,'overturned')
  assert.deepEqual(g.ref.score,[0,0])
  assert.equal(g.ref.winner,null)
  assert.equal(g.ref.phase,'period')
  assert.equal(g.ref.clock,0)
  assert.equal(g.ref.stats[0].turnovers,1)
  assert.equal(g.ref.stats[0].made[0],0)
  assert.equal(g.ref.freeThrow,null)
  assert.equal(command(g,{kind:'next'}),true)
  assert.equal(g.ref.period,5)
  assert.equal(g.ref.phase,'opening')
  assert.equal(g.ref.clock,g.ref.config.overtime*HZ)
  assert.equal(canChallenge(g.ref,1),false)
  audit(g)
})
