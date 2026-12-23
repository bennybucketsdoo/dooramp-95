import test from 'node:test'
import assert from 'node:assert/strict'
import { playerAt, ballAt } from '../src/fixture.ts'
import { COURT as C, DT } from '../src/preset.ts'
import { vec } from '../src/shared.ts'
import type { Contact } from '../src/shared.ts'
import { feetAt, matHeight, PHYSICS as T, predictPlayer, stepBall, stepPlayers, timeToLand,
  timeToLaunch, zoneAt } from '../src/physics/index.ts'
import type { BallOptions } from '../src/physics/index.ts'

test('unpowered, early, and timed pumps alter lift only inside the launch window', () => {
  const jump = (press: number) => {
    const p = playerAt(0, 0, 0)
    const launches: Contact[] = []
    let lowest = 0
    for (let tick = 1; tick <= 120; tick++) {
      launches.push(...stepPlayers([p], [{ x: 0, y: 0, pump: tick === press }], tick).filter(e => e.kind === 'launch'))
      lowest = Math.min(lowest, matHeight([p], p.p.x, p.p.y))
    }
    assert(lowest < -.4)
    assert.equal(launches.length, 2)
    return launches[1].after.z
  }
  assert.equal(jump(-1), C.launch)
  assert.equal(jump(20), C.launch)
  assert.equal(jump(92), C.pump)
})

test('different touchdown times can steal one bounce without granting a permanent advantage', () => {
  const players = [playerAt(0, -1, 0), playerAt(2, 1, 0)]
  const log: Contact[] = []
  let stolenOnLanding = false
  for (let tick = 1; tick <= 120; tick++) {
    const ev = stepPlayers(players, [undefined, undefined, { x: 0, y: 0, hold: tick <= 7 }], tick)
    if (ev.some(e => e.kind === 'land' && e.player === 0)) stolenOnLanding = players[0].stolen
    log.push(...ev)
  }
  assert(log.some(e => e.kind === 'collision' && e.action === 'pump' && e.player === 0 && e.other === 2))
  const first = log.filter(e => e.kind === 'launch' && e.player === 0)
  assert(first[0].after.z < C.launch && first[1].after.z === C.launch)
  assert(log.some(e => e.kind === 'launch' && e.player === 2 && e.after.z > C.launch))
  assert(stolenOnLanding)
})

test('predictions follow isolated player physics and leave the live player untouched', () => {
  const p = playerAt(0, 1, 0)
  const move = { x: .55, y: .35 }
  assert.equal(timeToLaunch(p), C.compressionTicks * DT)
  const original = structuredClone(p), prediction = predictPlayer(p, 50*DT, move)
  assert.deepEqual(p, original)
  for (let tick = 1; tick <= 50; tick++) stepPlayers([p], [move], tick)
  assert.deepEqual(p.p, prediction)
  assert(timeToLand(p) > 0)
  assert(timeToLaunch(p) > timeToLand(p))
  assert.throws(() => predictPlayer(p, Infinity))
})

test('an ordinary run checks the rim, an intentional leap exits, and the player can walk back on', () => {
  const run = (edge: boolean) => {
    const p = playerAt(0, 0, 4.5)
    for (let i = 1; i <= 110; i++) {
      const events = stepPlayers([p], [{ x: 0, y: 1, edge }], i)
      if (events.some(e => e.kind === 'land')) break
    }
    return p
  }
  assert(run(false).feet.every(f => f.surface === 'mat'))
  const p = run(true)
  assert(p.feet.every(f => f.surface === 'ground'))
  assert.equal(timeToLaunch(p), Infinity)
  let entered = false
  for (let i = 111; i < 280; i++) {
    const events = stepPlayers([p], [{ x: 0, y: -1 }], i)
    if (events.some(e => e.kind === 'launch' && (e.surface === 'springs' || e.surface === 'mat'))) entered = true
  }
  assert(entered && p.p.y < 4.5)
})

test('lateral impulse and planted feet are resolved independently of sprite facing changes', () => {
  const a = playerAt(0, -.59, 0), b = playerAt(2, .59, 0)
  for (const p of [a, b]) {
    p.grounded = false
    p.p.z = 1
    p.v.x = p === a ? 5 : -5
  }
  const [collision] = stepPlayers([a,b], [], 7)
  assert.equal(collision.kind, 'collision')
  assert.equal(collision.part, 'torso')
  assert(b.p.x - a.p.x >= T.shoulderWidth - 1e-8)
  assert(b.v.x >= a.v.x)
  const edge = playerAt(1, C.black, 0)
  assert.deepEqual(feetAt(edge).map(f => f.surface), ['mat', 'springs'])
  edge.face = { x: 1, y: 0 }
  edge.p.x = 0
  edge.p.y = C.ring
  const feet = feetAt(edge)
  assert.deepEqual(feet.map(f => f.surface), ['ground', 'springs'])
  assert(feet[0].y > feet[1].y)
})

test('takeoff and landing within the same tick as a touch keep the original foot evidence', () => {
  const p = playerAt(0, 0, 0)
  p.grounded = false
  p.p.z = .04
  p.v = vec(0, 0, -8)
  p.feet = feetAt(p)
  const previous = [structuredClone(p)]
  const [landing] = stepPlayers([p], [], 45)
  assert(landing.sub! > .55 && landing.sub! < .65)
  const hitAt = (fraction: number) => {
    const b = ballAt(0, .85 - C.ball - .5 - fraction, 3.8)
    b.v.y = 1 / DT
    const [hit] = stepBall(b, [p], 45, { previous, reaches: [{ player: 0, part: 'hands', radius: .5 }] })
    return hit
  }
  const early = hitAt(.2), late = hitAt(.8)
  assert(early.sub! < landing.sub! && early.feet?.every(f => f.surface === 'air'))
  assert(late.sub! > landing.sub! && late.feet?.every(f => f.surface === 'mat'))
  p.compress = 1
  previous[0] = structuredClone(p)
  stepPlayers([p], [], 46)
  assert(hitAt(.5).feet?.every(f => f.surface === 'mat'))
})

test('two overlapping blocks cannot create a ping-pong of repeated touches', () => {
  const players = [playerAt(2, -.62, 0), playerAt(3, .62, 0)]
  const b = ballAt(0, .85, 3.78)
  const contacts: Contact[] = []
  const options: BallOptions = {
    reaches: players.map(p => ({ player: p.id, part: 'hands' })),
    respond: () => ({ action: 'block', lock: 19, v: vec(0, 0, 1) }),
  }
  for (let tick = 1; tick <= 19; tick++) contacts.push(...stepBall(b, players, tick, options))
  assert.deepEqual(contacts.map(e => e.player), [2, 3])
  assert.deepEqual(contacts.map(e => e.tick), [1, 1])
})

test('only the central strip between the ring and goal is a goal area', () => {
  assert.equal(zoneAt(vec(0, C.ring)), undefined)
  assert.equal(zoneAt(vec(0, C.goalY)), 'zone')
  assert.equal(zoneAt(vec(0, C.goalY+.01)), undefined)
  for(const sign of [-1,1]){
    assert.equal(zoneAt(vec(sign*(C.halfWidth-.01), 8)), 'zone')
    assert.equal(zoneAt(vec(sign*C.halfWidth, 8)), undefined)
    assert.equal(zoneAt(vec(sign*3.1, 8)), undefined)
    assert.equal(zoneAt(vec(sign*4, C.black)), undefined)
  }
})
