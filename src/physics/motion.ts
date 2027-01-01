import { COURT as C, DT, HZ } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Contact, Feet, Player, Vec, V2 } from '../shared.ts'
import type { Move } from './api.ts'
import { feetAt, surfaceAt } from './geometry.ts'
import { PHYSICS as T } from './settings.ts'

const rest: Move = { x: 0, y: 0 }
const onTramp = (p: V2) => p.x*p.x + p.y*p.y <= C.springs**2
const onBed = (player: Player) => player.feet.some(f=>f.surface==='mat' || f.surface==='springs')
const copyFeet = (feet: Feet): Feet => [{ ...feet[0] }, { ...feet[1] }]
const rating = (value: number, weight: number) => 1 + (Math.max(1, Math.min(10, value)) - 7) * weight
const bedTime = C.compressionTicks * DT
const maxLift = C.pump * T.maxLiftRatio
const lowPoint = Math.floor(C.compressionTicks / 2)
const mobility = (p: Player) =>
  1 - T.fatigueLoss * Math.max(0, 1 - Math.max(0, p.energy) / T.fatigueThreshold)

/** Show power only during the hold. The last few ticks of push-off keep the stored lift. */
export function jumpPower(player:Player):number {
  return player.grounded && player.compress === lowPoint ? (player.jumpCharge ?? 0) / T.jumpChargeTicks : 0
}

export function timeToLand(player: Pick<Player, 'p' | 'v' | 'grounded'>): number {
  if (player.grounded) return 0
  const vz = player.v.z
  return (vz + Math.sqrt(vz*vz + 2*C.gravity*Math.max(0, player.p.z))) / C.gravity
}

/** Approximate the next automatic launch under current horizontal velocity.
 * A yard landing requires a deliberate jump, so it has no automatic deadline. */
export function timeToLaunch(player: Player): number {
  if (jumpPower(player)) return Infinity
  if (player.grounded) return onTramp(player.p) ? (player.compress || C.compressionTicks) * DT : Infinity
  const t = timeToLand(player)
  const landing = { x: player.p.x + t * player.v.x, y: player.p.y + t * player.v.y }
  return onTramp(landing) ? t + C.compressionTicks * DT : Infinity
}

function accelerate(v: Vec, x: number, y: number, rate: number) {
  const dx = x - v.x, dy = y - v.y
  const scale = Math.min(1, rate * DT / (Math.hypot(dx, dy) || 1))
  v.x += dx * scale
  v.y += dy * scale
}

/** Reduce only an outward component of the next launch. Players can still
 * walk off from the ring, pump over the edge, or get bumped out of bounds. */
function guardEdge(p: Vec, v: Vec, landingTime: number) {
  if (landingTime < DT) return
  const x = p.x + v.x * landingTime, y = p.y + v.y * landingTime
  const radius = Math.hypot(x, y)
  const limit = Math.max(C.black - T.safeMargin, Math.hypot(p.x, p.y))
  if (radius > limit) {
    const scale = limit / radius
    v.x = (x * scale - p.x) / landingTime
    v.y = (y * scale - p.y) / landingTime
  }
}

function limitYard({ p, v }: Player) {
  // The forward boundary leaves a foot of room before the metal structure.
  const radius = Math.hypot(p.x, p.y)
  const limit = T.awayLimit + (T.approach - T.awayLimit) * Math.max(0, p.y / (radius || 1))**4
  if (radius <= limit) return
  const nx = p.x / radius, ny = p.y / radius
  const outward = Math.max(0, nx * v.x + ny * v.y)
  p.x = nx * limit
  p.y = ny * limit
  v.x -= nx * outward
  v.y -= ny * outward
}

