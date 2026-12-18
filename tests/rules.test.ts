import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { defaultConfig, stillFeet } from '../src/fixture.ts'
import { COURT, HZ, PRESET } from '../src/preset.ts'
import {
  ballPrompt, beginFreeThrow, beginInbound, beginOpening, callPenalty, canChallenge,
  challenge, closeTimeout, createRef, endPlay, finishAttempt, meaningful, nextPeriod,
  officialStop, officiate, reconcile, requestTimeout, resolvePenalty, substitute,
  tickRef, towardDome,
} from '../src/rules/index.ts'
import type { Fact, Penalty, RefState } from '../src/rules/index.ts'
import type { Action, Feet, MatchConfig, TeamId } from '../src/shared.ts'
import { vec } from '../src/shared.ts'

// Build facts using the same coordinates and player ids as the simulation.
const mat = (y = 0, x = 0) => stillFeet(x, y)
const air = (y = 0): Feet => [
  {...vec(-.35, y, 1), surface: 'air'}, {...vec(.35, y, 1), surface: 'air'},
]
const yard = () => mat(-8)
const goalward = vec(0, 20, -2)
function emit(r: RefState, kind: Fact['kind'], more: Partial<Fact> = {}) {
  officiate(r, { tick: r.tick + 1, kind, p: vec(0, 0, 4), before: vec(0, 0, -3),
    after: vec(0, 0, 5), ...more })
}
function launch(r: RefState, player = 0, feet = mat()) {
  emit(r, 'launch', {player, feet, launch: feet})
}
function land(r: RefState, player = 0, feet = mat(), more: Partial<Fact> = {}) {
  emit(r, 'land', {player, feet, ...more})
}
function toss(r: RefState, player = 0, action: Action = 'bobble', more: Partial<Fact> = {}) {
  emit(r, 'release', {player, action, part:'hands', feet:air(), ...more})
}
function grab(r: RefState, player = 0, more: Partial<Fact> = {}) {
  emit(r, 'catch', {player, action:'catch', part:'hands', feet:air(), ...more})
}
function pop(r: RefState, player = 0, more: Partial<Fact> = {}) {
  emit(r, 'touch', {player, action:'pop', part:'knee', feet:air(), ...more})
}
function shoot(r: RefState, player = 0, more: Partial<Fact> = {}) {
  emit(r, 'release', {player, action:'shot', part:'hands', feet:air(), after:goalward, ...more})
}
function head(r: RefState, player = 1, more: Partial<Fact> = {}) {
  emit(r, 'touch', {player, action:'header', part:'head', feet:air(), after:goalward, ...more})
}
function goal(r: RefState, more: Partial<Fact> = {}) {
  emit(r, 'goal', {before:goalward, after:goalward, p:vec(0, COURT.goalY + COURT.ball, 2), ...more})
}
function inbound(options: Partial<MatchConfig> = {}, team: TeamId = 0) {
  const r = createRef({...defaultConfig, ...options})
  beginInbound(r, team)
  return r
}
function live(options: Partial<MatchConfig> = {}, team: TeamId = 0) {
  const r = inbound(options, team)
  const id = r.holder!
  land(r, id, mat(-5))
  launch(r, id, mat(-5))
  toss(r, id, 'mat')
  emit(r, 'bounce', {surface:'mat'})
  pop(r, id)
  assert.equal(r.status, 'live')
  assert.equal(r.phase, 'play')
  return r
}
function withShot(value: 1 | 2 | 3 = 1) {
  const r = live()
  grab(r)
  if (value === 1) shoot(r)
  else if (value === 2) {
    toss(r)
    head(r, 0, {action:'dropkick',part:'foot'})
  } else {
    toss(r, 0, 'pass')
    launch(r, 1)
    head(r)
  }
  assert.equal(r.shot?.value, value)
  return r
}
function checkBook(r: RefState) {
  assert.deepEqual(reconcile(r.events), {score:r.score, stats:r.stats})
  for (const row of r.stats) {
    assert.equal(row.points, row.made[0] + 2*row.made[1] + 3*row.made[2])
    assert.ok(row.made.every((n,i) => n >= 0 && n <= row.attempts[i]))
  }
}

describe('§1 pop and rebound eligibility', () => {
  test('ring alone never primes the ball, mat and springs do', () => {
    for (const surface of ['ring', 'mat', 'springs'] as const) {
      const r = inbound()
      assert.equal(ballPrompt(r), 'NEED MAT')
      toss(r, 0, 'mat')
      emit(r, 'bounce', {surface})
      assert.equal(r.status, 'half')
      assert.equal(ballPrompt(r), surface === 'ring' ? 'NEED MAT' : 'POP UP')
      pop(r)
      if (surface === 'ring') assert.equal(r.penalty?.rule, '1.1')
      else assert.equal(ballPrompt(r), 'LIVE')
    }
  })
  test('a knee or head must reverse a falling ball upward', () => {
    for (const [before, after, ok] of [[1, 3, false], [0, 3, false], [-2, 0, false],
      [-2, -3, false], [-2, 3, true]] as const) {
      const r = inbound()
      toss(r, 0, 'mat')
      emit(r, 'bounce', {surface:'mat'})
      pop(r, 0, {part:'head', before:vec(0,0,before), after:vec(0,0,after)})
      assert.equal(r.status === 'live', ok)
      assert.equal(!!r.penalty, !ok)
    }
  })
  test('kicking off the dome activates, ring and dome preserve, ground kills', () => {
    const r = inbound()
    toss(r)
    emit(r, 'touch', {player:0, part:'foot', action:'kick'})
    assert.equal(r.status, 'half')
    emit(r, 'bounce', {surface:'dome'})
    assert.equal(r.status, 'live')
    for (const surface of ['ring','bar','dome'] as const) {
      emit(r, 'bounce', {surface})
      assert.equal(r.status, 'live')
    }
    emit(r, 'bounce', {surface:'ground'})
    assert.equal(r.status, 'dead')
  })
  test('a loose pass outside the trampoline stays live until ground contact', () => {
    const r = live()
    grab(r)
    toss(r,0,'pass')
    emit(r,'outside',{surface:'plane'})
    assert.equal(r.status,'live')
    assert.equal(r.entitled,null)
    emit(r,'bounce',{surface:'ground'})
    assert.equal(r.status,'dead')
    assert.equal(r.entitled,1)
  })
})

