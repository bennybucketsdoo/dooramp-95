import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultConfig, stillFeet } from '../src/fixture.ts'
import { COURT, PRESET } from '../src/preset.ts'
import {
  beginFreeThrow, beginInbound, callPenalty, challenge, closeTimeout, createRef,
  nextPeriod, officiate, reconcile, requestTimeout, resolvePenalty, sideOf, substitute, tickRef,
} from '../src/rules/index.ts'
import type { Fact, RefState } from '../src/rules/index.ts'
import { other, vec } from '../src/shared.ts'
import type { TeamId } from '../src/shared.ts'

const eight: TeamId[] = [0,0,1,1,0,1,0,1]
const rosters: TeamId[][] = [eight,[...eight,0],[...eight,1],[...eight,0,1]]
const goalward = vec(0,18,-1)
function emit(r: RefState, kind: Fact['kind'], more: Partial<Fact> = {}) {
  officiate(r,{kind,tick:r.tick+1,p:vec(0,0,4),before:vec(0,0,-3),after:vec(0,0,5),...more})
}
function goal(r: RefState) {
  emit(r,'goal',{p:vec(0,COURT.goalY+COURT.ball,2),before:goalward,after:goalward})
}
function pop(r: RefState, player: number) {
  assert.equal(r.holder,player)
  emit(r,'launch',{player,feet:stillFeet(0,-4)})
  emit(r,'release',{player,action:'mat',part:'hands'})
  emit(r,'bounce',{surface:'mat'})
  emit(r,'touch',{player,action:'pop',part:'knee'})
  assert.equal(r.status,'live')
  assert.equal(r.possession,sideOf(r,player))
}
function header(r: RefState, passer: number, player: number) {
  const team = sideOf(r,passer)
  beginInbound(r,team,passer)
  pop(r,passer)
  emit(r,'catch',{player:passer,part:'hands'})
  emit(r,'release',{player:passer,part:'hands',action:'pass'})
  emit(r,'launch',{player,feet:stillFeet(0,1)})
  emit(r,'touch',{player,action:'header',part:'head',after:goalward})
  goal(r)
  assert.equal(r.review?.shot?.assist,passer)
  assert.equal(r.review?.shot?.player,player)
  assert.equal(r.review?.shot?.team,team)
  assert.equal(r.possession,other(team))
}
function checkJournal(r: RefState) {
  const expected = {score:r.score,stats:r.stats}
  const events = structuredClone(r.events)
  assert.deepEqual(reconcile(events),expected)
  for (const e of events) {
    if (e.player != null && (e.kind==='score' || e.kind==='stat' || e.stat==='void')) {
      assert.equal(e.team,r.sides[e.player])
      delete e.team
    }
  }
  assert.deepEqual(reconcile(events),expected)
}

test('A six-player journal still replays without roster metadata', () => {
  const r = createRef(defaultConfig)
  assert.deepEqual(r.sides,[0,0,1,1,0,1])
  header(r,0,1)
  header(r,2,3)
  const legacy = structuredClone(r.events)
  delete legacy[0].sides
  assert.deepEqual(reconcile(legacy),{score:r.score,stats:r.stats})
  assert.equal(reconcile([]).stats.length,6)
})

for (const sides of rosters) {
  const home = sides.lastIndexOf(0), away = sides.lastIndexOf(1)
  const size = [0,1].map(team=>sides.filter(t=>t===team).length).join(' vs ')
  test(size+' reserves can enter, inbound, assist and score for the right side', () => {
    const source = sides.slice()
    const r = createRef(defaultConfig,0,source)
    source.fill(1)
    assert.deepEqual(r.sides,sides)
    assert.deepEqual(r.events[0].sides,sides)
    assert.notEqual(r.sides,r.events[0].sides)
    for (const slots of [r.stats,r.hands,r.lines,r.lineTick,r.lineAwait,r.launch,r.landed,r.launchTick,r.personal])
      assert.equal(slots.length,sides.length)
    assert.deepEqual(r.active,[0,1,2,3])
    checkJournal(r)
    beginInbound(r,0)
    assert.ok(requestTimeout(r,0))
    assert.equal(substitute(r,0,away),false)
    assert.equal(substitute(r,2,home),false)
    assert.ok(substitute(r,0,home))
    assert.ok(substitute(r,2,away))
    assert.equal(r.holder,home)
    assert.equal(r.restartPlayer,home)
    assert.deepEqual(r.active,[home,1,away,3])
    closeTimeout(r)
    header(r,1,home)
    beginInbound(r)
    assert.equal(r.holder,away)
    header(r,away,3)
    beginInbound(r)
    assert.equal(r.holder,home)
    header(r,home,1)
    header(r,3,away)
    assert.deepEqual(r.score,[6,6])
    for (const id of r.active) {
      assert.equal(r.stats[id].points,3)
      assert.equal(r.stats[id].assists,1)
      assert.equal(r.stats[id].attempts[2],1)
    }
    for (let id=0;id<sides.length;id++) if (!r.active.includes(id)) {
      assert.equal(r.stats[id].points,0)
      assert.equal(r.stats[id].assists,0)
    }
    checkJournal(r)
  })
}

