import { COURT as C, DT, TIMING } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Ball, Contact, Feet, Player, SurfaceTag, Vec } from '../shared.ts'
import type { BallOptions, Hit, Reach, Response } from './api.ts'
import { bodyPoint, domeBars, goalBars, inOpening, reachRadii, surfaceAt, zoneAt } from './geometry.ts'
import { PHYSICS as T } from './settings.ts'
import { sweepSegment } from './sweep.ts'
import { sweepWalls } from './walls.ts'
import { timeToLand } from './motion.ts'

const origin = vec()
const up = vec(0, 0, 1)
const allBars = [...goalBars, ...domeBars]
const add = (a: Vec, b: Vec) => vec(a.x + b.x, a.y + b.y, a.z + b.z)
const sub = (a: Vec, b: Vec) => vec(a.x - b.x, a.y - b.y, a.z - b.z)
const mul = (a: Vec, n: number) => vec(a.x*n, a.y*n, a.z*n)
const dot = (a: Vec, b: Vec) => a.x*b.x + a.y*b.y + a.z*b.z
const cross = (a: Vec, b: Vec) => vec(a.y*b.z - a.z*b.y, a.z*b.x - a.x*b.z, a.x*b.y - a.y*b.x)
const length = (a: Vec) => Math.hypot(a.x, a.y, a.z)
const copyFeet = (feet: Feet): Feet => [{ ...feet[0] }, { ...feet[1] }]

interface Region {
  player: Player
  request: Reach
  start: Vec
  end: Vec
  radius: number
  passive: boolean
  skip: boolean
}
interface Impact {
  fraction: number
  normal: Vec
  tag?: SurfaceTag
  region?: Region
  surfaceV?: number
}

/** Depression of the black fabric relative to the ring. Nearby stationary
 * feet don't displace the surface until compression begins. */
export function matHeight(players: readonly Player[], x: number, y: number, subTick = 1,
  previous?: readonly Player[]): number {
  const d2 = x*x + y*y
  if (d2 > C.black*C.black) return 0
  // Use actual stroke endpoints when available, including the final tick
  // when the jumper has already left the bed and compress is zero.
  if (previous && subTick < 1) {
    const from = matHeight(previous,x,y)
    return subTick === 0 ? from : from + (matHeight(players,x,y)-from)*subTick
  }
  let z = 0
  for (const p of players) {
    if (!p.active || !p.compress) continue
    const r2 = (p.p.x - x)**2 + (p.p.y - y)**2
    if (r2 >= 9) continue
    const height = Math.min(0, p.p.z - p.v.z * DT * (1 - subTick))
    z += height * (1 - r2/9)**2
  }
  const edge = Math.min(1, (C.black*C.black - d2) / C.black)
  return Math.max(-.68, z * edge)
}

function bodyRegions(players: Player[], options: BallOptions): Region[] {
  const list: Region[] = []
  function region(player: Player, request: Reach, passive: boolean) {
    const { part, offset, radius = reachRadii[part] } = request
    const anchor = (p: Player) => offset ? add(p.p, offset) : bodyPoint(p, part)
    const end = anchor(player)
    const prev = options.previous?.find(p => p.active && p.id === player.id)
    const delta = player.compress ? vec(0, 0, player.v.z * DT) : mul(player.v, DT)
    const start = prev ? anchor(prev) : sub(end, delta)
    list.push({ player, request, start, end, radius: radius + C.ball, passive, skip: false })
  }
  for (const reach of options.reaches ?? []) {
    const p = players.find(p => p.active && p.id === reach.player)
    if (p) region(p, reach, false)
  }
  if (options.passive) for (const p of players) if (p.active) {
    // The passive silhouette is tighter than an intentional reach.
    region(p, { player: p.id, part: 'head', offset: vec(0, 0, 5.12), radius: .35 }, true)
    region(p, { player: p.id, part: 'torso', offset: vec(0, 0, 3.89), radius: .62 }, true)
    region(p, { player: p.id, part: 'torso', offset: vec(0, 0, 2.68), radius: .55 }, true)
    region(p, { player: p.id, part: 'legs', offset: vec(0, 0, 1.42), radius: .38 }, true)
    region(p, { player: p.id, part: 'foot', offset: vec(0, 0, .42), radius: .35 }, true)
  }
  return list
}

