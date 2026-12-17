import test from 'node:test'
import assert from 'node:assert/strict'
import { ballAt, playerAt } from '../src/fixture.ts'
import { COURT as C, DT } from '../src/preset.ts'
import { vec } from '../src/shared.ts'
import type { Ball, Contact, Vec } from '../src/shared.ts'
import { aimShot, bodyPoint, domeBars, goalBars, inOpening,
  projectBall, solveArc, stepBall, surfaceAt } from '../src/physics/index.ts'
import type { BallOptions } from '../src/physics/index.ts'

const close = (a: number, b: number, tolerance = 1e-7) =>
  assert(Math.abs(a - b) < tolerance, 'expected ' + a + ' to be near ' + b)
function flight(p: Vec, v: Vec) {
  const b = ballAt(p.x, p.y, p.z)
  b.v = v
  return b
}
function run(b: Ball, ticks: number): Contact[] {
  const out: Contact[] = []
  for (let tick = 1; tick <= ticks; tick++) out.push(...stepBall(b, [], tick))
  return out
}

test('mat, springs, ring and yard are physically different contacts', () => {
  const velocities: number[] = []
  for (const [x, name] of [[C.black, 'mat'], [C.springs, 'springs'], [C.ring, 'ring'], [7.01, 'ground']] as const) {
    assert.equal(surfaceAt(x, 0), name)
    const [impact] = run(flight(vec(x, 0, .34), vec(0, 0, -8)), 1)
    assert.equal(impact.surface, name)
    assert(impact.before.z < 0 && impact.after.z > 0)
    close(impact.p.z, C.ball)
    velocities.push(impact.after.z)
  }
  assert.equal(new Set(velocities).size, 4)
})

test('resting balls stop bouncing and do not emit repeat floor impacts', () => {
  const b = flight(vec(8, 1, 1), vec())
  const early = run(b, 200)
  assert(early.length > 0 && early.length < 9)
  close(b.p.z, C.ball)
  close(b.v.z, 0)
  assert.deepEqual(run(b, 120), [])
})

test('a fast ball can cross the inbound plane twice in one tick, in order', () => {
  const b = flight(vec(-8, 0, 2), vec(2400, 0, 0))
  const events = run(b, 1)
  assert.deepEqual(events.map(e => e.kind), ['return', 'outside'])
  assert(events[0].sub! < events[1].sub!)
  close(events[0].p.x, -C.ring)
  close(events[1].p.x, C.ring)
})

test('the front aperture is a triangle and has no duplicate dome rods', () => {
  assert.equal(goalBars.length, 3)
  const edges = [...goalBars, ...domeBars].map(({ a, b }) =>
    [JSON.stringify(a), JSON.stringify(b)].sort().join('|'))
  assert.equal(edges.length, new Set(edges).size)
  assert(inOpening({ x: 0, z: 1.8 }))
  assert(!inOpening({ x: 1, z: .8 }))
  assert(!inOpening({ x: 0, z: C.top }))
  assert(!inOpening({ x: 0, z: C.tip }))
})

test('an aperture entry is pending until the last point of the sphere clears', () => {
  const b = flight(vec(0, 10.8, 1.75), vec(0, 30, 0))
  assert.deepEqual(run(b, 2), [])
  assert(b.crossing)
  assert(b.p.y > C.goalY && b.p.y < C.goalY + C.ball)
  const events = run(b, 3)
  assert.equal(events.length, 1)
  assert.equal(events[0].kind, 'goal')
  close(events[0].p.y, C.goalY + C.ball)
  assert(!b.crossing)
})

test('a half-entry that rattles out, a reverse flight, and a back-side clip cannot score', () => {
  const b = flight(vec(0, 10.8, 1.75), vec(0, 30, 0))
  run(b, 1)
  assert(b.crossing)
  b.v.y *= -1
  assert.deepEqual(run(b, 5), [])
  assert(!b.crossing)
  for (const shot of [flight(vec(0, 11.8, 1.75), vec(0, -120, 0)),
    flight(vec(0, 11.2, 1.75), vec(0, 120, 0))]) {
    assert(!run(shot, 4).some(e => e.kind === 'goal'))
  }
})

test('continuous capsules reject a fast crossbar hit and a vertical dome strike', () => {
  const [bar] = run(flight(vec(0, 9, C.top), vec(0, 600, 0)), 1)
  assert.equal(bar.surface, 'bar')
  assert(bar.after.y < 0 && bar.before.y > 0)
  close(bar.p.y, C.goalY - C.ball - C.bar, 1e-6)
  const [dome] = run(flight(vec(0, C.domeY, 8), vec(0, 0, -600)), 1)
  assert.equal(dome.surface, 'dome')
  assert(dome.after.z > 0)
})

test('a sub-millimeter top-bar graze deflects while a clear pass continues unaltered', () => {
  // Apex lies in the goal plane midway between ticks. A linear chord
  // approximation would miss the second ball touching the crossbar.
  const near = (dz: number) => {
    const peak = C.top - C.ball - C.bar + dz
    const z = peak - .5 * C.gravity * (DT/2)**2
    return run(flight(vec(0, C.goalY - .3, z), vec(0, .6/DT, C.gravity*DT/2)), 2)
  }
  assert.deepEqual(near(-.0001).map(e => e.surface), ['goal'])
  const events = near(.0001)
  assert.deepEqual(events.map(e => e.surface), ['bar', 'goal'])
  assert(events[0].after.z < events[0].before.z)
  assert(events[0].tick <= events[1].tick)
})