function lined() {
  const r = live()
  grab(r)
  toss(r)
  land(r, 0, mat(1))
  assert.equal(r.lines[0], 1)
  return r
}
describe('§2 formation and enforcement of the forwarding line', () => {
  test('tips do not set a line, catches use the next natural landing', () => {
    const r = live()
    emit(r, 'touch', {player:0, action:'tip', part:'hands'})
    land(r, 0, mat(3))
    assert.equal(r.lines[0], null)
    launch(r)
    grab(r)
    assert.equal(r.lines[0], null)
    toss(r)
    land(r, 0, [mat(1)[0], air(2)[1]])
    assert.equal(r.lines[0], 1)
    land(r, 0, [mat(1)[0], mat(2)[1]])
    assert.equal(r.lines[0], 2)
    land(r, 0, mat(3), {deliberateStep:true})
    assert.equal(r.lines[0], 2)
    launch(r, 0, mat(2))
    land(r, 0, [air(4)[0], mat(4)[1]])
    assert.equal(r.lines[0], 2)
  })
  test('a turnover cancels the previous side’s pending landing even on a direct header', () => {
    for (const redirect of [true, false]) {
      const r = lined()
      launch(r, 1)
      grab(r, 1)
      toss(r, 1)
      assert.ok(r.lineAwait[1])
      assert.ok(r.lineTick[0] >= 0)
      launch(r, 2)
      if (redirect) head(r, 2)
      else grab(r, 2)
      assert.equal(r.possession, 1)
      assert.equal(r.lineAwait[1], false)
      assert.equal(r.lineTick[0], -1)
      assert.equal(r.lines[0], null)
      land(r, 1, mat(2))
      assert.equal(r.lines[1], null)
      if (!redirect) {
        toss(r, 2)
        land(r, 2, mat(-1))
        assert.equal(r.lines[2], -1)
      }
    }
  })
  test('own bobble cannot advance, new reception and rebound can move either way', () => {
    const r = lined()
    launch(r, 0, mat(1))
    grab(r)
    toss(r)
    land(r, 0, mat(4))
    assert.equal(r.lines[0], 1)
    launch(r, 0, mat(4))
    grab(r)
    toss(r, 0, 'pass')
    grab(r, 1)
    toss(r, 1, 'pass')
    grab(r)
    toss(r)
    land(r, 0, mat(-2))
    assert.equal(r.lines[0], -2)
    launch(r, 0, mat(-2))
    grab(r)
    shoot(r)
    emit(r, 'bounce', {surface:'bar'})
    grab(r, 0, {action:'rebound'})
    toss(r)
    land(r, 0, mat(3))
    assert.equal(r.lines[0], 3)
    assert.equal(r.stats[0].rebounds, 1)
  })
  test('judge the last takeoff. A miss remains in play', () => {
    for (const from of [.5, 1, 1.5]) {
      const r = lined()
      launch(r, 0, mat(from))
      grab(r)
      shoot(r, 0, {p:vec(0,5,4)})
      emit(r, 'bounce', {surface:'bar'})
      assert.equal(r.phase, 'play')
      assert.equal(r.stats[0].turnovers, 0)
      goal(r)
      assert.equal(r.score[0], from > 1 ? 0 : 1)
      assert.equal(r.stats[0].turnovers, from > 1 ? 1 : 0)
      assert.equal(r.possession, 1)
      checkBook(r)
    }
  })
  test('legal leg clamp throw may forward, immediate catch-to-shot uses takeoff', () => {
    const r = lined()
    launch(r, 0, mat(2))
    grab(r)
    toss(r, 0, 'clamp')
    grab(r, 0, {part:'legs', action:'clamp'})
    land(r, 0, mat(3))
    launch(r, 0, mat(3))
    shoot(r, 0, {part:'legs', action:'spens'})
    goal(r)
    assert.equal(r.score[0], 2)
    const q = withShot()
    assert.equal(q.lines[0], null)
    goal(q)
    assert.equal(q.score[0], 1)
  })
})

describe('§3 bobbles and explosions', () => {
  test('a genuine descending release and regrab permits exactly one landing', () => {
    for (const descending of [true,false]) {
      const r = live()
      grab(r)
      toss(r, 0, 'explosion', {descending})
      assert.equal(r.holder, null)
      grab(r, 0, {action:'explosion'})
      land(r)
      if (descending) {
        assert.equal(r.penalty, null)
        launch(r)
        land(r)
      }
      assert.equal(r.penalty?.kind, 'grounding')
    }
    const r = live()
    grab(r, 0, {action:'explosion'})
    land(r)
    assert.equal(r.penalty?.kind, 'grounding')
  })
  test('recovering a loose bobble or rising on acquisition requires immediate action', () => {
    const r = live()
    grab(r)
    toss(r)
    land(r)
    grab(r, 0, {feet:mat()})
    assert.equal(!!r.penalty, false)
    tickRef(r, r.tick + PRESET.recoveryTicks + 1)
    assert.equal(r.penalty?.kind, 'grounding')
    const q = live()
    grab(q, 0, {feet:mat(2), rising:true})
    assert.equal(q.lines[0], 2)
    launch(q, 0, mat(2))
    tickRef(q, q.tick + PRESET.recoveryTicks + 1)
    assert.equal(q.penalty, null)
  })
  test('shooting, contest and attempted stolen-bounce recovery are distinct from holding', () => {
    for (const evidence of [{shooting:true}, {contested:true}, {stolen:true,jumpAttempt:true},
      {stolen:true}, {}] as Partial<Fact>[]) {
      const r = live()
      grab(r)
      land(r, 0, mat(), evidence)
      assert.equal(!r.penalty, !!(evidence.shooting || evidence.contested || evidence.jumpAttempt))
    }
  })
})

