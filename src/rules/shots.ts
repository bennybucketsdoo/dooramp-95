import { COURT, PRESET } from '../preset.ts'
import { other } from '../shared.ts'
import type { Action, Body, Feet, V2 } from '../shared.ts'
import { award, callPenalty, endPlay, finishAttempt, openingResult } from './book.ts'
import { black, footCopy, front, log, meaningful, planted, sideOf, stat, towardDome, tramp } from './state.ts'
import type { Fact, RefState, Shot, Value } from './state.ts'

const partFor = (action: Action): Body => {
  switch (action) {
    case 'header': return 'head'
    case 'rear': return 'rear'
    case 'kick': case 'dropkick': return 'foot'
    case 'spens': return 'legs'
    default: return 'hands'
  }
}
export function releaseShot(r: RefState, c: Fact, id: number) {
  const team = sideOf(r, id)
  const action = c.action ?? 'shot'
  const part = c.part ?? partFor(action)
  const attempt = r.attempt
  const free = attempt != null && !r.openingRebound
  const onGround = !!c.feet?.some(planted) && !c.grassOnly
  // A grounded redirect cannot borrow a prior jump after the landing.
  const launch = onGround ? c.feet : c.launch ?? r.launch[id]
  const fromTramp = !!launch?.every(tramp)
  const spens = action === 'spens' && part === 'legs' && r.clamp === id
  if (action === 'spens' && (part !== 'legs' || r.clamp !== id))
    return callPenalty(r, {kind:'other', player:id, text:'NO LEG CLAMP', rule:'4.3'})
  if (free) {
    if (r.shooter !== id || attempt.released) return
    if (onGround || !launch || !fromTramp || front(launch) > -COURT.black * PRESET.ftRearRatio) {
      finishAttempt(r)
      return
    }
    attempt.released = true
  } else {
    if (part === 'hands' && onGround) return callPenalty(r, {kind: 'grounding', player: id})
    // A leg pickup can go straight to a Spens 2 without a live-ball pop.
    // The exception belongs to this release only. A miss stays non-live.
    if (r.status !== 'live' && !spens) {
      if (part === 'foot') {
        r.kicker = r.lastTouch = id
        r.holder = null
      } else callPenalty(r, {kind: 'other', player: id, text: 'NOT LIVE', rule: '1.1'})
      return
    }
    if (r.mustBobble === id) {
      callPenalty(r, {kind: 'other', player: id, rule: '9.3', text: 'BOBBLE OR PASS'})
      return
    }
  }
  if (team !== r.possession) {
    r.hands.fill(false)
    r.lines.fill(null)
    r.passer = r.mustBobble = null
    r.possession = team
  }
  // A direct hand-free interception begins a fresh team possession.
  const redirected = meaningful(c.before, c.after)
  const value: Value = spens ? 2 : part === 'hands' || !redirected ? 1 :
    r.hands[id] || action === 'dropkick' ? 2 : 3
  if (part === 'hands') r.hands[id] = true
  const line = r.lines[id]
  const forwarded = !spens && line != null && launch != null &&
    front(launch) - line > PRESET.liveLineTolerance
  const assist = r.passer != null && id !== r.passer && sideOf(r, r.passer) === team ? r.passer : null
  const shot: Shot = {
    player: id, team, value, tick: c.tick, clock: r.clock, action, part, instant: part === 'rear' && value === 3,
    toward: towardDome(c.p, c.after), forwarded, fromTramp, line,
    launch: launch ? footCopy(launch) : null,
    launchTick: !onGround && r.launchTick[id] >= 0 ? r.launchTick[id] : c.tick,
    origin: {...c.p}, velocity: {...c.after}, assist, redirected, free,
    opening: r.phase === 'opening',
  }
  r.shot = shot
  r.lastTouch = id
  r.groundDeadline = r.holder = r.passer = r.explosion = r.clamp = r.lastRelease = null
  if (attempt && r.openingRebound) {
    attempt.reboundShot = true
    attempt.missTick = null
  }
  stat(r, id, 'attempt', value)
}

