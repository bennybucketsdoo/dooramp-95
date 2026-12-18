import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultConfig } from '../src/fixture.ts'
import { HZ, PRESET } from '../src/preset.ts'
import { createGame } from '../src/game/flow.ts'
import { stepGame } from '../src/game/step.ts'
import { reconcile } from '../src/rules/index.ts'
import { front } from '../src/rules/state.ts'
import type { MatchConfig } from '../src/shared.ts'

/** Full-speed, unattended match on the production fixed-tick path. */
function play(seed: number, home: number, away: number, options: Partial<MatchConfig>) {
  const g = createGame({ humans: 0, seed, home, away, config: { ...defaultConfig, ...options } })
  const r = g.ref
  let events = 0, scored = false, whistle = -1, last = 0
  let pops = 0, recovered = 0, headerThrees = 0
  let pop: { team: number; tick: number } | null = null
  const actions = new Set<string>(), periods = new Set<number>()
  const cap = (r.config.mode === 'classic' ? 300 : 1_600) * HZ
  const fail = (label: string) => { throw Error(label + ' on seed ' + seed + ' at tick ' + g.tick) }
  for (let step = 1; step <= cap && r.phase !== 'final'; step++) {
    stepGame(g)
    const shot=r.shot
    if(shot?.tick===g.tick && shot.action!=='spens' && shot.line!=null && shot.launch)
      assert.ok(front(shot.launch)<=shot.line,'CPU released beyond the review line')
    if (g.tick !== step || r.clock < 0) fail('frozen tick or negative clock')
    if (step - last > HZ*15) fail('no observable action')
    if (!Number.isFinite(g.ball.p.x + g.ball.p.y + g.ball.p.z)) fail('ball lost')
    periods.add(r.period)
    for (const c of g.contacts) {
      if (c.kind !== 'touch' && c.kind !== 'catch' && c.kind !== 'release') continue
      if (c.action) actions.add(c.action)
      last = step
      if (c.action === 'pop') {
        pops++
        pop = { team: g.players[c.player!].team, tick: step }
      } else if (c.kind === 'catch' && pop) {
        if (g.players[c.player!].team === pop.team && step - pop.tick < HZ) recovered++
        pop = null
      }
    }
    while (events < r.events.length) {
      const e = r.events[events++]
      if (e.kind === 'restart' || e.kind === 'freeThrow' || e.kind === 'opening') {
        scored = false
        pop = null
        last = step
      }
      if (e.kind === 'score') {
        if (scored) fail('duplicate basket')
        if (e.value === 3 && r.review?.shot?.action === 'header') headerThrees++
        scored = true
      }
      if (e.kind === 'call') {
        if (whistle === e.tick) fail('repeated whistle')
        whistle = e.tick
      }
    }
  }
  if (r.phase !== 'final') fail('match timed out')
  assert.notEqual(r.winner, null)
  assert.equal(r.events.filter(e => e.kind === 'final').length, 1)
  const book = reconcile(r.events)
  assert.deepEqual(r.stats, book.stats)
  assert.deepEqual(r.score, book.score)
  return { r, periods, pops, recovered, actions, headerThrees }
}

test('default League plays through four two-minute quarters with live rallies for both sides', () => {
  const { r, periods, pops, recovered, actions, headerThrees } = play(1995, 0, 1, {})
  assert.deepEqual([...periods].slice(0,4), [1,2,3,4])
  assert(r.score.every(score => score > 0))
  assert(pops > 30 && recovered > pops * .5)
  const goals = r.events.filter(e => e.kind === 'score').length
  assert.ok(headerThrees * 20 < goals, 'three-point headers should be under 5% of goals in this match')
  for (const action of ['shot', 'pop', 'header', 'dropkick', 'pass', 'block', 'steal']) {
    assert(actions.has(action), 'missing action ' + action)
  }
  assert(r.stats.some(p => p.assists > 0))
})

for (const [home, away, difficulty, seed] of [[0,1,'rookie',111], [2,3,'pro',1995], [3,0,'allstar',7421], [4,0,'pro',1996]] as const) {
  test('Classic ' + difficulty + ' ends only after reaching seven with a two-point margin or a special win', () => {
    const { r } = play(seed,home,away,{ mode: 'classic', difficulty })
    assert.equal(r.clock, 0)
    assert.equal(r.period, 1)
    if (!r.stats.some(p => p.specials)) {
      assert(Math.max(...r.score) >= PRESET.classicTarget)
      assert(Math.abs(r.score[0] - r.score[1]) >= PRESET.margin)
    }
  })
}

test('a mid-play state copy reproduces CPU decisions, motion, calls, score and RNG', () => {
  const g = createGame({ humans: 0, seed: 9067, home: 2, away: 3 })
  for (let i = 0; i < 741; i++) stepGame(g)
  const copy = structuredClone(g)
  for (let i = 0; i < 3_600; i++) { stepGame(g); stepGame(copy) }
  assert.deepEqual(copy, g)
})