/** Exact airborne trajectory over a substep with endpoints a,b. */
function point(a: Vec, b: Vec, t: number, lift: number): Vec {
  return vec(a.x + t*(b.x - a.x), a.y + t*(b.y - a.y), a.z + t*(b.z - a.z + lift*(1 - t)))
}

function earliest(ball: Ball, players: Player[], tick: number, regions: Region[],
  start: number, end: Vec, lift: number, resting: boolean, {previous,court}: BallOptions): Impact | null {
  const p = ball.p
  let hit: Impact | null = null
  const take = (next: Impact) => {
    if (next.fraction >= 0 && next.fraction <= 1 && (!hit || next.fraction < hit.fraction)) hit = next
  }
  if (!resting && Math.min(p.z, end.z) <= C.ball + 1e-8) {
    const old = matHeight(players, p.x, p.y, start, previous), next = matHeight(players, end.x, end.y)
    const floorV = (next - old) / (DT * (1 - start))
    // Relative height is a parabola over the locally moving surface.
    const gap = Math.max(0, p.z - C.ball - old)
    const relative = ball.v.z - floorV
    const t = (relative + Math.sqrt(relative*relative + 2*C.gravity*gap)) / C.gravity
    const fraction = t / (DT * (1 - start))
    if (fraction <= 1 + 1e-9) {
      const at = point(p, end, fraction, lift)
      take({ fraction: Math.min(fraction, 1), normal: up, tag: surfaceAt(at.x, at.y), surfaceV: floorV })
    }
  }
  if (Math.max(p.y, end.y) >= C.goalY - C.bar - C.ball) {
    for (const bar of allBars) {
      const strike = sweepSegment(p, end, bar.a, bar.b, bar.r + C.ball, lift)
      if (strike) take({ ...strike, tag: bar.tag })
    }
  }
  if (court) {
    const wall = sweepWalls(court,p,end,lift)
    if (wall) take({ ...wall, tag:'wall' })
  }
  for (const region of regions) {
    const id = region.player.id
    if (region.skip || (ball.ignore === id && tick < ball.ignoreUntil) ||
      tick < (ball.locks?.[id] ?? 0)) continue
    const center = point(region.start, region.end, start, 0)
    const strike = sweepSegment(sub(p, center), sub(end, region.end), origin, origin,
      region.radius, lift, !region.passive)
    if (strike) take({ ...strike, region })
  }
  return hit
}

/** Report cylinder and goal crossings only along the part of the path actually
 * traversed, before the earliest collision. Don't count the leading hemisphere. */
function crossings(ball: Ball, end: Vec, endV: Vec, tick: number, start: number, stop: number,
  lift: number, out: Contact[]) {
  const p = ball.p, dx = end.x - p.x, dy = end.y - p.y
  const report = (kind: 'outside' | 'return' | 'goal', fraction: number) => {
    const before = point(ball.v, endV, fraction, 0)
    out.push({ kind, tick, sub: start + fraction * (stop - start),
      surface: kind === 'goal' ? 'goal' : 'plane', p: point(p, end, fraction, lift),
      before, after: { ...before } })
  }
  const a = dx*dx + dy*dy, b = p.x*dx + p.y*dy, c = p.x*p.x + p.y*p.y - C.ring*C.ring
  const d = b*b - a*c
  if (d > 0 && a > 1e-16) {
    const inward = (-b - Math.sqrt(d)) / a, outward = (-b + Math.sqrt(d)) / a
    if (inward > 0 && inward <= 1) report('return', inward)
    if (outward >= 0 && outward < 1) report('outside', outward)
  }
  if (ball.holder !== null) {
    ball.crossing = false
    return
  }
  if (p.y < C.goalY && end.y >= C.goalY) {
    ball.crossing = inOpening(point(p, end, (C.goalY - p.y) / dy, lift))
  } else if (end.y < C.goalY) ball.crossing = false
  const finish = C.goalY + C.ball
  if (ball.crossing && p.y < finish && end.y >= finish) {
    report('goal', (finish - p.y) / dy)
    ball.crossing = false
  }
}

