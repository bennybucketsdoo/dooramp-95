import test from 'node:test'
import assert from 'node:assert/strict'
import { ballAt, playerAt } from '../src/fixture.ts'
import { COURT as C, DT, HZ, PHYSICS as T } from '../src/preset.ts'
import { matHeight, predictPlayer, projectBall, stepBall, stepPlayers } from '../src/physics/index.ts'
import { vec } from '../src/shared.ts'
import type { Vec } from '../src/shared.ts'

const near = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a-b) < tol, `${a} vs ${b}`)
const square = (v: Vec) => v.x*v.x + v.y*v.y + v.z*v.z
const energy = (v: Vec, omega: Vec) => square(v) + (2/3)*C.ball**2*square(omega)

test('spin changes tangential rebound speed and conserves angular momentum about contact', () => {
  const speeds = [-45, -20, 0, 20, 45].map(w => {
    const b = ballAt(0,0,C.ball+.01)
    b.v = vec(8,0,-5)
    const rotation = b.omega = vec(0,w,0)
    const [impact] = stepBall(b,[],1)
    assert.equal(impact.surface,'mat')
    const { before, after } = impact
    near(after.z,-before.z*T.matRestitution)
    near(after.y,0)
    near(after.x - before.x, -(2/3)*C.ball*(b.omega.y-w))
    assert.ok(energy(after,b.omega) < energy(before,rotation))
    return after.x
  })
  assert.ok(speeds.every((v,i) => i === 0 || v > speeds[i-1]))
  assert.ok(speeds[0] < 8 && speeds.at(-1)! > 8)
})

test('a graze on brick is friction-limited and creates rotation without adding energy', () => {
  const b = ballAt(T.wallX+C.ball+.01,2,1.5)
  b.v = vec(-2,25,0)
  b.omega = vec()
  const [hit] = stepBall(b,[],1,{bricks:true})
  const { before, after } = hit
  assert.equal(hit.surface,'bricks')
  near(after.x,-T.wallRestitution*before.x)
  near(Math.hypot(after.y-before.y,after.z-before.z),T.contactFriction*(after.x-before.x))
  assert.ok(square(b.omega) > 0)
  assert.ok(energy(after,b.omega) < square(before))
})

test('ball rotation advances at the angular velocity in flight, leaving the aim solver exact', () => {
  const b = ballAt(.2,-1,3)
  b.v = vec(-2,8,6)
  b.omega = vec(3,-4,0)
  const expected = projectBall(b,.5)
  for (let tick=1; tick<=HZ/2; tick++) assert.deepEqual(stepBall(b,[],tick),[])
  near(b.spin,2.5)
  near(b.p.x,expected.x)
  near(b.p.y,expected.y)
  near(b.p.z,expected.z)
  assert.deepEqual(b.omega,vec(3,-4,0))
})

test('a glancing redirect applies torque, a catch stops rotation and a new release seeds fresh spin', () => {
  const p = playerAt(0,0,0)
  const b = ballAt(-C.ball-.5-.04,0,3)
  b.v = vec(12,0,0)
  b.omega = vec()
  const reaches = [{player:0,part:'hands' as const,offset:vec(0,0,3),radius:.5}]
  const [hit] = stepBall(b,[p],1,{reaches,respond:()=>({action:'tip',v:vec(0,10,0)})})
  assert.equal(hit.kind,'touch')
  assert.ok(b.omega.z > 0)
  const caught = ballAt(-C.ball-.5-.04,0,3)
  caught.v = vec(12,0,0)
  caught.omega = b.omega
  const [grab] = stepBall(caught,[p],1,{reaches,respond:()=>({action:'catch',grab:true})})
  assert.equal(grab.kind,'catch')
  assert.equal(caught.holder,0)
  const stoppedSpin = caught.omega
  assert.equal(stoppedSpin,undefined)
  caught.holder = null
  caught.v = vec(5,0,1)
  stepBall(caught,[p],2)
  near(caught.omega.y,5*T.releaseRoll/C.ball)
})

test('a rolling ball loses slip, rolls farther on fabric than grass and stops without reversing', () => {
  function roll(x: number) {
    const b = ballAt(x,0,C.ball)
    b.v = vec(0,3,0)
    b.omega = vec()
    let noSlip = false
    for (let tick=1; tick<=2*HZ; tick++) {
      const speed = b.v.y
      assert.deepEqual(stepBall(b,[],tick),[])
      assert.ok(b.v.y <= speed && b.v.y >= 0)
      if (b.v.y > 0 && Math.abs(b.v.y + C.ball*b.omega.x) < 1e-8) noSlip = true
    }
    assert.ok(noSlip)
    near(square(b.v),0)
    near(square(b.omega),0)
    return b.p.y
  }
  assert.ok(roll(0) > roll(8))
})

test('a falling bed detaches from a loose ball and the final rising stroke lifts it exactly once', () => {
  const p = playerAt(0,0,0)
  p.compress = 1
  p.p.z = -.08
  const b = ballAt(0,0,C.ball)
  assert.deepEqual(stepBall(b,[p],1,{previous:[playerAt(0,0,0)]}),[])
  near(b.p.z,C.ball-.5*C.gravity*DT*DT)
  near(b.v.z,-C.gravity*DT)
  const previous = [structuredClone(p)]
  const resting = ballAt(0,0,C.ball+matHeight(previous,0,0))
  const [launch] = stepPlayers([p],[],2)
  assert.equal(launch.kind,'launch')
  const hits = stepBall(resting,[p],2,{previous})
  assert.equal(hits.length,1)
  assert.equal(hits[0].surface,'mat')
  assert.ok(resting.p.z >= C.ball)
  assert.ok(resting.v.z > 0)
})