function land(player: Player, tick: number, sub: number, out?: Contact[]) {
  const { p, v } = player
  const before = { ...v }
  p.z = 0
  player.grounded = true
  player.landTick = tick
  player.feet = feetAt(player)
  player.compress = onTramp(p) ? C.compressionTicks : 0
  player.impactSpeed = player.compress ? Math.min(maxLift, Math.max(0,-v.z)) : 0
  v.z = -player.impactSpeed
  // Keep the stolen-bounce fact available to the referee on this landing.
  // It expires on the first recovery tick, before the next launch is charged.
  out?.push({ kind: 'land', player: player.id, tick, sub, p: { ...p },
    before, after: { ...v }, surface: surfaceAt(p.x, p.y),
    feet: copyFeet(player.feet), launch: copyFeet(player.launch) })
}

function launch(player: Player, move: Move, tick: number, takeoff: number, out?: Contact[]) {
  const { p, v, feet } = player
  const before = { ...v }, yard = !onTramp(p)
  p.z = 0
  const speed = (yard ? T.yardSpeed : T.matSpeed) * rating(player.speed, T.speedRating) * mobility(player)
  const amount = Math.hypot(move.x, move.y)
  const scale = (1 - T.carry * Math.min(1, Math.hypot(v.x, v.y) / speed)) * speed / Math.max(1, amount)
  v.x = v.x * T.carry + move.x * scale
  v.y = v.y * T.carry + move.y * scale
  v.z = takeoff
  if (!yard && !move.edge && !player.pump) guardEdge(p, v, 2 * takeoff / C.gravity)
  player.grounded = false
  player.launchTick = tick
  player.launch = [{ ...feet[0], z: 0 }, { ...feet[1], z: 0 }]
  player.feet = feetAt(player)
  out?.push({ kind: 'launch', player: player.id, tick, sub: 1, p: { ...p },
    action: player.pump ? 'pump' : 'move', before, after: { ...v }, surface: surfaceAt(p.x, p.y),
    feet: copyFeet(player.launch), launch: copyFeet(player.launch) })
  player.pump = player.compress = 0
  delete player.jumpCharge
  player.impactSpeed = 0
}

/** Match downward impact and upward push-off with a half-sine stroke. A late
 * pump or a stolen bounce can change the target after compression begins.
 * Fade the existing position and velocity error to zero with a cubic curve,
 * keeping the feet continuous through that change and the release on time. */
function compress(player: Player, takeoff: number) {
  const delta = takeoff - (player.impactSpeed ?? 0)
  const stroke = (remaining: number) => {
    const phase = 1 - remaining / C.compressionTicks
    const sin = Math.sin(Math.PI*phase), cos = Math.cos(Math.PI*phase)
    const speed = takeoff - delta*(1-phase)
    return { z:-bedTime*speed*sin/Math.PI, vz:-speed*cos - delta*sin/Math.PI }
  }
  const n = player.compress + 1, duration = n*DT, t = 1/n
  const from = stroke(n), to = stroke(n-1)
  const dz = player.p.z - from.z, dv = player.v.z - from.vz
  player.p.z = to.z + (1-t)**2 * ((1+2*t)*dz + t*duration*dv)
  player.v.z = to.vz + (1-t) * ((1-3*t)*dv - 6*t*dz/duration)
}