for (const team of [0,1] as const) {
  test('The fifth player at slot 8 earns a personal free throw on side '+team, () => {
    const r = createRef(defaultConfig,8,[...eight,team])
    const opponent = team===0 ? 2 : 0
    assert.equal(r.possession,team)
    assert.equal(r.shooter,8)
    assert.equal(r.events[0].team,team)
    assert.ok(r.active.includes(8))
    for (let i=0;i<3;i++) {
      beginInbound(r,team,8)
      callPenalty(r,{kind:'foul',victim:8,player:opponent})
      assert.ok(resolvePenalty(r,true))
    }
    assert.equal(r.personal[8],3)
    assert.deepEqual(r.freeThrow,{team,player:8})
    assert.equal(beginFreeThrow(r,opponent),false)
    assert.ok(beginFreeThrow(r,8))
    emit(r,'launch',{player:8,feet:stillFeet(0,-5.5)})
    emit(r,'release',{player:8,action:'shot',part:'hands',after:goalward})
    emit(r,'land',{player:8,feet:stillFeet(0,-8)})
    goal(r)
    assert.equal(r.score[team],1)
    assert.equal(r.score[other(team)],0)
    assert.equal(r.stats[opponent].fouls,3)
    assert.equal(r.possession,other(team))
    checkJournal(r)
  })
}

test('The visiting fifth player can intercept a home shot and lose a close make on review', () => {
  const r = createRef(defaultConfig,8,[...eight,1])
  beginInbound(r,0)
  pop(r,0)
  emit(r,'catch',{player:0,part:'hands'})
  emit(r,'release',{player:0,part:'hands',action:'shot',after:goalward})
  emit(r,'launch',{player:8,feet:stillFeet(0,2)})
  emit(r,'catch',{player:8,part:'hands',before:goalward})
  assert.equal(r.possession,1)
  assert.equal(r.mustBobble,8)
  emit(r,'release',{player:8,part:'hands',action:'bobble'})
  emit(r,'land',{player:8,feet:stillFeet(0,2)})
  assert.equal(r.stats[8].blocks,1)
  assert.equal(r.stats[8].rebounds,1)
  assert.equal(r.lines[8],2)
  emit(r,'launch',{player:8,feet:stillFeet(0,2+PRESET.liveLineTolerance/2)})
  emit(r,'catch',{player:8,part:'hands'})
  emit(r,'release',{player:8,part:'hands',action:'shot',after:goalward})
  goal(r)
  assert.deepEqual(r.score,[0,1])
  assert.ok(challenge(r,0))
  assert.deepEqual(r.score,[0,0])
  assert.equal(r.stats[8].turnovers,1)
  assert.equal(r.possession,0)
  checkJournal(r)
})

test('The Ben Rule bypasses a different reserve shooter without losing a starter or roster metadata', () => {
  const r = createRef({...defaultConfig,ben:8},7,[...eight,1])
  assert.ok(r.active.includes(7) && r.active.includes(8))
  assert.equal(r.active.filter(id=>sideOf(r,id)===1).length,2)
  assert.equal(r.phase,'inbound')
  assert.equal(r.attempt,null)
  assert.equal(r.shooter,null)
  assert.deepEqual(r.events[0].sides,r.sides)
  assert.equal(r.holder,8)
  assert.equal(r.possession,1)
  pop(r,8)
  tickRef(r,r.tick+r.clock)
  nextPeriod(r)
  assert.equal(r.period,2)
  assert.equal(r.holder,8)
  assert.equal(r.possession,1)
  checkJournal(r)
})