// Thin hollow sphere, I = 2/3 mR². All impulses below are per unit mass.
const inertia = 2/3
const noSlip = inertia / (1 + inertia)
function torque(ball: Ball, normal: Vec, impulse: Vec, fraction = 1) {
  // The lever arm points from the center to the surface, opposite the normal.
  ball.omega = sub(ball.omega ?? origin, mul(cross(normal,impulse), fraction/(inertia*C.ball)))
}

/** Exchange translational and angular momentum at the actual point of
 * contact. Bound friction by normal impulse so a graze cannot stop the ball. */
function friction(ball: Ball, normal: Vec, relative: Vec, load: number, grip: number): Vec {
  const tangent = sub(relative,mul(normal,dot(relative,normal)))
  const slip = add(tangent,mul(cross(normal,ball.omega ?? origin),C.ball))
  const speed = length(slip)
  if (!speed || load <= 0) return origin
  const impulse = mul(slip,-Math.min(grip,noSlip,T.contactFriction*load/speed))
  torque(ball,normal,impulse)
  return impulse
}

function reflect(ball: Ball, normal: Vec, restitution: number, grip: number, surface = origin) {
  const relative = sub(ball.v,surface)
  const load = Math.max(0,-dot(relative,normal)) * (1 + restitution)
  ball.v = add(ball.v, add(mul(normal,load),friction(ball,normal,relative,load,grip)))
}

function roll(ball: Ball, velocity: Vec, seconds: number, grass: boolean): Vec {
  const load = C.gravity * seconds
  const v = add(velocity,friction(ball,up,velocity,load,noSlip))
  const omega = ball.omega ?? origin
  // Once rolling, both speeds decay together so friction cannot reverse
  // the direction of a slow ball or leave the panels spinning in place.
  const speed = Math.max(length(v),C.ball*length(omega))
  const drag = load * (grass ? T.grassRoll : T.fabricRoll)
  const scale = speed > drag ? 1 - drag/speed : 0
  ball.omega = mul(omega,scale)
  return mul(v,scale)
}

function bounce(ball: Ball, impact: Impact, players: Player[], time: number, previous?: readonly Player[]) {
  const tag = impact.tag
  if (tag === 'bar' || tag === 'dome' || tag === 'wall') {
    reflect(ball, impact.normal, tag === 'wall' ? T.wallRestitution : T.barRestitution, T.hardGrip)
    ball.p = add(ball.p, mul(impact.normal, 1e-6))
    return
  }
  const rise = impact.surfaceV ?? 0
  const surface = Math.max(-T.maxRecoil, Math.min(T.maxRecoil, rise * T.matRecoil))
  const gain = tag === 'mat' ? T.matRestitution : tag === 'springs' ? T.springRestitution :
    tag === 'ring' ? T.ringRestitution : T.groundRestitution
  const grip = tag === 'ground' ? T.grassGrip : tag === 'ring' ? T.hardGrip : T.fabricGrip
  reflect(ball, up, gain, grip, vec(0,0,surface))
  // Allow enough separation to clear the rising fabric for this substep.
  // Otherwise the same impact could be counted repeatedly at fraction zero.
  if (rise > T.minBounce) ball.v.z = Math.max(ball.v.z,rise + C.gravity*DT*(1-time))
  else if (ball.v.z < T.minBounce) ball.v.z = 0
  ball.p.z = C.ball + matHeight(players, ball.p.x, ball.p.y, time, previous)
}