function jumper(impactSpeed: number) {
  const p = playerAt(0,0,0)
  p.p.z = .001
  p.v.z = -impactSpeed
  p.grounded = false
  const [land] = stepPlayers([p],[],0)
  assert.equal(land.kind,'land')
  near(land.after.z,land.before.z)
  return p
}

test('landing speed controls compression depth while the recovery window stays fixed', () => {
  const depths = [2,7,14].map(speed => {
    const p = jumper(speed)
    let maxDepth = 0
    for (let tick=1; tick<=C.compressionTicks; tick++) {
      const contacts = stepPlayers([p],[],tick)
      if (tick < C.compressionTicks) {
        assert.equal(contacts.length,0)
        assert.ok(p.p.z < 0)
        near(p.feet[0].z,p.p.z)
        near(p.p.z,matHeight([p],0,0))
      } else {
        assert.equal(contacts[0].kind,'launch')
        near(p.v.z,C.launch)
        near(p.p.z,0)
        near(p.impactSpeed!,0)
      }
      maxDepth = Math.max(maxDepth,-p.p.z)
    }
    return maxDepth
  })
  assert.ok(depths[0] < depths[1] && depths[1] < depths[2])
})

test('pressing pump during compression keeps both feet on a continuous stroke until launch', () => {
  for (const pump of [4,8,14]) {
    const p = jumper(11)
    for (let tick=1; tick<=C.compressionTicks; tick++) {
      const before = p.p.z, vz = p.v.z
      stepPlayers([p],[{x:0,y:0,pump:pump===tick}],tick)
      near(p.p.z-before,(p.v.z+vz)*.5*DT,.002)
      near(p.feet[0].z,p.p.z)
      near(p.feet[1].z,p.p.z)
    }
    near(p.v.z,C.pump)
    assert.equal(p.launchTick,C.compressionTicks)
  }
})

function airborne(id: number, x: number, vx: number, vy = 0) {
  const p = playerAt(id,x,0)
  p.grounded = false
  p.p.z = 1
  p.v = vec(vx,vy,0)
  return p
}

test('shoulder contact reduces lateral slip and conserves momentum for a glancing pair', () => {
  const a = airborne(0,-.59,4,3), b = airborne(1,.59,-4,-3)
  const [hit] = stepPlayers([a,b],[],1)
  assert.equal(hit.kind,'collision')
  const nx = (b.p.x-a.p.x)/T.shoulderWidth, ny = (b.p.y-a.p.y)/T.shoulderWidth
  near(Math.hypot(nx,ny),1)
  near(a.v.x+b.v.x,0)
  near(a.v.y+b.v.y,0)
  const tangent = (v: Vec) => nx*v.y-ny*v.x
  const normal = (v: Vec) => nx*v.x+ny*v.y
  const drag = tangent(hit.before)-tangent(hit.after)
  assert.ok(drag > 0 && drag < tangent(hit.before))
  near(drag,T.shoulderFriction*(normal(hit.before)-normal(hit.after)))
  near(normal(hit.after),-T.shoulderRestitution*normal(hit.before))
})

test('crowded shoulders separate on the same tick without duplicate collision calls', () => {
  const players = [airborne(0,-.7,2.8),airborne(1,0,0),airborne(2,.7,-2.8)]
  const pairs = stepPlayers(players,[],1).map(hit=>[hit.player,hit.other].sort())
  assert.deepEqual(pairs,[[0,1],[1,2]])
  for (let i=1; i<players.length; i++)
    assert.ok(players[i].p.x - players[i-1].p.x >= T.shoulderWidth-.003)
})

test('a planted player keeps their stance when bumped, including coincident centers', () => {
  const fixed = playerAt(0,0,0)
  const incoming = airborne(1,0,0,5)
  incoming.p.y = -incoming.v.y*(1-T.airDrag*DT)*DT
  const [hit] = stepPlayers([fixed,incoming],[{x:0,y:0,hold:true}],1)
  assert.equal(hit.player,1)
  assert.deepEqual(fixed.p,vec())
  assert.deepEqual(fixed.v,vec())
  near(incoming.p.x,0)
  near(incoming.p.y,-T.shoulderWidth)
  assert.ok(incoming.v.y < 0)
})

test('fatigue eases horizontal acceleration and speed below 45 energy while preserving jump timing and lift', () => {
  const move = { x:0, y:1, edge:true }
  for (const [reserve,factor] of [[100,1],[45,1],[22.5,.95],[0,.9]]) {
    const yard = playerAt(0,8,0), air = airborne(0,0,0), mat = playerAt(0,0,0)
    yard.energy = air.energy = mat.energy = reserve
    stepPlayers([air],[move],1)
    near(air.v.y,T.airAcceleration*DT*factor)
    stepPlayers([yard],[move],1)
    near(yard.v.y,T.yardAcceleration*DT*factor)
    for (let t=2; t<=24; t++) stepPlayers([yard],[move],t)
    near(yard.v.y,T.yardSpeed*factor)
    const forecast = predictPlayer(mat,(C.compressionTicks+1)*DT,move)
    for (let t=1; t<=C.compressionTicks; t++) stepPlayers([mat],[move],t)
    near(mat.v.y,T.matSpeed*factor)
    near(mat.v.z,C.launch)
    stepPlayers([mat],[move],C.compressionTicks+1)
    assert.deepEqual(mat.p,forecast)
  }
})