describe('§4 contact-dependent scoring', () => {
  test('each make and assist is posted once even on repeated goal facts', () => {
    for (const value of [1,2,3] as const) {
      const r = withShot(value)
      goal(r)
      goal(r)
      assert.deepEqual(r.score, [value, 0])
      assert.equal(r.stats[0].assists, value === 3 ? 1 : 0)
      checkBook(r)
    }
  })
  test('a receiver catching the pass before a header changes three to two', () => {
    const r = live()
    grab(r)
    toss(r, 0, 'pass')
    launch(r, 1)
    grab(r, 1)
    toss(r, 1)
    head(r)
    goal(r)
    assert.deepEqual(r.score, [2, 0])
  })
  test('a kick uses the incoming ball’s hand contact while a drop-kick remains two', () => {
    for (const kind of ['direct','accidental','deliberate','caught','dropkick'] as const) {
      const r = live()
      grab(r)
      toss(r,0,'pass')
      launch(r,1)
      grab(r,1)
      toss(r,1,'pass')
      if (kind === 'caught' || kind === 'dropkick') {
        grab(r)
        toss(r)
      } else if (kind !== 'direct') {
        emit(r,'touch',{player:0,part:'hands',intentional:kind==='deliberate'})
      }
      head(r,0,{action:kind==='dropkick'?'dropkick':'kick',part:'foot'})
      const value = kind==='direct' || kind==='accidental' ? 3 : 2
      assert.equal(r.shot?.value,value,kind)
      if (value === 3) {
        // Even a touch from the yard keeps the original three alive.
        emit(r,'touch',{player:2,part:'hands',action:'block',feet:mat(8),before:goalward})
        assert.equal(r.phase,'play')
      }
      goal(r)
      assert.deepEqual(r.score,[value,0],kind)
      checkBook(r)
    }
  })
  test('returning a pass only renews the kick, leaving a handled header worth two', () => {
    const r = live()
    grab(r)
    toss(r,0,'pass')
    launch(r,1)
    grab(r,1)
    toss(r,1,'pass')
    head(r,0)
    goal(r)
    assert.deepEqual(r.score,[2,0])
    checkBook(r)
  })
  test('hand tip counts one, accidental BDT cannot score or create a hand touch', () => {
    const r = live()
    emit(r, 'touch', {player:1, part:'hands', action:'bdt', intentional:false})
    goal(r)
    assert.equal(r.score[0], 0)
    assert.equal(r.hands[1], false)
    launch(r, 1)
    shoot(r, 1, {action:'tip'})
    goal(r)
    assert.equal(r.score[0], 1)
  })
  test('turning must clear the preset threshold, not just add speed', () => {
    assert.equal(meaningful(vec(0,1,0), vec(0,100,0)), false)
    for (const delta of [-.01,.01]) {
      const speed = (PRESET.redirectDelta + delta) / Math.SQRT2
      const r = live()
      launch(r, 1)
      head(r, 1, {before:vec(0,0,-5), after:vec(0,speed,0)})
      assert.equal(r.shot?.value, delta < 0 ? 1 : 3)
    }
  })
  test('legal bounce-ins keep value, tramp bounces retire the attempt', () => {
    for (const surface of ['mat', 'springs', 'ground', 'dome', 'bar', 'ring'] as const) {
      const r = withShot(3)
      emit(r, 'bounce', {surface})
      goal(r)
      assert.equal(r.score[0], surface === 'mat' || surface === 'springs' ? 0 : 3)
    }
  })
  test('half and backward crossings do not score, a complete crossing does', () => {
    const r = withShot()
    goal(r, {halfCrossing:true})
    goal(r, {before:vec(0,-10,0), after:vec(0,-10,0)})
    assert.equal(r.score[0], 0)
    goal(r)
    assert.equal(r.score[0], 1)
  })
  test('both feet must have launched from the tramp', () => {
    for (const mixed of [false,true]) {
      const r = live()
      launch(r, 1, [mat()[0], mixed ? yard()[1] : mat()[1]])
      head(r)
      goal(r)
      assert.equal(r.score[0], mixed ? 0 : 3)
    }
  })
  test('a three-status rear finish wins from behind exactly once', () => {
    const r = live()
    for (let n=0; n<2; n++) {
      launch(r, 2)
      head(r, 2)
      goal(r)
      beginInbound(r, 0)
      toss(r, 0, 'mat')
      emit(r, 'bounce', {surface:'mat'})
      pop(r)
    }
    assert.deepEqual(r.score, [0, 6])
    launch(r, 1)
    head(r, 1, {action:'rear', part:'rear'})
    goal(r)
    goal(r)
    assert.equal(r.winner, 0)
    assert.equal(r.phase, 'final')
    assert.equal(r.stats[1].specials, 1)
    assert.equal(r.events.filter(e=>e.kind === 'final').length, 1)
    checkBook(r)
  })
})

function accept(r: RefState, p: Penalty) {
  callPenalty(r, p)
  assert.equal(resolvePenalty(r, true), true)
}
function pendingFreeThrow(personal = true) {
  const r = inbound()
  for (let n=0; n<3; n++) {
    if (n) beginInbound(r)
    accept(r, personal ? {kind:'foul', player:2, victim:1} : {kind:'technical', player:3})
  }
  return r
}
describe('§5 free throw awards and attempts', () => {
  test('one uninterrupted progression awards at 3, 5, 6 and 7 personal fouls', () => {
    const r = inbound()
    const awards: number[] = []
    for (let n=1; n<=7; n++) {
      accept(r, {kind:'foul', player:n%2===0?2:3, victim:1})
      assert.equal(r.personal[1], n)
      if (r.freeThrow) {
        awards.push(n)
        assert.equal(beginFreeThrow(r, 0), false)
        assert.equal(beginFreeThrow(r, 1), true)
        finishAttempt(r)
      }
      assert.equal(resolvePenalty(r, true), false)
      beginInbound(r)
    }
    assert.deepEqual(awards, [3,5,6,7])
    checkBook(r)
  })
  test('personal counts stay separate. Tech and NP count together for team choice', () => {
    const r = inbound()
    for (const p of [
      {kind:'foul', player:2, victim:0}, {kind:'foul', player:2, victim:1},
      {kind:'np', player:3}, {kind:'grounding', player:3}, {kind:'technical', player:2},
    ] as Penalty[]) {
      accept(r, p)
      assert.equal(!!r.freeThrow, false)
      beginInbound(r)
    }
    accept(r, {kind:'np', player:2})
    assert.deepEqual(r.freeThrow, {team:0, player:null})
    assert.deepEqual(r.teamInfractions, [3, 0])
    assert.equal(beginFreeThrow(r, 2), false)
    assert.equal(beginFreeThrow(r, 1), true)
    checkBook(r)
  })
  test('all values are legal only after an airborne release and rear landing', () => {
    for (const value of [1,2,3]) {
      const r = pendingFreeThrow(false)
      beginFreeThrow(r, 0)
      launch(r, 0, mat(-5.6))
      if (value === 1) shoot(r)
      else {
        if (value === 2) toss(r)
        shoot(r, 0, {action:value === 2 ? 'dropkick' : 'kick', part:'foot'})
      }
      goal(r)
      assert.equal(r.score[0], 0)
      assert.equal(r.phase, 'freeThrow')
      land(r, 0, yard())
      assert.equal(r.score[0], value)
      checkBook(r)
    }
  })
  test('reject front launch, grounded release, and landing on the trampoline', () => {
    for (const invalid of ['front','grounded','mat']) {
      const r = pendingFreeThrow()
      beginFreeThrow(r)
      launch(r, 1, mat(invalid === 'front' ? 4 : -5))
      shoot(r, 1, invalid === 'grounded' ? {feet:mat(-5)} : {})
      goal(r)
      land(r, 1, invalid === 'mat' ? mat(-5) : yard())
      assert.equal(r.phase, 'stoppage')
      assert.equal(r.possession, 1)
      assert.equal(r.score[0], 0)
    }
  })
})

