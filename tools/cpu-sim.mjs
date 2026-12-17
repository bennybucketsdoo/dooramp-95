/** Seeded game simulation through the same input and referee path as the desktop build.
 * node tools/cpu-sim.mjs --mode=classic --seed=1995 --runs=8 --rotate
 * node tools/cpu-sim.mjs --trace --from=330 --ticks=1100
 */
import { createHash } from 'node:crypto'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { defaultConfig, teams } from '../src/fixture.ts'
import { createGame } from '../src/game/flow.ts'
import { stepGame } from '../src/game/step.ts'
import { HZ, PRESET } from '../src/preset.ts'
import { reconcile } from '../src/rules/state.ts'

const pos = p => [p.x, p.y, p.z].map(x => x.toFixed(1)).join(',')
const bump = (dict, key) => { dict[key] = (dict[key] ?? 0) + 1 }
const between = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const finite = p => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)
const seats = (players, fn) => [0, 1].map(team => players.filter(p => p.team === team).reduce((sum, p) => sum + fn(p), 0))

export function simulate(settings = {}) {
  const { home = 0, away = 1, seed = 1995, mode = 'league', difficulty = 'pro', trace = false,
    ticks, from = 0, quarter = defaultConfig.quarter, overtime = defaultConfig.overtime,
    benny = settings.ben != null, detail = false } = settings
  const g = createGame({ home, away, court:settings.court, humans: 0, seed, benny, config: { ...defaultConfig, quarter, overtime, mode, difficulty } })
  const r = g.ref
  const limit = ticks ?? (mode === 'league' ? HZ * (quarter*12 + overtime*8 + 120) : HZ*600)
  const counts = {}, causes = {}, shots = {}, byTeam = [{}, {}]
  const samples = [0, 0], spread = [0, 0]
  let idx = 0, lastPop, lastScore = 0, lastProgress = 0, lastWhistle = -1, lastAction = 0
  let maxDry = 0, maxRally = 0, maxSilence = 0, maxIdle = 0, scored = false, previousClock = r.clock
  let previousPeriod = r.period
  const errors = []
  const flag = what => {
    if (errors.length < 8) errors.push({ tick: g.tick, what })
  }
  const start = performance.now()
  while (g.tick < limit && r.phase !== 'final') {
    const previousTick = g.tick
    stepGame(g)
    if (g.tick === previousTick) { flag('clock did not advance'); break }
    const t = g.tick, report = trace && t >= from
    const active = r.phase === 'play' || r.phase === 'opening' || r.phase === 'inbound' || r.phase === 'freeThrow'
    if (r.clock < 0 || (r.period === previousPeriod && r.clock > previousClock)) flag('clock')
    previousClock = r.clock
    previousPeriod = r.period
    if (!finite(g.ball.p) || !finite(g.ball.v)) flag('non-finite ball')
    if (g.players.some(p => p.active && (!finite(p.p) || !finite(p.v)))) flag('non-finite player')
    if (active && !g.players.some(p => p.active && Math.hypot(p.v.x,p.v.y,p.v.z) > .03)) {
      maxIdle = Math.max(maxIdle, t - lastProgress)
    } else lastProgress = t
    if (r.phase === 'play') {
      maxRally = Math.max(maxRally, t - g.start)
      maxSilence = Math.max(maxSilence, t - lastAction)
      if (t % HZ === 0) {
        const team = r.possession
        const players = g.players.filter(p => p.active && p.team === team)
        spread[team] += between(players[0].p, players[1].p)
        samples[team]++
      }
    }
    if (maxIdle > HZ * PRESET.delaySeconds || maxSilence > HZ * (PRESET.delaySeconds + 5)) {
      flag('idle possession')
      break
    }
    for (const c of g.contacts) {
      if (c.kind === 'land' || c.kind === 'launch' || c.kind === 'collision' ||
          c.kind === 'outside' || c.kind === 'return') continue
      if (report) console.log(t, c.player ?? '-', c.kind, c.action ?? c.surface, pos(c.p),
        ...g.players.filter(p => p.active).map(p => p.id + '@' + pos(p.p)))
      if (c.player != null) {
        const team = g.players[c.player].team
        bump(counts, c.action ?? c.kind)
        bump(byTeam[team], c.action ?? c.kind)
        if (c.action === 'pass' && g.agents[c.player].mind?.action === 'fake') bump(counts, 'fake')
        if (lastPop && c.kind === 'catch') {
          if (lastPop.team !== team && t - lastPop.tick < HZ * .45) {
            bump(counts, 'popStolen')
            bump(byTeam[lastPop.team], 'popStolen')
          } else if (team === lastPop.team) bump(counts, 'popRecovered')
          lastPop = null
        }
        if (c.action === 'pop') lastPop = { team, tick: t }
        lastAction = t
      } else if (c.surface === 'bar' || c.surface === 'dome' || c.surface === 'wall') bump(counts, c.surface)
    }
    while (idx < r.events.length) {
      const e = r.events[idx++]
      if (e.kind === 'stat') continue
      if (report) console.log('  ', e.tick, e.text, 'Q' + r.period, r.score.join('-'))
      if (e.kind === 'score') {
        if (scored) flag('multiple scores on the same play')
        scored = true
        bump(shots, r.review?.shot?.action ?? e.text)
        maxDry = Math.max(maxDry, t - lastScore)
        lastScore = t
      }
      if (e.kind === 'call') {
        if (lastWhistle === e.tick) flag('repeated whistle')
        lastWhistle = e.tick
        bump(causes, e.text)
      }
      if (e.kind === 'restart' || e.kind === 'freeThrow' || e.kind === 'opening') {
        if (e.kind === 'restart') bump(counts, 'plays')
        lastPop = null
        scored = false
        lastAction = t
      }
    }
  }
  if (ticks == null && r.phase !== 'final') flag('match did not finish')
  const book = reconcile(r.events)
  if (!isDeepStrictEqual(r.score, book.score) || !isDeepStrictEqual(r.stats, book.stats)) flag('box score mismatch')
  const hash = createHash('sha256').update(JSON.stringify([r.events, g.ball, g.players, r.stats, g.rng])).digest('hex').slice(0, 16)
  const result = {
    mode, difficulty, seed, teams: g.teams.map(t => t.short), score: r.score, phase: r.phase,
    period: r.period, winner: r.winner, ticks: g.tick, hash, counts, shots, causes,
    assists: seats(g.players, p => r.stats[p.id].assists), blocks: seats(g.players, p => r.stats[p.id].blocks),
    width: spread.map((sum, team) => +(sum/Math.max(1, samples[team])).toFixed(2)),
    longest: { dry: Math.max(maxDry, g.tick - lastScore), play: maxRally, silence: maxSilence, idle: maxIdle },
    errors, elapsedMs: Math.round(performance.now() - start),
  }
  if (detail) Object.assign(result, { byTeam, stats: r.stats })
  return result
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const options = Object.fromEntries(['seed','mode','difficulty','home','away','runs','ticks','from','quarter','overtime','ben']
    .map(k => [k, { type: 'string' }]))
  for (const k of ['trace','detail','rotate','verify','benny']) options[k] = { type: 'boolean' }
  const { values: args } = parseArgs({ options })
  for (const key of ['seed','home','away','runs','ticks','from','quarter','overtime','ben']) {
    if (args[key] == null) continue
    args[key] = Number(args[key])
    if (!Number.isFinite(args[key])) throw Error('Invalid --' + key)
  }
  if (!['league','classic'].includes(args.mode ?? 'league')) throw Error('Choose --mode=league or --mode=classic')
  if (!['rookie','pro','allstar'].includes(args.difficulty ?? 'pro')) throw Error('Choose rookie, pro or allstar')
  for (const key of ['runs','quarter','overtime','ticks']) {
    if (args[key] != null && (!Number.isInteger(args[key]) || args[key] < 1)) throw Error('Use a positive integer for --' + key)
  }
  for (const key of ['home','away']) {
    if (args[key] != null && (!Number.isInteger(args[key]) || args[key] < 0 || args[key] >= teams.length)) {
      throw Error('Invalid slot for --' + key)
    }
  }
  for (let i = 0; i < (args.runs ?? 1); i++) {
    const n=teams.length
    const home = args.rotate ? i % n : args.home
    const away = args.rotate ? (home + 1 + Math.floor(i / n) % (n-1)) % n : args.away
    const settings = { ...args, home, away, seed: (args.seed ?? 1995) + i }
    const result = simulate(settings)
    if (args.verify) {
      const second = simulate({ ...settings, trace: false })
      result.reproduced = result.hash === second.hash && result.ticks === second.ticks
      if (!result.reproduced) result.errors.push({ tick: result.ticks, what: 'repeat diverged' })
    }
    console.log(JSON.stringify(result))
    if (result.errors.length) process.exitCode = 1
  }
}
