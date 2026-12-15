import { COURT as C, HZ, PRESET } from '../preset.ts'
import { insidePlane, PHYSICS, projectBall, surfaceAt, timeToLand } from '../physics/index.ts'
import { neutral, vec } from '../shared.ts'
import type { Ball, Input, Player, Team, V2, Vec } from '../shared.ts'
import { attempt, distance, limit, mate, random, toScreen } from './model.ts'
import type { Game } from './model.ts'

/** One serializable decision record per player. Never consult the next input
 * frame. The same controls, reach tests and rules handle every participant. */
export interface Mind {
  got: number
  start: number
  action: 'one' | 'two' | 'pass' | 'lob' | 'bobble' | 'clamp' | 'inbound' | 'fake'
  role: 'handler' | 'wing' | 'guard' | 'help' | 'chase' | 'rebound' | 'home'
  next: number
  goal: V2
  press: number
  side: number
  entry: V2
  timing: number
  aim: V2
}

const styles: Record<Team['style'], {
  spread: number; lead: number; entryPass: number; pass: number; kick: number; shade: number
}> = {
  pace:     { spread: 4.7, lead: 3.3, entryPass: .21, pass: .30, kick: .33, shade: -.08 },
  power:    { spread: 4.3, lead: 2.8, entryPass: .27, pass: .22, kick: .51, shade: .05 },
  passing:  { spread: 4.4, lead: 3.8, entryPass: .35, pass: .51, kick: .17, shade: .18 },
  pressure: { spread: 4.0, lead: 2.4, entryPass: .26, pass: .28, kick: .33, shade: -.12 },
}
const difficulty = {
  rookie:  { delay: 24, look: .23, error: .54, shade: 1.85, pick: .22, contest: .33, heading: .31, gamble: 0 },
  pro:     { delay: 14, look: .38, error: .35, shade: 1.56, pick: .46, contest: .54, heading: .58, gamble: .16 },
  allstar: { delay: 8,  look: .53, error: .22, shade: 1.20, pick: .68, contest: .81, heading: .76, gamble: .28 },
}
type Tune = typeof difficulty.pro
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))
const signed = (g: Game) => random(g) * 2 - 1
const legal = (p: Player) => p.launch.every(f => f.surface === 'mat' || f.surface === 'springs')

function prepare(g: Game, p: Player, tune: Tune): Mind {
  const drive = signed(g)
  return {
    got: -2, start: 0, action: 'one', role: 'home',
    next: g.tick + Math.floor(tune.delay * random(g)), goal: { x: p.p.x, y: p.p.y },
    press: random(g), side: random(g) < .5 ? -1 : 1,
    entry: { x: drive * .5, y: .54 + random(g) * .32 },
    timing: 0, aim: { x: 0, y: 0 },
  }
}

/** After landing most steering goes into the next impulse. Account for what
 * the previous leap already covered to avoid oscillating across a target. */
function run(p: Player, dest: V2, drive = 1): V2 {
  const onBed = Math.hypot(p.p.x, p.p.y) <= C.springs
  const t = !onBed ? .10 : p.grounded ? .085 : Math.max(.11, timeToLand(p))
  const dx = dest.x - p.p.x - t * p.v.x, dy = dest.y - p.p.y - t * p.v.y
  if (Math.hypot(dx,dy) < .21) return { x: 0, y: 0 }
  const stop = onBed ? 4.15 : 1.35
  return toScreen(limit(dx/stop * drive, dy/stop * drive))
}

function inside(target: V2, radius = C.black - .57): V2 {
  const f = Math.min(1, radius / (Math.hypot(target.x, target.y) || 1))
  return { x: target.x*f, y: target.y*f }
}

/** Approximate one floor bounce from visible velocity. The live simulation
 * still resolves other players, bar contacts and local fabric deformation. */
function forecast(b: Ball, seconds: number): Vec {
  const dest = projectBall(b, seconds)
  if (dest.z >= C.ball) return dest
  const t = (b.v.z + Math.sqrt(b.v.z**2 + 2*C.gravity*Math.max(0, b.p.z - C.ball))) / C.gravity
  const hit = projectBall(b, t)
  const surface = surfaceAt(hit.x, hit.y)
  const gain = surface === 'mat' ? PHYSICS.matRestitution : surface === 'springs' ?
    PHYSICS.springRestitution : surface === 'ring' ? PHYSICS.ringRestitution : PHYSICS.groundRestitution
  const up = Math.max(0, C.gravity*t - b.v.z) * gain
  return { ...dest, z: C.ball + Math.max(0, (seconds-t) * (up - C.gravity*(seconds-t)*.5)) }
}