describe('§6 inbound routes and exceptions', () => {
  test('walking on preserves handling until the first jump but not through landing', () => {
    const r = inbound()
    emit(r, 'return', {player:0})
    const ring = mat(6.9)
    land(r, 0, ring)
    assert.equal(r.phase, 'inbound')
    land(r, 0, mat(-6))
    assert.equal(r.firstJump, true)
    launch(r, 0, mat(-6))
    land(r, 0, mat(-3), {shooting:true})
    assert.equal(r.penalty?.text, 'FIRST JUMP • BOBBLE')
    const q = inbound()
    land(q)
    launch(q)
    toss(q)
    land(q)
    assert.equal(q.penalty, null)
  })
  test('an inbound may go to a teammate on or off the tramp', () => {
    for (const outside of [true,false]) {
      const r = inbound()
      toss(r, 0, 'inbound', {feet:yard(),p:vec(0,-8,4),outsidePass:outside})
      grab(r, 1, {feet:outside?yard():air(),p:vec(0,outside?-8:3,4)})
      assert.equal(r.holder, 1)
      assert.equal(r.inbound, outside)
      assert.equal(r.status, 'half')
      assert.equal(r.penalty, null)
    }
  })
  test('a dropped pass between outside players turns over only after crossing', () => {
    for (const crosses of [true,false]) {
      const r = inbound()
      toss(r, 0, 'inbound', {outsidePass:true, p:vec(0,-8,4)})
      if (crosses) emit(r, 'return')
      emit(r, 'outside')
      emit(r, 'bounce', {surface:'ground'})
      assert.equal(r.possession, crosses ? 1 : 0)
      assert.equal(r.phase, crosses ? 'stoppage' : 'play')
    }
  })
  test('an airborne throw back out retains inbound status until a mat landing', () => {
    const r = inbound()
    launch(r, 0, yard())
    emit(r, 'return')
    toss(r, 0, 'pass', {outsidePass:true})
    emit(r, 'outside')
    grab(r, 1, {feet:yard(), p:vec(0,-9,4)})
    assert.equal(r.inbound, true)
    assert.equal(r.penalty, null)
  })
  test('bounce passes and loose ground kicks permit recovery only before mat contact', () => {
    for (const hitsMat of [true,false]) {
      const r = inbound()
      toss(r, 0, 'inbound', {p:vec(0,-8,4)})
      emit(r, 'bounce', {surface:'ground'})
      emit(r, 'touch', {player:0, part:'foot', action:'save'})
      emit(r, 'return')
      if (hitsMat) emit(r, 'bounce', {surface:'mat'})
      grab(r, 1)
      assert.equal(r.penalty?.kind, hitsMat ? 'hands' : undefined)
    }
  })
  test('only an airborne defender from the trampoline intercepts an inbound', () => {
    for (const legal of [true,false]) {
      const r = inbound()
      toss(r, 0, 'inbound')
      emit(r, 'return')
      launch(r, 2, legal ? mat() : yard())
      grab(r, 2)
      assert.equal(r.stats[2].steals, legal ? 1 : 0)
      assert.equal(r.possession, legal ? 1 : 0)
      assert.equal(r.phase, legal ? 'play' : 'stoppage')
    }
  })
  test('delay has a deterministic threshold, untouched opening does not expire', () => {
    const r = inbound()
    tickRef(r, HZ * PRESET.delaySeconds - 1)
    assert.equal(!!r.penalty, false)
    tickRef(r, HZ * PRESET.delaySeconds)
    assert.equal(r.penalty?.kind, 'technical')
    const q = createRef(defaultConfig)
    tickRef(q, HZ * 100)
    assert.equal(q.phase, 'opening')
    assert.equal(q.clock, HZ * defaultConfig.quarter)
  })
})

describe('§7 out of bounds and survival', () => {
  test('leaving the plane is not a whistle and last touch determines a dead restart', () => {
    const r = live()
    emit(r, 'outside')
    assert.equal(r.phase, 'play')
    assert.equal(r.entitled, null)
    emit(r, 'touch', {player:2, part:'hands', action:'bdt'})
    emit(r, 'bounce', {surface:'ground'})
    assert.equal(r.entitled, 0)
    tickRef(r, r.tick + HZ*PRESET.saveSeconds)
    assert.equal(r.phase, 'stoppage')
    assert.equal(r.possession, 0)
  })
  test('black-foot non-hand pullback or airborne mat save, including downed exception', () => {
    for (const via of ['foot', 'hand', 'air', 'yard']) {
      const r = live()
      emit(r, 'outside')
      emit(r, 'touch', {player:0, action:'save', down:true,
        part:via === 'foot' ? 'foot' : 'hands',
        feet:via === 'hand' || via === 'foot' ? [mat()[0],yard()[1]] : air(8),
        launch:via === 'yard' ? yard() : mat()})
      assert.equal(!r.penalty, via === 'air' || via === 'foot')
      if (!r.penalty) {
        emit(r, 'return')
        assert.equal(r.status, 'live')
      }
    }
  })
  test('the entitled team can kick away until the ball re-enters the plane', () => {
    const r = live()
    emit(r, 'bounce', {surface:'ground'})
    emit(r, 'touch', {player:2, action:'save', part:'foot', feet:mat()})
    assert.equal(r.entitled, 1)
    emit(r, 'return')
    assert.equal(r.entitled, null)
    tickRef(r, r.tick + HZ*2)
    assert.equal(r.phase, 'play')
  })
  test('the entitled team may pick up off court or airborne if landing outside', () => {
    for (const on of ['mat','yard','airIn','airOut']) {
      const r = live()
      emit(r, 'bounce', {surface:'ground'})
      grab(r, 2, {feet:on === 'mat' ? mat() : on === 'yard' ? yard() : air(8)})
      if (on.startsWith('air')) land(r, 2, on === 'airIn' ? mat() : yard())
      if (on === 'mat' || on === 'airIn') assert.equal(r.penalty?.kind, 'grounding')
      else assert.deepEqual([r.phase,r.possession], ['stoppage',1])
    }
  })
  test('yard takeoff forces a fresh pop and limits outside bobbles to one', () => {
    const r = live()
    emit(r, 'outside')
    launch(r, 0, yard())
    grab(r)
    assert.equal(r.status, 'half')
    assert.equal(r.mat, false)
    toss(r)
    land(r, 0, yard())
    launch(r, 0, yard())
    grab(r)
    toss(r)
    assert.equal(r.penalty?.text, 'ONE OUTSIDE BOBBLE')
  })
})

