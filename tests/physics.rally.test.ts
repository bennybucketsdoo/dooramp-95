import test from 'node:test'
import assert from 'node:assert/strict'
import { ballAt, openingFixture, playerAt } from '../src/fixture.ts'
import { COURT as C } from '../src/preset.ts'
import { vec } from '../src/shared.ts'
import type { Contact, Player } from '../src/shared.ts'
import { aimShot, bodyPoint, predictPlayer, solveArc, stepBall, stepPlayers } from '../src/physics/index.ts'
import type { BallOptions, Move } from '../src/physics/index.ts'

test('opening free throw leaves from black, clears the back, then crosses the whole opening once', () => {
  const { players, ball } = openingFixture()
  const shooter = players[0]
  const log: Contact[] = []
  for (let tick = 1; tick <= 170; tick++) {
    const fade: Move = { x: 0, y: -.6, pump: tick === 1, face: { x: 0, y: 1 } }
    log.push(...stepPlayers([shooter], [tick <= C.compressionTicks ? fade : undefined], tick))
    if (tick === 67) {
      assert.ok(!shooter.grounded && Math.abs(shooter.v.z) < .25)
      ball.holder = null
      ball.v = aimShot(ball.p, { velocity: shooter.v })
    }
    log.push(...stepBall(ball, [shooter], tick))
  }
  const launch = log.find(e => e.kind === 'launch')!
  const landing = log.find(e => e.kind === 'land')!
  const goals = log.filter(e => e.kind === 'goal')
  assert.equal(launch.action, 'pump')
  assert(launch.feet?.every(f => f.surface === 'mat' && f.y < -5))
  assert(landing.feet?.every(f => f.surface === 'ground' && f.y < -8.5 && f.y > -9.5))
  assert.equal(goals.length, 1)
  assert(landing.tick < goals[0].tick)
  assert.equal(goals[0].p.y, C.goalY + C.ball)
})

/** Isolate the physical rally from keyboard, AI and the referee. Contact
 * requests turn on in sequence, without relocating the free ball between hits. */
function rally(horizontal: number): Contact[] {
  const passer = playerAt(0, 0, 0), receiver = playerAt(1, 3, 1)
  const players = [passer, receiver]
  const ball = ballAt(0, .85, 3.78, passer.id)
  const log: Contact[] = []
  let bounce = false, knee = false, pass = false, header = false
  const future = (player: Player, part: 'hands' | 'head') =>
    bodyPoint({ ...player, p: predictPlayer(player, .32) }, part)
  const policy: BallOptions = {
    reaches: [
      { player: passer.id, part: 'knee' },
      { player: passer.id, part: 'hands' },
      { player: receiver.id, part: 'head' },
    ],
    respond(hit) {
      if (hit.part === 'knee' && bounce && !knee && hit.before.z < 0) {
        knee = true
        return { action: 'pop', v: solveArc(hit.p, future(passer, 'hands'), .32), lock: 17 }
      }
      if (hit.part === 'hands' && knee && !pass && !passer.grounded) {
        return { action: 'catch', grab: true }
      }
      if (hit.part === 'head' && pass && !header) {
        header = true
        return { action: 'header', v: aimShot(hit.p, { aim: { x: horizontal, y: 0 } }), lock: 19 }
      }
      return null
    },
  }
  for (let tick = 1; tick <= 365; tick++) {
    stepPlayers(players, [], tick)
    if (tick === 64 || tick === 244) {
      assert.equal(ball.holder, passer.id)
      assert(!passer.grounded)
      ball.holder = null
      ball.ignore = passer.id
      ball.ignoreUntil = tick + 16
      pass = tick === 244
      ball.v = pass ? solveArc(ball.p, future(receiver, 'head'), .32) : vec(0, 0, -10)
    }
    const contacts = stepBall(ball, players, tick, policy)
    if (contacts.some(e => e.surface === 'mat')) bounce = true
    log.push(...contacts)
  }
  return log
}

test('a descending knee pop, hand catch and hands-free teammate header score through the center', () => {
  const log = rally(0)
  assert.deepEqual(log.slice(0, 6).map(e => e.action ?? e.surface),
    ['mat', 'pop', 'catch', 'header', 'plane', 'goal'])
  const pop = log[1]
  assert(pop.before.z < 0 && pop.after.z > 0)
  assert.deepEqual(log.filter(e => e.player === 1).map(e => e.part), ['head'])
  assert(!log.some(e => e.surface === 'bar'))
  assert.equal(log.filter(e => e.kind === 'goal').length, 1)
  assert.deepEqual(log, rally(0))
})

test('the same pass aimed off center rebounds through the inbound plane without scoring', () => {
  const log = rally(.77)
  assert.deepEqual(log.slice(0, 7).map(e => e.action ?? e.surface),
    ['mat', 'pop', 'catch', 'header', 'plane', 'bar', 'plane'])
  assert(log[5].before.y > 0 && log[5].after.y < 0)
  assert.equal(log[6].kind, 'return')
  assert(!log.some(e => e.kind === 'goal'))
})