function footEvidence(player: Player, previous: Player | undefined, time: number) {
  if (!previous || time >= 1) return { feet: copyFeet(player.feet), launch: copyFeet(player.launch) }
  // Takeoff occurs at the end of its tick. Landing occurs at the exact
  // intersection with z=0, which may be before or after the ball contact.
  const previousStance = previous.grounded && !player.grounded
  const landing = !previous.grounded && player.grounded ? timeToLand(previous) / DT : 1
  if (time >= landing) return { feet: copyFeet(player.feet), launch: copyFeet(player.launch) }
  const planted = previous.grounded
  const feet = copyFeet(previousStance ? previous.feet : player.feet)
  for (const i of [0, 1]) {
    const end = previousStance ? player.launch[i] : player.feet[i]
    const location = point(previous.feet[i], end, time / landing, 0)
    const surface = planted ? surfaceAt(location.x, location.y) : 'air'
    feet[i] = { ...location, surface }
  }
  return { feet, launch: copyFeet(previousStance ? previous.launch : player.launch) }
}

function resolveBody(ball: Ball, region: Region, impact: Impact, options: BallOptions,
  tick: number, time: number, out: Contact[]) {
  const { player, request, passive } = region
  const hit: Hit = { player, passive, part: request.part, action: request.action,
    before: { ...ball.v }, p: { ...ball.p }, normal: impact.normal, sub: time }
  const answer: Response | null = options.respond ? options.respond(hit) :
    { action: request.action ?? 'deflect' }
  region.skip = true
  if (!answer) return
  if (answer.grab) {
    ball.holder = player.id
    ball.omega = undefined
    ball.crossing = false
    ball.v = { ...player.v }
    const anchor=bodyPoint(player, answer.action === 'clamp' ? 'legs' : 'hands')
    if(answer.action==='clamp' && hit.p.z<=1.2){
      // Keep the contact at ankle height until both legs lift the ball.
      ball.scoop={tick,offset:sub(hit.p,anchor)}
    }else{
      delete ball.scoop
      ball.p=anchor
    }
  } else if (answer.v) {
    torque(ball,impact.normal,sub(answer.v,ball.v),T.redirectTorque)
    ball.v = { ...answer.v }
  } else {
    reflect(ball, impact.normal, T.bodyRestitution, T.hardGrip, player.v)
    ball.p = add(ball.p, mul(impact.normal, 1e-6))
  }
  const locks = ball.locks ??= []
  if (ball.ignore != null && ball.ignoreUntil > tick) locks[ball.ignore] = ball.ignoreUntil
  ball.ignore = player.id
  ball.ignoreUntil = tick + (answer.lock ?? 6)
  locks[player.id] = ball.ignoreUntil
  out.push({ kind: answer.grab ? 'catch' : 'touch', tick, sub: time, player: player.id, part: request.part,
    intentional: answer.intentional ?? !passive, p: hit.p, before: hit.before, after: { ...ball.v },
    action: answer.action, surface: zoneAt(hit.p),
    ...footEvidence(player, options.previous?.find(p => p.id === player.id), time) })
}

/** Advance the authoritative ball exactly one fixed tick. Events are returned in
 * time order, including simultaneous release/obstruction and multiple impacts. */