describe('§8 distinct penalties and advantage', () => {
  test('declined or knowingly waived fouls produce no award and no duplicate score', () => {
    for (const waive of [false,true]) {
      const r = live()
      grab(r)
      callPenalty(r, {kind:'foul', player:2, victim:0})
      if (!waive) assert.equal(resolvePenalty(r, false), true)
      shoot(r, 0, {intentional:true})
      goal(r)
      assert.equal(r.personal[0], 0)
      assert.equal(r.score[0], 1)
      assert.equal(r.events.filter(e=>e.kind==='score').length, 1)
      assert.equal(resolvePenalty(r, true), false)
    }
  })
  test('dead hands, BDT, pre-pop NP, block and deliberate delay', () => {
    for (const [id, action, intentional, delay, expected] of [
      [0, 'tip', true, false, 'hands'], [0, 'bdt', false, false, undefined],
      [2, 'tip', true, false, 'np'], [2, 'block', true, false, 'hands'],
      [0, 'tip', true, true, 'np'],
    ] as const) {
      const r = live()
      emit(r, 'bounce', {surface:'ground'})
      emit(r, 'return')
      emit(r, 'touch', {player:id, part:'hands', action, intentional, delay})
      assert.equal(r.penalty?.kind, expected)
    }
  })
  test('a forced screen is distinct from a deliberate moving or unsafe screen', () => {
    for (const [moved, forced, crowded, illegal] of [[true,true,false,false],
      [true,false,false,true], [false,false,true,true]] as const) {
      const r = live()
      emit(r, 'collision', {player:1, other:2, action:'screen', moved, forced, crowded})
      assert.equal(!!r.penalty, illegal)
    }
  })
  test('contact fouls and official-only technical decisions', () => {
    const r = live()
    emit(r, 'collision', {player:0, other:2, intentional:true, interference:true})
    assert.equal(r.penalty?.kind, 'foul')
    const q = live()
    emit(q, 'collision', {player:0, technical:true})
    assert.equal(!!q.penalty, false)
    emit(q, 'collision', {player:0, technical:true, official:true})
    assert.equal(q.penalty?.kind, 'technical')
  })
  test('meaningful fan interference affects possession or a goal-bound shot', () => {
    const r = live()
    emit(r, 'collision', {fan:true, interference:false, affected:1})
    assert.equal(r.phase, 'play')
    emit(r, 'collision', {fan:true, interference:true, affected:1})
    assert.equal(r.possession, 1)
    const q = withShot(2)
    emit(q, 'collision', {fan:true, interference:true, affected:0})
    assert.equal(q.score[0], 2)
    assert.equal(q.review?.rule, '8.6')
    assert.equal(q.review?.tick, q.tick)
  })
  test('a downed player is grounded on court, grass blades are not a landing', () => {
    const r = live()
    emit(r, 'touch', {player:1, down:true, part:'foot'})
    assert.equal(r.penalty?.kind, 'grounding')
    const q = live()
    grab(q)
    land(q, 0, yard(), {grassOnly:true})
    shoot(q, 0, {grassOnly:true, feet:yard()})
    goal(q)
    assert.equal(q.score[0], 1)
  })
})