function intercept(p: Player, b: Ball, horizon: number) {
  const land = timeToLand(p)
  let best = b.p, cost = Infinity
  for (let i = 1; i <= 5; i++) {
    const t = horizon * i / 5, target = forecast(b, t)
    const air = Math.min(land,t), after = Math.max(0, t - land - (p.compress || C.compressionTicks)/HZ)
    const z = Math.max(0, p.p.z + air*(p.v.z - C.gravity*air*.5),
      after*(C.launch - C.gravity*after*.5))
    const drift = Math.hypot(target.x - p.p.x - p.v.x*air, target.y - p.p.y - p.v.y*air)
    const gap = Math.max(0, drift - PHYSICS.matSpeed * Math.max(0, t - air) - 1.25)
    const miss = gap + Math.max(0, Math.abs(target.z - z - 3.4) - 2.65) + t*.44
    if (miss < cost) { cost = miss; best = target }
  }
  return { at: best, cost }
}

function plan(g: Game, p: Player, m: Mind, tune: Tune) {
  const r = g.ref, friend = mate(g,p), a = g.agents[p.id]
  const style = styles[g.teams[p.team].style]
  const lead = r.score[p.team] - r.score[1 - p.team]
  const protect = lead > 0 && (r.config.mode === 'classic' ? r.score[p.team] >= PRESET.classicTarget - 1 : r.clock < 22*HZ)
  const hurry = r.config.mode === 'league' && r.clock < HZ*1.3
  const needThree = lead <= -2 && (r.config.mode === 'classic' || r.clock < 25*HZ)
  const pressure = g.players.some(o => o.active && o.team !== p.team && distance(o.p,p.p) < 2.35)
  const scale = tune.error * (1 + (8 - p.skill)*.045) * (pressure ? 1.24 : 1)
  m.got = a.got
  m.role = 'handler'
  m.start = g.tick + Math.max(2, tune.delay + Math.round(signed(g)*4))
  m.aim = { x: signed(g)*scale, y: signed(g)*scale*.56 }
  m.timing = .65 + signed(g)*scale*6
  const roll = random(g)
  if (attempt(g)) {
    m.action = r.phase !== 'freeThrow' ? 'one' :
      needThree || roll < .09 ? 'lob' : roll < .4 ? 'two' : 'one'
    m.start += 36
    return
  }
  if (r.phase === 'inbound') {
    m.action = roll < style.entryPass ? 'pass' : 'inbound'
    m.start += 22 + Math.floor(random(g)*28)
    return
  }
  const lane = insidePlane(friend.p) && distance(friend.p,p.p) > 2.9
  const forcedPass = r.mustBobble === p.id && (pressure || timeToLand(p) < .28)
  const passChance = needThree ? .75 : style.pass + (pressure ? .22 : 0)
  if (r.mustBobble === p.id) {
    m.action = lane && (forcedPass || roll < passChance) ? 'pass' : 'bobble'
    m.start = g.tick + 4
  } else if (hurry || protect || g.tick - g.start > HZ*8) {
    m.action = needThree && lane && !hurry ? 'lob' : 'one'
  } else if (lane && r.passer === null && roll < passChance) {
    const clear = !r.hands[friend.id] && legal(friend)
    m.action = clear && (needThree || random(g) < tune.heading) ? 'lob' :
      pressure && timeToLand(p) > .36 ? 'fake' : 'pass'
  } else if (roll < Math.min(.94, style.pass + style.kick) && legal(p)) {
    m.action = roll < .075 ? 'clamp' : 'two'
  } else m.action = 'one'
}