function advance(player: Player, move: Move, tick: number, out?: Contact[], others?: Player[]) {
  const { p, v } = player
  const look = move.face ?? move
  const strength = Math.hypot(look.x, look.y)
  if (strength > .0001) player.face = { x: look.x / strength, y: look.y / strength }
  player.pump = move.pump ? T.pumpWindow : Math.max(0, player.pump - 1)
  const pace = mobility(player)
  const stride = rating(player.speed, T.speedRating) * pace / Math.max(1, Math.hypot(move.x, move.y))
  if (!player.grounded) {
    const remaining = timeToLand(player)
    const wasSafe = Math.hypot(p.x + remaining*v.x, p.y + remaining*v.y) <= C.black - T.safeMargin + .0001
    v.x *= 1 - T.airDrag * DT
    v.y *= 1 - T.airDrag * DT
    if (move.x || move.y) {
      accelerate(v, move.x * stride * T.matSpeed, move.y * stride * T.matSpeed, T.airAcceleration * pace)
      if (wasSafe && !move.edge && !player.pump) guardEdge(p, v, remaining)
    }
    const t = Math.min(remaining, DT)
    p.x += v.x * t
    p.y += v.y * t
    p.z += (v.z - .5 * C.gravity * t) * t
    v.z -= C.gravity * t
    limitYard(player)
    if (remaining <= DT + 1e-10) land(player, tick, t / DT, out)
    else player.feet = feetAt(player)
    return
  }
  if (player.stolen && (player.compress === C.compressionTicks || !onTramp(p))) player.stolen = false
  if (move.hold) {
    p.z = 0
    player.v = vec()
    player.compress = player.pump = 0
    delete player.jumpCharge
    player.impactSpeed = 0
    player.stolen = false
    player.feet = feetAt(player)
    return
  }
  if (move.walkOn || !onTramp(p)) {
    // A sideways stance can put the center over the springs a tick
    // before either shoe. Finish the step before reporting the landing.
    const wasOn=onTramp(p) && (!move.walkOn || onBed(player))
    delete player.jumpCharge
    player.compress = 0
    player.impactSpeed = 0
    p.z = v.z = 0
    accelerate(v, move.x * stride * T.yardSpeed, move.y * stride * T.yardSpeed, T.yardAcceleration * pace)
    p.x += v.x * DT
    p.y += v.y * DT
    limitYard(player)
    player.feet = feetAt(player)
    if (!wasOn && onTramp(p) && (!move.walkOn || onBed(player))) land(player, tick, 1, out)
    else if (player.pump) launch(player, move, tick, T.yardLeap * rating(player.jump, T.jumpRating), out)
    return
  }

  if (!player.compress) {
    player.compress = C.compressionTicks
    player.impactSpeed = 0
    player.landTick = tick
    player.feet = feetAt(player)
  }
  // Absorb the landing first. Hold the existing bent-knee pose, planted feet
  // and fabric depression without generating another landing or freezing play.
  if (move.chargeJump && player.compress === lowPoint) {
    player.jumpCharge = Math.min(T.jumpChargeTicks, (player.jumpCharge ?? 0) + 1)
    player.pump = C.compressionTicks
    v.x = v.y = v.z = 0
    return
  }
  player.compress--
  let takeoff = (player.pump ? C.pump : C.launch) * rating(player.jump, T.jumpRating)
  if (surfaceAt(p.x, p.y) === 'springs') takeoff *= T.springScale
  if (player.stolen) takeoff *= T.stealScale
  // Two landing times near one another briefly transfer stored energy through
  // the fabric. The most recent lander receives a smaller, bounded boost.
  else if (others?.some(mate => mate.active && mate.stolen && mate.id !== player.id &&
    mate.landTick < player.landTick && player.landTick - mate.landTick <= T.stealWindow &&
    Math.hypot(mate.p.x - p.x, mate.p.y - p.y) < T.stealRadius)) takeoff *= T.boostScale
  takeoff = Math.min(takeoff, maxLift)
  if (player.jumpCharge) takeoff *= 1 + T.jumpChargeBoost * player.jumpCharge / T.jumpChargeTicks
  if (!player.compress) {
    launch(player, move, tick, takeoff, out)
    return
  }
  compress(player, takeoff)
  player.feet = [{ ...player.feet[0], z: p.z }, { ...player.feet[1], z: p.z }]
}