function block(r: RefState, more: Partial<Fact> = {}) {
  emit(r, 'touch', {action:'block', player:2, part:'hands', p:vec(0,4,7),
    before:goalward, after:vec(0,-6,-5), feet:mat(4), ...more})
}
describe('§9 blocks, legal follows, and transitions', () => {
  test('judge the body and feet, not a reaching hand over the ring',()=>{
    const reach=withShot()
    block(reach,{feet:mat(5.9),surface:'zone',zone:true,p:vec(0,7.3,5)})
    assert.equal(reach.score[0],0)
    assert.equal(reach.stats[2].blocks,1)
    for(const [y,x,points] of [[8,0,2],[7,2.6,2],[4,0,0]]){
      const r=withShot(2)
      block(r,{feet:mat(y,x),p:vec(x,6.95,5),part:'torso',action:'deflect',intentional:false})
      assert.equal(r.score[0],points)
      checkBook(r)
    }
    const save=withShot()
    block(save,{feet:mat(8),action:'save',part:'foot'})
    assert.equal(save.score[0],1)
  })
  test('butt ins are exempt even after the shooter has handled the ball',()=>{
    const r=live()
    grab(r); toss(r); head(r,0,{action:'rear',part:'rear'})
    assert.equal(r.shot?.value,2)
    block(r,{feet:mat(8)})
    assert.equal(r.score[0],0)
    goal(r)
    assert.equal(r.score[0],2)
  })
  test('follow from the front edge if already outside, using body paths even after landing',()=>{
    for(const [attackerY,x,points] of [[7.5,0,0],[7.5,1.5,1],[6,0,1]]){
      const r=live()
      grab(r)
      shoot(r,0,{feet:air(attackerY),p:vec(0,8,4),outsideAtJump:[2]})
      block(r,{feet:mat(8,x),launch:mat(4,2),p:vec(.5,8,6)})
      assert.equal(r.score[0],points)
    }
    const r=live()
    launch(r,2,mat(4,1))
    grab(r)
    shoot(r,0,{feet:air(7.5),p:vec(0,8,4)})
    land(r,2,mat(8,1))
    block(r,{feet:mat(8,1),p:vec(1,8,5)})
    assert.equal(r.score[0],0)
  })
  test('a grounded block requires two feet on black, value is awarded once', () => {
    for (const value of [1,2] as const) {
      for (const black of [true,false]) {
        const r = withShot(value)
        block(r, {feet:[mat(4)[0],mat(black?4:6.5)[1]]})
        if (black) assert.equal(r.stats[2].blocks, 1)
        else goal(r)
        assert.equal(r.score[0], black ? 0 : value)
        checkBook(r)
      }
    }
  })
  test('aerial judgement waits for both landing feet, a later fall is irrelevant', () => {
    for (const valid of [true,false]) {
      const r = withShot(2)
      launch(r, 2, mat(4))
      block(r, {feet:air(5)})
      assert.equal(r.score[0], 0)
      assert.equal(r.stats[2].blocks, 0)
      land(r, 2, [mat(5)[0], valid?mat(5)[1]:yard()[1]])
      if(!valid){
        assert.equal(r.review?.tick,r.tick)
        assert.equal(r.review?.fact?.kind,'land')
        assert.equal(r.review?.fact?.player,2)
      }
      land(r, 2, yard())
      assert.equal(r.score[0], valid ? 0 : 2)
      assert.equal(r.stats[2].blocks, valid ? 1 : 0)
    }
    const q = withShot()
    block(q, {feet:air(),launch:mat(6.5)})
    assert.equal(q.score[0], 1)
  })
  test('a goal observed before block landing resolves exactly once', () => {
    const r = withShot(2)
    block(r, {feet:air(5),launch:mat(3)})
    goal(r)
    assert.equal(r.score[0], 0)
    land(r, 2, yard())
    goal(r)
    assert.equal(r.score[0], 2)
  })
  test('a quick outlet before landing credits only the shot that actually scored', () => {
    for (const legal of [true,false]) {
      const r = withShot(2)
      launch(r,2,mat(4))
      grab(r,2,{before:goalward})
      toss(r,2,'pass')
      launch(r,3,mat(3))
      head(r,3,{before:vec(8,6,3)})
      goal(r)
      assert.deepEqual(r.score,[0,0])
      land(r,2,legal ? mat(5) : yard())
      assert.deepEqual(r.score,legal ? [0,3] : [2,0])
      assert.equal(r.stats[2].blocks,legal ? 1 : 0)
      assert.equal(r.stats[2].rebounds,legal ? 1 : 0)
      assert.equal(r.stats[2].assists,legal ? 1 : 0)
      assert.equal(r.stats[3].attempts[2],legal ? 1 : 0)
      checkBook(r)
    }
  })
  test('non-shots and horizontally wide shots never produce goaltending', () => {
    assert.equal(towardDome(vec(), vec(0,10,200)), true)
    assert.equal(towardDome(vec(), vec(10,1,0)), false)
    assert.equal(towardDome(vec(), vec(0,-10,0)), false)
    const r = live()
    toss(r, 0, 'pass')
    block(r, {zone:true,feet:yard()})
    assert.equal(r.score[0], 0)
    const q = live()
    grab(q)
    shoot(q, 0, {after:vec(25,5,1)})
    block(q, {zone:true,feet:yard()})
    assert.equal(q.score[0], 0)
  })
  test('parallel follow or push while escaping is legal, cutting into the zone is not', () => {
    for (const evidence of [
      {attackerOff:true,parallel:true}, {attackerOff:true,towardAttacker:true},
      {pushed:true,clearing:true}, {pushed:true}, {attackerOff:true},
    ] as Partial<Fact>[]) {
      const r = withShot()
      block(r, {...evidence,zone:true,feet:yard()})
      const legal = !!(evidence.parallel || evidence.towardAttacker || evidence.clearing)
      assert.equal(r.score[0], legal ? 0 : 1)
    }
  })
  test('red area incidental three survives. Deliberate return and controlled drop do not', () => {
    const r = withShot(3)
    block(r, {feet:yard(),surface:'red'})
    goal(r)
    assert.equal(r.score[0], 3)
    const q = withShot(3)
    block(q, {feet:yard(),surface:'red',deliberateOwnGoal:true})
    assert.equal(q.phase,'play')
    goal(q)
    assert.equal(q.score[0], 0)
    assert.equal(q.penalty?.rule, '9.1')
    const z = withShot(3)
    launch(z, 2)
    grab(z, 2, {before:goalward})
    goal(z)
    assert.equal(z.score[0], 0)
    assert.equal(z.holder, 2)
  })
  test('an interception toward the dome needs a full bobble with retouch or pass', () => {
    for (const method of ['early','partial','full','pass','away']) {
      const r = live()
      toss(r, 0, 'pass')
      launch(r, 2)
      grab(r, 2, {before:method === 'away' ? vec(0,-10,0) : goalward})
      assert.equal(r.possession, 1)
      assert.equal(r.phase, 'play')
      assert.equal(r.mustBobble, method === 'away' ? null : 2)
      if (method === 'full' || method === 'partial') {
        toss(r, 2)
        if (method === 'full') {
          land(r, 2)
          launch(r, 2)
        }
        grab(r, 2)
      }
      if (method === 'pass') {
        toss(r, 2, 'pass')
        launch(r, 3)
        grab(r, 3)
      }
      shoot(r, method === 'pass' ? 3 : 2)
      goal(r)
      assert.equal(r.score[1], method === 'early' || method === 'partial' ? 0 : 1)
    }
  })
  test('a hands-free interception can be an immediate three', () => {
    const r = withShot()
    launch(r, 2)
    head(r, 2, {before:vec(9,7,1)})
    goal(r)
    assert.deepEqual(r.score, [0,3])
    assert.equal(r.mustBobble, null)
  })
})