function carrier(g: Game, p: Player, m: Mind, tune: Tune): Input {
  const input = neutral(), a = g.agents[p.id], r = g.ref, t = g.tick
  if (m.got !== a.got || m.role !== 'handler') plan(g,p,m,tune)
  if (attempt(g)) {
    if (r.shooter !== p.id || r.attempt?.released || t < m.start) return input
    if (m.action === 'two' || m.action === 'lob') {
      input.redirect = true
      input.mod = m.action === 'lob'
    }
    else {
      input.shoot = p.grounded || p.v.z > m.timing
      if (!input.shoot) Object.assign(input, toScreen(m.aim))
    }
    return input
  }
  if (r.phase === 'inbound') {
    if (t < m.start) return input
    if (m.action === 'pass') input.pass = true
    else Object.assign(input, toScreen(m.entry))
    return input
  }
  if (r.clamp === p.id) {
    input.redirect = p.grounded || p.v.z > m.timing
    input.mod = true
    if (!input.redirect) Object.assign(input, toScreen(m.aim))
    return input
  }
  const left = timeToLand(p), line = r.lines[p.id]
  if (p.grounded) {
    if (!insidePlane(p.p)) Object.assign(input, run(p, vec()))
    else if (r.firstJump) Object.assign(input, toScreen(m.entry))
    else if (line != null && p.p.y > line - .2) {
      // Recover the individual line before the next launch.
      Object.assign(input, run(p, { x: p.p.x, y: line - .55 }))
    }
    return input
  }
  // A scoop caught just before touchdown still uses button edges. Release
  // the catch button for one tick before asking for a fresh toss.
  if (t === a.got + 1 && (a.previous.toss || a.previous.redirect)) {
    if (left <= 3/HZ) input.pass = true
    return input
  }
  if (r.status !== 'live') {
    if (p.v.z < 3.7 + m.timing*.2 || left < .09) input.redirect = true
    return input
  }
  const over = line != null && p.launch.some(f => f.y > line + PRESET.liveLineTolerance)
  const ready = t >= m.start || left < .14
  if (!ready) return input
  if (over || !legal(p) || (r.mustBobble === p.id && left < .14)) {
    input.pass = true
    return input
  }
  if (m.action === 'bobble' || r.mustBobble === p.id && m.action !== 'pass') {
    input.mod = true
    input.toss = true
    return input
  }
  if (m.action === 'pass' || m.action === 'lob' || m.action === 'fake') {
    if (m.action === 'fake') {
      input.shoot = true
      if (left > .105 && (a.charge < 0 || t - a.charge < 14)) return input
    }
    input.pass = true
    input.redirect = m.action === 'lob'
    return input
  }
  if (left < .22 && a.charge < 0 && g.tick - g.start < HZ*8) {
    input.toss = input.mod = true
    return input
  }
  if (m.action === 'two' || m.action === 'clamp') {
    if (p.v.z < 6.7 + m.timing) {
      input.redirect = true
      input.mod = m.action === 'clamp'
    }
    return input
  }
  input.shoot = a.charge < 0 || p.v.z > m.timing
  if (!input.shoot) Object.assign(input, toScreen(m.aim))
  return input
}

function position(g: Game, p: Player, m: Mind, tune: Tune) {
  const t = g.tick, r = g.ref, ball = g.ball, friend = mate(g,p)
  const style = styles[g.teams[p.team].style]
  const opp = p.team !== r.possession
  const owner = g.players[ball.holder ?? r.lastTouch ?? r.active[r.possession*2]]
  const loose = ball.holder === null && !g.pass && !r.shot &&
    (r.lastRelease == null || t - r.lastRelease.tick > HZ * 1.25)
  const bound = r.shot && ball.v.y > 0 && ball.p.y < C.goalY
  m.next = t + tune.delay + Math.floor(random(g)*5)
  if (!insidePlane(p.p) && r.entitled !== p.team) {
    m.role = 'home'
    m.goal = { x: p.p.x * .2, y: 0 }
    return
  }
  if (r.shot || r.entitled != null || loose || r.openingRebound) {
    const me = intercept(p, ball, tune.look), partner = intercept(friend, ball, tune.look)
    const lead = me.cost < partner.cost || (me.cost === partner.cost && p.id < friend.id)
    const target = me.at
    if (!bound && (lead || r.openingRebound)) {
      m.role = 'chase'
      m.goal = inside(target, r.entitled === p.team ? PHYSICS.awayLimit - .35 : C.black - .5)
    } else {
      m.role = 'rebound'
      m.goal = inside({ x: lead ? target.x : -Math.sign(target.x || m.side) * 2.6,
        y: lead ? Math.min(4.3, target.y + .7) : 2.65 })
    }
    return
  }
  if (opp) {
    const off = mate(g, owner)
    const primary = distance(p.p, owner.p) + distance(friend.p, off.p) <
      distance(p.p, off.p) + distance(friend.p, owner.p)
    const mark = primary ? owner : off
    // Sometimes commit to contesting the pop. Closing this far gives up
    // the lane when the first pass goes wide.
    const gamble = primary && r.status !== 'live' && m.press < tune.gamble
    const cushion = gamble ? 2.24 : r.status === 'live' ? 3.05 : 4.35
    const y = clamp(mark.p.y + (primary ? cushion : 3.05), gamble ? -2.55 : primary ? .8 : 1.9, 4.75)
    const along = clamp((y - mark.p.y) / Math.max(1, C.goalY - mark.p.y), .08, .83)
    const lane = mark.p.x * (1 - along)
    const shade = gamble ? .55 : (m.press - .5)*1.2 + style.shade + tune.shade
    m.role = primary ? 'guard' : 'help'
    m.goal = inside({ x: lane + m.side * shade, y })
    return
  }
  // A weak-side run opens a cross-court passing lane. Teams differ in how
  // far and how early they break, with room left behind the shot for rebounds.
  const side = Math.abs(friend.p.x) > 1 ? -Math.sign(friend.p.x) : Math.sign(p.p.x || m.side)
  m.role = 'wing'
  m.goal = inside({ x: side * (style.spread + .22*m.side),
    y: clamp(friend.p.y + style.lead, -.9, 2.4) })
}