export function stepBall(ball: Ball, players: Player[], tick: number, options: BallOptions = {}): Contact[] {
  const out: Contact[] = []
  if (ball.holder !== null) {
    const player = players.find(p => p.active && p.id === ball.holder)
    if (player) {
      let anchor = bodyPoint(player, ball.setupFoot ? 'foot' : player.pose === 'clamp' ? 'legs' : 'hands')
      if(ball.headerLift!=null){
        // Present the ball in front with both hands, then draw it back to
        // the brow. Use the same anchor for physics, steals and rendering.
        const lift=Math.min(1,ball.headerLift),nod=Math.max(0,ball.headerLift-1)
        const forward=.85+.61*lift-.16*nod,side=.25*lift
        const {p,face}=player
        anchor=vec(p.x+forward*face.x+side*face.y,p.y+forward*face.y-side*face.x,
          p.z+3.78+.82*lift+.13*nod)
      }else if(ball.rackArm!=null){
        // He gathers behind the throwing shoulder, then whips the ball
        // over his head. The free flight starts at this same world point.
        const load=Math.min(1,ball.rackArm),swing=Math.max(0,ball.rackArm-1)
        const forward=.85-2.31*load+2.77*swing,lateral=load*(.22+.04*swing)
        const {p,face}=player
        anchor=vec(p.x+forward*face.x+face.y*lateral,p.y+forward*face.y-face.x*lateral,
          p.z+3.78+2.14*load+.55*Math.sin(swing*Math.PI)-.35*swing)
      }
      if(ball.groundSet!=null){
        const foot=bodyPoint(player,'foot')
        if(ball.groundSpot)Object.assign(foot,ball.groundSpot)
        foot.z=C.ball+matHeight(players,foot.x,foot.y)
        anchor=add(anchor,mul(sub(foot,anchor),ball.groundSet))
      }
      if(ball.scoop){
        const t=Math.min(1,(tick-ball.scoop.tick)/(ball.scoop.duration??TIMING.scoopTicks))
        anchor=add(anchor,mul(ball.scoop.offset,1-t*t*(3-2*t)))
        if(t===1)delete ball.scoop
      }
      crossings(ball, anchor, player.v, tick, 0, 1, 0, out)
      ball.p = anchor
      ball.v = ball.groundSet===1?vec():{ ...player.v }
      ball.omega = undefined
      return out
    }
    ball.holder = null
  }
  // A new release gets modest forward rotation. Explicit backspin, sidespin
  // and angular momentum from prior contacts persist through free flight.
  ball.omega ??= mul(cross(up,ball.v),T.releaseRoll/C.ball)
  const regions = bodyRegions(players, options)
  let start = 0
  // A finite allowance for every declined contact plus multiple elastic impacts
  // avoids runaway loops if two bodies press a ball into a bar.
  for (let i = 0; i < 12 + regions.length && start < 1 - 1e-10 && ball.holder === null; i++) {
    const seconds = DT * (1 - start)
    const floor = C.ball + matHeight(players, ball.p.x, ball.p.y, start, options.previous)
    let resting = ball.p.z <= floor + 1e-7 && ball.v.z === 0
    if (resting) {
      // A descending bed cannot pull a loose ball down faster than gravity.
      const rise = C.ball + matHeight(players,ball.p.x,ball.p.y) - floor
      resting = rise >= -.5*C.gravity*seconds**2 && rise <= T.minBounce*seconds
    }
    if (ball.p.z < floor) ball.p.z = floor
    const gravity = resting ? 0 : C.gravity
    const end = add(ball.p, mul(ball.v, seconds))
    const lift = .5 * gravity * seconds * seconds
    end.z -= lift
    const hit = earliest(ball, players, tick, regions, start, end, lift, resting, options)
    const t = hit?.fraction ?? 1
    const stop = start + t * (1 - start)
    const at = point(ball.p, end, t, lift)
    let nextV = vec(ball.v.x, ball.v.y, ball.v.z - gravity * seconds * t)
    ball.spin = (ball.spin + length(ball.omega)*seconds*t) % (2*Math.PI)
    if (resting) {
      at.z = C.ball + matHeight(players, at.x, at.y, stop, options.previous)
      nextV = roll(ball,nextV,seconds*t,surfaceAt(at.x,at.y) === 'ground')
    }
    crossings(ball, at, nextV, tick, start, stop, lift*t*t, out)
    ball.p = at
    ball.v = nextV
    if (!hit) break
    start = stop
    if (hit.region) resolveBody(ball, hit.region, hit, options, tick, start, out)
    else {
      const p = { ...at }, before = { ...nextV }
      bounce(ball, hit, players, start, options.previous)
      out.push({ tick, sub: start, kind: 'bounce', surface: hit.tag, p, before, after: { ...ball.v } })
    }
  }
  return out
}