function openingShot(options: Partial<MatchConfig> = {}, shooter = 0) {
  const r = createRef({...defaultConfig, ...options}, shooter)
  launch(r, shooter, mat(-5.5))
  shoot(r, shooter)
  land(r, shooter, yard())
  return r
}
function advance(r: RefState, otShooter?: number) {
  if (r.phase === 'stoppage') beginInbound(r)
  toss(r, r.holder!, 'mat')
  emit(r, 'bounce', {surface:'mat'})
  tickRef(r, r.tick + r.clock)
  assert.equal(r.phase, 'period')
  nextPeriod(r, otShooter)
}
describe('§10 clock, possession, timeout and challenge decisions', () => {
  test('each inbound waits for the ball itself to touch the bed, including after an expired quarter', () => {
    const r = inbound({quarter:1})
    for (const surface of ['mat','springs'] as const) {
      const id = r.holder!
      launch(r,id)
      toss(r,id,'mat')
      tickRef(r,r.tick+HZ)
      assert.equal(r.clock,HZ)
      assert.equal(r.phase,'play')
      emit(r,'bounce',{surface})
      const start = r.tick
      tickRef(r,start)
      assert.equal(r.clock,HZ)
      // Repeated trampoline contacts do not restart timing. A pop is optional.
      emit(r,'bounce',{surface:'mat',tick:start+15})
      tickRef(r,start+HZ-1)
      assert.equal(r.clock,1)
      tickRef(r,start+HZ)
      assert.equal(r.phase,'period')
      nextPeriod(r)
    }
  })
  test('the outside floor pauses the clock until the ball touches the trampoline again', () => {
    const r = live()
    tickRef(r,r.tick)
    const start = r.clock
    emit(r,'outside')
    emit(r,'bounce',{surface:'wall'})
    emit(r,'bounce',{surface:'ring'})
    emit(r,'bounce',{surface:'ground'})
    assert.equal(r.clock,start-4)
    tickRef(r,r.tick)
    tickRef(r,r.tick+HZ)
    emit(r,'return')
    tickRef(r,r.tick+18)
    assert.equal(r.clock,start-4)
    emit(r,'bounce',{surface:'springs'})
    tickRef(r,r.tick+7)
    assert.equal(r.clock,start-11)
    endPlay(r,1,'DEAD BALL')
    beginInbound(r,1)
    toss(r,2,'inbound')
    tickRef(r,r.tick+HZ)
    assert.equal(r.clock,start-11)
  })
  test('a declined whistle resumes only an already running clock', () => {
    for (const running of [false,true]) {
      const r = inbound()
      toss(r,0,'mat')
      if (running) emit(r,'bounce',{surface:'mat'})
      const start = r.clock
      callPenalty(r,{kind:'foul',player:2,victim:0})
      tickRef(r,r.tick+3*HZ)
      assert.ok(resolvePenalty(r,false))
      tickRef(r,r.tick+7)
      assert.equal(r.clock,start-(running?7:0))
    }
  })
  test('the opening throw and protected rebound award possession without stats', () => {
    for (const mode of ['make','miss','rebound','interference']) {
      const r = openingShot()
      if (mode === 'make') goal(r)
      else {
        emit(r, 'bounce', {surface:'bar'})
        assert.equal(r.openingRebound, true)
        if (mode === 'miss') tickRef(r, r.tick + PRESET.openingSeconds * HZ)
        if (mode === 'interference') grab(r, 2)
        if (mode === 'rebound') {
          launch(r)
          grab(r)
          shoot(r)
          goal(r)
        }
      }
      assert.equal(r.phase, 'stoppage')
      assert.equal(r.possession, mode === 'miss' ? 1 : 0)
      assert.deepEqual(r.score, [0,0])
      assert.deepEqual(r.stats[0].attempts, [0,0,0])
      assert.equal(r.stats[0].rebounds, 0)
      checkBook(r)
    }
    const flight = openingShot()
    tickRef(flight, HZ * PRESET.hornSeconds + 10)
    assert.equal(flight.phase, 'stoppage')
  })
  test('the opening side starts Q1/Q4, the other Q2/Q3; a fresh shot starts every OT', () => {
    const r = openingShot({}, 2)
    goal(r)
    assert.equal(r.possession, 1)
    for (const expected of [0,0,1]) {
      advance(r)
      assert.equal(r.possession, expected)
    }
    advance(r, 0)
    assert.equal(r.phase, 'opening')
    assert.equal(r.period, 5)
    assert.equal(r.clock, r.config.overtime * HZ)
    finishAttempt(r)
    advance(r, 3)
    assert.equal(r.period, 6)
    assert.equal(r.shooter, 3)
    beginOpening(r, 1)
    assert.equal(r.shooter, 1)
  })
  test('The Ben Rule skips shooting for possession in regulation and leaves the OT shoot-off intact', () => {
    const r = createRef({...defaultConfig,ben:3})
    for (let q=1; q<=4; q++) {
      if(q>1)advance(r)
      assert.equal(r.period, q)
      assert.equal(r.phase, 'inbound')
      assert.equal(r.possession, 1)
      assert.equal(r.holder, 3)
      assert.equal(r.lastHand, 3)
      assert.equal(r.hands[3], true)
      assert.equal(r.attempt, null)
      assert.equal(r.shooter, null)
      assert.equal(ballPrompt(r), 'BEN RULE')
      assert.equal(r.events.at(-1)?.text, 'BEN RULE')
      assert.equal(r.events.at(-1)?.kind, 'restart')
      assert.equal(r.events.some(e=>e.kind==='opening'), false)
      assert.deepEqual(r.score, [0,0])
    }
    advance(r, 0)
    assert.equal(r.phase, 'opening')
    assert.equal(ballPrompt(r), 'FOR BALL')
    assert.equal(r.shooter, 0)
    launch(r, 0, mat(-5))
    shoot(r)
    land(r, 0, yard())
    goal(r)
    beginInbound(r)
    assert.equal(r.holder, 0)
  })
  test('one timeout per half with possession between plays, substitutions only at stops', () => {
    const r = inbound()
    assert.equal(substitute(r, 1, 4), false)
    assert.equal(requestTimeout(r, 1), false)
    assert.equal(requestTimeout(r, 0), true)
    assert.equal(substitute(r, 1, 5), false)
    assert.equal(substitute(r, 1, 4), true)
    assert.equal(r.active.includes(4), true)
    closeTimeout(r)
    assert.equal(requestTimeout(r, 0), false)
    advance(r)
    assert.equal(r.timeouts[0], 0)
    advance(r)
    assert.equal(r.timeouts[0], 1)
    toss(r, r.holder!)
    assert.equal(requestTimeout(r, r.possession), false)
    const q = pendingFreeThrow()
    assert.equal(substitute(q, 1, 4), false)
    assert.equal(substitute(q, 0, 4), true)
  })
  test('injury substitutions wait for the blocker and original shooter to land', () => {
    const r = withShot()
    launch(r,2,mat(3))
    grab(r,2,{before:goalward})
    assert.equal(r.shot,null)
    assert.equal(r.block?.player,2)
    officialStop(r,'injury')
    const before = structuredClone(r)
    assert.equal(substitute(r,2,5),false)
    assert.equal(substitute(r,0,4),false)
    assert.deepEqual(r,before)
    closeTimeout(r)
    toss(r,2)
    land(r,0)
    land(r,2)
    officialStop(r,'referee')
    assert.equal(substitute(r,2,5),true)
    assert.equal(substitute(r,0,4),true)
    assert.equal(r.stats[2].blocks,1)
    assert.equal(r.stats[2].rebounds,1)
    assert.equal(r.stats[5].blocks,0)
    assert.equal(r.stats[5].rebounds,0)
    checkBook(r)
  })
  test('substitution after landing keeps the goal and assist with the original players', () => {
    const r = withShot(3)
    officialStop(r,'injury')
    assert.equal(substitute(r,1,4),false)
    assert.equal(substitute(r,0,4),true)
    closeTimeout(r)
    land(r,1)
    officialStop(r,'referee')
    assert.equal(substitute(r,1,0),true)
    closeTimeout(r)
    goal(r)
    assert.equal(r.stats[0].assists,1)
    assert.equal(r.stats[1].points,3)
    assert.equal(r.stats[4].points,0)
    checkBook(r)
  })
  test('substituting at an interception cannot erase a bobble or create a new steal', () => {
    for (const action of ['early','loose','held']) {
      const r = live()
      toss(r,0,'pass')
      launch(r,2,mat(3))
      grab(r,2,{before:goalward})
      if (action === 'loose') toss(r,2)
      const tick = r.launchTick[2]
      officialStop(r,'injury')
      assert.equal(substitute(r,2,5),true)
      assert.equal(r.holder,action === 'loose' ? null : 5)
      assert.equal(r.mustBobble,5)
      assert.equal(r.hands[5],true)
      assert.equal(r.lastHand,5)
      assert.equal(r.lineAwait[5],true)
      assert.equal(r.lineAwait[2],false)
      assert.equal(r.launchTick[5],tick)
      assert.deepEqual(r.launch[5],mat(3))
      assert.equal(r.launch[2],null)
      assert.equal(r.stats[2].steals,1)
      assert.equal(r.stats[5].steals,0)
      closeTimeout(r)
      if (action !== 'early') {
        if (action === 'held') toss(r,5)
        assert.equal(r.lastRelease?.player,5)
        land(r,5,mat(2))
        launch(r,5,mat(2))
        grab(r,5)
        assert.equal(r.lines[5],2)
        assert.equal(r.mustBobble,null)
      }
      shoot(r,5)
      goal(r)
      if (action === 'early') assert.equal(r.penalty?.rule,'9.3')
      assert.equal(r.stats[5].points,action === 'early' ? 0 : 1)
      checkBook(r)
    }
  })
  test('the replacement inherits the forwarding line and the recovery deadline', () => {
    const r = lined()
    grab(r,0,{feet:mat(1)})
    const deadline = r.groundDeadline, lineTick = r.lineTick[0]
    officialStop(r,'referee')
    assert.equal(substitute(r,0,4),true)
    assert.equal(r.groundDeadline,deadline)
    assert.equal(r.lines[0],null)
    assert.equal(r.lines[4],1)
    assert.equal(r.lineTick[4],lineTick)
    assert.deepEqual(r.landed[4],mat(1))
    assert.equal(r.lastTouch,4)
    closeTimeout(r)
    launch(r,4,mat(2))
    shoot(r,4)
    goal(r)
    assert.equal(r.review?.rule,'2.3')
    assert.equal(r.stats[4].turnovers,1)
    assert.equal(r.stats[0].turnovers,0)
    checkBook(r)
  })
  test('a held explosion, a leg clamp and an outside pickup continue under a replacement', () => {
    for (const action of ['explosion','clamp'] as const) {
      const r = live()
      grab(r,0)
      toss(r,0,action,{descending:true})
      grab(r,0,{action,part:action === 'clamp' ? 'legs' : 'hands'})
      officialStop(r,'referee')
      assert.equal(substitute(r,0,4),true)
      assert.equal(r[action],4)
      closeTimeout(r)
      land(r,4)
      assert.equal(r.penalty,null)
      launch(r,4)
      shoot(r,4,action === 'clamp' ? {action:'spens',part:'legs'} : {})
      goal(r)
      assert.equal(r.stats[4].points,action === 'clamp' ? 2 : 1)
      checkBook(r)
    }
    const r = live()
    emit(r,'bounce',{surface:'ground'})
    grab(r,2,{feet:air(8)})
    officialStop(r,'injury')
    assert.equal(substitute(r,2,5),true)
    assert.equal(r.outsidePickup,5)
    closeTimeout(r)
    land(r,5,yard())
    assert.deepEqual([r.phase,r.possession],['stoppage',1])
  })
  test('officials can stop the clock, false injury preserves a valid make', () => {
    const r = withShot()
    const initial = r.clock
    officialStop(r, 'referee')
    tickRef(r, r.tick+100)
    assert.equal(r.clock, initial)
    officialStop(r, 'resume')
    officialStop(r, 'injury')
    officialStop(r, 'false injury')
    goal(r)
    assert.equal(r.score[0], 1)
  })
  test('a released attempt can finish after zero; clock never becomes negative', () => {
    const r = live({quarter:1})
    grab(r)
    shoot(r)
    tickRef(r, r.tick + HZ)
    assert.equal(r.clock, 0)
    assert.equal(r.phase, 'play')
    goal(r)
    tickRef(r, r.tick)
    assert.equal(r.phase, 'period')
    assert.equal(r.score[0], 1)
    tickRef(r, HZ * 2)
    assert.equal(r.clock, 0)
  })
  test('a recorded post-horn catch tracks the holder until the blocking feet are known', () => {
    const r = withShot()
    r.clock = 1
    tickRef(r,r.tick+1)
    grab(r,2,{launch:mat(),before:goalward})
    assert.equal(r.holder,2)
    assert.equal(r.block?.player,2)
    assert.equal(r.shot,null)
    land(r,2)
    tickRef(r,r.tick)
    assert.equal(r.penalty,null)
    assert.equal(r.stats[2].blocks,1)
    assert.equal(r.phase,'period')
  })
  test('a challenge is available until restart. Two wrong calls or a failed computer end it', () => {
    for (const computer of [true, false]) {
      const r = withShot()
      goal(r)
      assert.equal(canChallenge(r, 1), true)
      assert.equal(challenge(r, 1), false)
      assert.equal(canChallenge(r, 1, true), true)
      beginInbound(r)
      assert.equal(canChallenge(r, 1), false)
      endPlay(r, 0, 'OUT')
      assert.equal(challenge(r, 1, computer), false)
      assert.equal(canChallenge(r, 1), false)
      assert.equal(canChallenge(r, 0), true)
    }
    const q = withShot()
    goal(q)
    challenge(q, 1, true)
    assert.equal(canChallenge(q, 1), false)
  })
  test('close call overturned by the stored launch, with exact score, clock, stats and inbound', () => {
    const r = lined()
    const feet = mat(1 + PRESET.liveLineTolerance / 2)
    launch(r, 0, feet)
    const deciding = r.tick
    grab(r)
    shoot(r)
    tickRef(r, r.tick+12)
    const clock = r.clock - 1
    goal(r)
    assert.equal(r.score[0], 1)
    assert.equal(r.review?.tick, deciding)
    feet[0].y = -4
    feet[1].y = -4
    assert.equal(challenge(r, 1), true)
    assert.deepEqual(r.score, [0,0])
    assert.equal(r.clock, clock)
    assert.equal(r.stats[0].turnovers, 1)
    assert.equal(r.stats[0].made[0], 0)
    assert.equal(r.stats[0].attempts[0], 1)
    assert.equal(r.possession, 1)
    assert.equal(r.freeThrow, null)
    assert.equal(r.wrong[1], 0)
    assert.equal(canChallenge(r, 1), false)
    assert.equal(r.review?.result, 'overturned')
    checkBook(r)
  })
  test('Classic is untimed, first to seven with a two-point margin', () => {
    const r = inbound({mode:'classic'})
    const score = (team: TeamId) => {
      const id = team === 0 ? 0 : 2
      beginInbound(r, team)
      launch(r, id)
      toss(r, id, 'mat')
      emit(r, 'bounce', {surface:'mat'})
      pop(r, id)
      grab(r, id)
      shoot(r, id)
      goal(r)
      tickRef(r, r.tick + HZ * 100)
    }
    for (let n=0; n<6; n++) { score(0); score(1) }
    score(0)
    assert.equal(r.winner, null)
    score(0)
    assert.equal(r.winner, 0)
    assert.equal(r.phase, 'final')
    assert.equal(r.clock, 0)
    assert.equal(r.period, 1)
    checkBook(r)
  })
})