function offBall(g: Game, p: Player, m: Mind, tune: Tune): Input {
  const input = neutral(), r = g.ref, b = g.ball, t = g.tick, a = g.agents[p.id]
  const ours = p.team === r.possession
  const d = distance(p.p, b.p), high = b.p.z - p.p.z
  if (attempt(g) || r.openingRebound && p.id !== r.shooter) return input
  if (a.drop) {
    input.redirect = true
    input.mod = a.drop === 'clamp'
    if (!input.mod) Object.assign(input, toScreen({ x: m.aim.x*1.75, y: m.aim.y*1.25 }))
    return input
  }
  if (g.pass?.to === p.id) {
    if (g.pass.redirect && r.status === 'live') input.redirect = true
    else input.toss = true
    return input
  }
  if (ours && !r.shot && b.holder == null) {
    const own = r.lastRelease?.player === p.id && t - r.lastRelease.tick < HZ*1.8
    if (t - a.matAt < HZ*2.1 || own || t - a.popAt < HZ*.85) {
      if (r.status !== 'live' && r.mat && b.v.z < 0) input.redirect = true
      else if (r.status === 'live' || own && r.lastRelease?.action !== 'mat') input.toss = true
      return input
    }
  }
  if (m.role === 'handler' || t >= m.next) position(g,p,m,tune)
  Object.assign(input, run(p, m.goal))
  const safe = p.grounded ? p.feet.every(f => f.surface === 'mat') : p.launch.every(f => f.surface === 'mat')
  const shot = r.shot
  const incoming = shot && b.v.y > 0 && b.p.y < C.goalY && b.p.y <= p.p.y + 1.3
  const visible = b.holder == null ? null : g.players[b.holder]
  if (!ours && safe && (incoming || visible?.pose === 'shoot' && r.status === 'live')) {
    const charge = visible && visible.poseAge >= tune.delay && d < 3.75
    const responding = shot && t - shot.tick >= Math.round(tune.delay * .65)
    if ((charge || responding) && m.press < tune.contest) {
      const low = shot && shot.value === 2 && high < 4.55 && timeToLand(p) > .12
      if (low) input.toss = true
      else input.shoot = true
      input.pump = !!p.compress && Math.hypot(p.p.x, p.p.y) < 3.5 && !shot
      return input
    }
  }
  if (b.holder != null || incoming) return input
  const left = timeToLand(p)
  const ready = !p.grounded && left > .09
  // Commit to a recoverable edge ball only when launched from the bed.
  // After crossing the plane, use the ordinary hands-free save control.
  if (m.role === 'chase' && !shot && r.out && r.status === 'live' && d < 4.1 &&
      p.compress && safe && Math.hypot(b.p.x,b.p.y) < PHYSICS.awayLimit && high > 1.1) {
    Object.assign(input, run(p, b.p, 1.3))
    input.pump = true
  }
  if (r.out && !insidePlane(b.p) && d < 2.15 && !r.shot) {
    if (r.entitled === p.team && !insidePlane(p.p)) input.toss = true
    else if (safe || !p.grounded && legal(p)) input.redirect = true
    return input
  }
  if (r.status !== 'live') {
    if (ours && r.mat && d < 2.1 && b.v.z < 0) input.redirect = true
    return input
  }
  if (!ready || d > 2.8 || high < .75 || high > 7.2) return input
  if (ours) {
    if (!g.pass && m.role === 'chase') input.toss = true
    return input
  }
  // A pop changes which moves are legal. Start the reaction clock on the
  // visible pop, not the preceding release toward the bed.
  const recentPop = r.lastTouch == null ? -Infinity : g.agents[r.lastTouch].popAt
  const react = Math.max(g.releaseAt + tune.delay, recentPop + tune.delay)
  const pressure = g.teams[p.team].style === 'pressure' ? .025 : 0
  const loose = m.role === 'chase' || !!r.shot
  if (t >= react && (loose || m.press < tune.pick + pressure) && d < 2.35) {
    if (d < 1.15 && high > 4 && high < 5.7 && !r.shot && legal(p) && m.press < tune.pick * .18) {
      input.redirect = true
      input.x = input.y = 0
    } else input.toss = true
  }
  return input
}

export function cpuInput(g: Game, p: Player): Input {
  const a = g.agents[p.id], tune = difficulty[g.ref.config.difficulty]
  const m = a.mind ??= prepare(g,p,tune)
  return g.ball.holder === p.id ? carrier(g,p,m,tune) : offBall(g,p,m,tune)
}