test('an angled edge graze may deflect into the goal, a square strike rebounds out', () => {
  const glancing = run(flight(vec(.9, 10, 1.75), vec(0, 50, 0)), 7)
  assert.deepEqual(glancing.map(e => e.surface), ['bar', 'goal'])
  assert(glancing[0].after.x < 0 && glancing[0].after.y > 0)
  const direct = run(flight(vec(1.4, 10, 1.75), vec(0, 50, 0)), 7)
  assert.deepEqual(direct.map(e => e.surface), ['bar'])
  assert(direct[0].after.y < 0)
})

test('low passes leaving either sideline fly freely until they hit the ground', () => {
  for (const dir of [-1,1]) {
    const b = flight(vec(0,4,1),vec(dir*45,0,0))
    const events = run(b,26)
    assert.deepEqual(events.map(e => e.kind), ['outside','bounce'])
    const landing = events[1]
    assert.equal(landing.surface,'ground')
    close(landing.p.x,dir*45*Math.sqrt(2*(1-C.ball)/C.gravity))
    close(landing.before.x,dir*45)
    assert.ok(landing.after.x*dir>0)
  }
})

test('a moving body can intercept between frames even when both endpoints are clear', () => {
  const prev = playerAt(2, -3, 0), blocker = playerAt(2, 3, 0)
  const b = ballAt(0, .23, 5.15)
  const [hit] = stepBall(b, [blocker], 12, {
    previous: [prev], reaches: [{ player: 2, part: 'head', action: 'block' }],
    respond: () => ({ action: 'block', v: vec(5, -6, 8), intentional: true }),
  })
  assert.equal(hit.kind, 'touch')
  assert.equal(hit.player, 2)
  assert.equal(hit.action, 'block')
  assert(hit.sub! > .3 && hit.sub! < .5)
  assert(hit.before.z < 0 && hit.after.z > 0)
  assert.equal(b.holder, null)
})

test('an active hand catches, an ignored former owner cannot, and a passive body only deflects', () => {
  const p = playerAt(0, 0, 0)
  const b = ballAt(0, .85, 3.78)
  const grab: BallOptions = {
    reaches: [{ player: 0, part: 'hands' }], respond: () => ({ action: 'catch', grab: true }),
  }
  b.ignore = 0
  b.ignoreUntil = 2
  assert.deepEqual(stepBall(b, [p], 1, grab), [])
  assert.equal(b.holder, null)
  const [e] = stepBall(b, [p], 2, grab)
  assert.equal(e.kind, 'catch')
  assert.equal(b.holder, p.id)
  assert.deepEqual(b.p, bodyPoint(p, 'hands'))
  p.p.x = 2
  stepBall(b, [p], 3)
  assert.deepEqual(b.p, bodyPoint(p, 'hands'))
  const pass = flight(vec(2, -2, 3.89), vec(0, 600, 0))
  const [body] = stepBall(pass, [p], 4, { passive: true })
  assert.equal(body.part, 'torso')
  assert.equal(body.intentional, false)
  assert.equal(pass.holder, null)
  assert(pass.v.y < 0)
})

test('a declined reach cannot hide a second defender on the same trajectory', () => {
  const players = [playerAt(0, 0, 0), playerAt(2, 0, 2)]
  const b = flight(vec(0, -2, 3.8), vec(0, 720, 0))
  const seen: number[] = []
  const e = stepBall(b, players, 1, {
    reaches: [{ player: 2, part: 'hands' }, { player: 0, part: 'hands' }],
    respond(hit) {
      seen.push(hit.player.id)
      return hit.player.id === 0 ? null : { action: 'steal', grab: true }
    },
  })
  assert.deepEqual(seen, [0, 2])
  assert.equal(e.length, 1)
  assert.equal(b.holder, 2)
})

test('ballistic solver inverts free flight and limited assistance cannot add speed', () => {
  const from = vec(-2, -2, 5.8), to = vec(3, 1.5, 4.9), duration = .35
  const p = projectBall({ p: from, v: solveArc(from, to, duration) }, duration)
  close(p.x, to.x)
  close(p.y, to.y)
  close(p.z, to.z)
  assert.throws(() => solveArc(from, to, 0))
  const raw = aimShot(from, { velocity: vec(-5, 0, 7), timing: -1 })
  const helped = aimShot(from, { velocity: vec(-5, 0, 7), timing: -1, assist: 2 })
  const norm = (v: Vec) => Math.hypot(v.x, v.y, v.z)
  close(norm(raw), norm(helped))
  const angle = Math.acos((raw.x*helped.x + raw.y*helped.y + raw.z*helped.z) / (norm(raw) * norm(helped)))
  close(angle, 2 * Math.PI / 180)
  assert(aimShot(from, { timing: -1 }).z > aimShot(from, { timing: 1 }).z)
})