function pairContact(a: Player, b: Player, moves: (Move | undefined)[], tick: number, out: Contact[], correctOnly: boolean) {
  const dx = b.p.x - a.p.x, dy = b.p.y - a.p.y, d = Math.hypot(dx, dy)
  if (!correctOnly && d < T.stealRadius && a.compress && b.compress) {
    const gap = Math.abs(a.landTick - b.landTick)
    const first = a.landTick < b.landTick ? a : b
    const second = first === a ? b : a
    if (gap > 2 && gap <= T.stealWindow && second.landTick === tick && !first.stolen) {
      first.stolen = true
      out.push({ tick, sub: 1, kind: 'collision', player: first.id, other: second.id, action: 'pump',
        intentional: false, p: { ...first.p }, before: { ...first.v }, after: { ...first.v }, surface: 'mat' })
    }
  }
  if (d >= T.shoulderWidth - 1e-9 || Math.abs(a.p.z - b.p.z) > 4.5) return false
  const ia = a.compress || (a.grounded && moves[a.id]?.hold) ? 0 : 1
  const ib = b.compress || (b.grounded && moves[b.id]?.hold) ? 0 : 1
  if (!ia && !ib) return false
  const rx = ia*a.v.x - ib*b.v.x, ry = ia*a.v.y - ib*b.v.y
  // If two centers coincide, use the incoming line of motion to separate them.
  const speed = d > 1e-9 ? 0 : Math.hypot(rx,ry)
  const nx = d > 1e-9 ? dx/d : speed ? rx/speed : a.id < b.id ? 1 : -1
  const ny = d > 1e-9 ? dy/d : speed ? ry/speed : 0
  const u = (a.v.x * nx + a.v.y * ny) * ia, v = (b.v.x * nx + b.v.y * ny) * ib
  const source = u >= -v ? a : b
  const before = { ...source.v }
  const push = (T.shoulderWidth - d) / (ia + ib)
  const impulse = correctOnly ? 0 : Math.max(0, u - v) * (1 + T.shoulderRestitution) / (ia + ib)
  const friction = impulse * T.shoulderFriction
  const shear = Math.max(-friction, Math.min(friction, (nx*ry - ny*rx) / (ia + ib)))
  const displace = (p: Player, factor: number) => {
    if (!factor) return
    p.p.x += factor * nx * push
    p.p.y += factor * ny * push
    p.v.x += factor * (nx * impulse - ny * shear)
    p.v.y += factor * (ny * impulse + nx * shear)
    limitYard(p)
    p.feet = feetAt(p)
  }
  displace(a, -ia)
  displace(b, ib)
  if (!correctOnly && u - v > 1.1) out.push({ kind: 'collision', player: source.id, other: source === a ? b.id : a.id,
    tick, sub: 1, part: 'torso', intentional: false, p: { ...source.p }, before, after: { ...source.v },
    feet: copyFeet(source.feet), launch: copyFeet(source.launch) })
  return true
}

export function stepPlayers(players: Player[], moves: (Move | undefined)[], tick: number): Contact[] {
  const out: Contact[] = []
  for (const p of players) if (p.active) advance(p, moves[p.id] ?? rest, tick, out, players)
  // A third player can be pushed into the pair that just separated. Resolve
  // the remaining overlap without emitting a second impulse or referee fact.
  for (let pass = 0; pass < T.shoulderPasses; pass++) {
    let corrected = false
    for (let i = 0; i < players.length; i++) if (players[i].active) {
      for (let j = i + 1; j < players.length; j++) if (players[j].active) {
        if (pairContact(players[i], players[j], moves, tick, out, pass > 0)) corrected = true
      }
    }
    if (!corrected) break
  }
  return out.sort((a, b) => (a.sub ?? 0) - (b.sub ?? 0))
}

/** Extrapolate a single player's soles without predicting future choices by
 * teammates or blockers. Uses the same equations as live play. */
export function predictPlayer(player: Player, seconds: number, move: Move = rest): Vec {
  if (!Number.isFinite(seconds)) throw RangeError('Prediction requires a finite duration')
  const clone = { ...player, p: { ...player.p }, v: { ...player.v } }
  const count = Math.round(Math.max(0, seconds) * HZ)
  for (let i = 0; i < count; i++) advance(clone, move, i)
  return clone.p
}