export function attemptLanding(r: RefState, feet: Feet) {
  const a = r.attempt
  if (!a || a.landed != null) return
  a.landed = a.released && feet.every(f => f.surface === 'ground' && f.y < 0)
  if (!a.landed) {
    if (r.phase === 'opening') openingResult(r, false, 'LAND OFF THE BACK')
    else endPlay(r, other(r.possession), 'LAND OFF THE BACK', '5', r.shooter ?? undefined)
  } else if (a.through && r.shot) award(r, r.shot)
}
export function miss(r: RefState) {
  if (!r.attempt || !r.attempt.released) return
  r.attempt.missTick ??= r.tick
  if (r.phase === 'opening' && !r.openingRebound) {
    r.openingRebound = true
    r.status = 'live'
    log(r, {kind: 'opening', team: r.possession, player: r.shooter ?? undefined,
      text: 'PROTECTED REBOUND', rule: '10.1'})
  }
}

function midpoint(feet: Feet): V2 {
  return {x: (feet[0].x + feet[1].x) / 2, y: (feet[0].y + feet[1].y) / 2}
}
/** §9.2. Evidence can mark a prior offence jump. Otherwise use the stored
 * shooter's launch and release point to test for a follow outside the plane. */
function following(s: Shot, c: Fact) {
  if (c.pushed && c.clearing) return true
  if (!(c.attackerOff ?? (Math.hypot(s.origin.x, s.origin.y) > COURT.ring))) return false
  if (c.parallel || c.towardAttacker) return true
  if (!c.launch || !s.launch) return false
  const from = midpoint(s.launch)
  const start = c.launch.every(black) ? midpoint(c.launch) : {x: 0, y: COURT.black}
  const dx = c.p.x - start.x, dy = c.p.y - start.y
  const along = (x: number, y: number) => {
    const dot = dx * x + dy * y
    return dot > 0 && Math.abs(dx * y - dy * x) <= dot * PRESET.reviewTolerance
  }
  return along(s.origin.x - from.x, s.origin.y - from.y) ||
    along(s.origin.x - start.x, s.origin.y - start.y)
}

/** Returns true if the defensive touch has been consumed by the ruling. */
export function defendShot(r: RefState, c: Fact, id: number): boolean {
  const shot = r.shot
  if (!shot || shot.team === sideOf(r, id)) return false
  const catchBall = c.kind === 'catch' || c.controlled
  if (shot.value === 3) {
    if (c.deliberateOwnGoal) {
      r.shot = null
      callPenalty(r, {kind: 'grounding', player: id, rule: '9.1', text: 'DELIBERATE REDIRECT'})
      return true
    }
    // Incidental deflections stay attached to the original value until clear control.
    return !catchBall
  }
  if (!shot.toward || !towardDome(c.p, c.before)) return !catchBall
  const grounded = c.feet?.some(planted)
  const launch = c.launch ?? r.launch[id]
  const validFollow = following(shot, c)
  const legalFeet = grounded ? c.feet?.every(black) : launch?.every(black)
  const zone = c.zone || c.surface === 'zone' || c.surface === 'red'
  if (!validFollow && (!legalFeet || zone)) {
    award(r, shot, 'GOALTENDING')
    return true
  }
  if (!validFollow && !grounded) {
    // A catch can still be played while awaiting the defender's actual landing.
    r.block ??= { player: id, shot, through: null, eventIndex: r.events.length }
  } else if (c.action === 'block' || catchBall) stat(r, id, 'blocks')
  return !catchBall
}
export function blockLanding(r: RefState, id: number, feet: Feet) {
  const b = r.block
  if (!b || b.player !== id) return
  r.block = null
  if (!feet.every(black)) {
    // A catch and a quick outlet can happen before the defender lands. None
    // of those provisional rebounds or attempts survive a goaltending call.
    for (const e of r.events.slice(b.eventIndex)) {
      if (e.kind === 'stat' && e.player != null && e.value &&
        (e.stat === 'rebounds' || e.stat === 'attempt' || e.stat === 'steals' || e.stat === 'blocks'))
        stat(r, e.player, e.stat, -e.value)
    }
    award(r, b.shot, 'GOALTENDING')
    return
  }
  const crossed = b.through
  if (!crossed || crossed.player !== b.shot.player || crossed.tick !== b.shot.tick)
    stat(r, id, 'blocks')
  if (crossed) award(r, crossed)
}
