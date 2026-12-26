import { COURT, PRESET } from '../preset.ts'
import { zoneAt } from '../physics/geometry.ts'
import { other } from '../shared.ts'
import type { Action, Body, Feet, V2 } from '../shared.ts'
import { award, callPenalty, endPlay, finishAttempt, openingResult } from './book.ts'
import { black, clearHands, clearLines, footCopy, front, log, meaningful, planted, recordHand, sideOf, stat, towardDome, tramp } from './state.ts'
import type { Fact, RefState, Shot, Value } from './state.ts'

const partFor = (action: Action): Body => {
  switch (action) {
    case 'header': return 'head'
    case 'rear': return 'rear'
    case 'kick': return 'foot'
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
  // The inbound step can put the trailing foot on the rim while the lead
  // foot is already on the bed. A held kick still needs a trampoline takeoff.
  const groundKick=c.groundKick && onGround && c.kind==='release' && action==='kick' && part==='foot' &&
    launch?.some(tramp) && launch.every(f=>tramp(f)||f.surface==='ring') && c.p.z<=COURT.ball+.12
  const firstKick = !free && r.firstJump && r.status!=='live' && c.kind==='release' && action==='kick' && part==='foot'
  const fromTramp = !!groundKick || !!launch && (launch.every(tramp) || firstKick && launch.some(tramp) && launch.every(f=>tramp(f)||f.surface==='ring'))
  const spens = action === 'spens' && part === 'legs' && r.clamp === id
  // A player deliberately releasing from the shoe on the mat can kick
  // for three before the pop. A loose-ball deflection isn't a set kick.
  const setKick = groundKick || !free && r.phase==='play' && !r.inbound && r.status!=='live' &&
    r.possession===team && c.kind==='release' && action==='kick' && part==='foot' && (!onGround || groundKick) && fromTramp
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
    if (r.status !== 'live' && !spens && !setKick) {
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
    clearHands(r)
    clearLines(r)
    r.passer = r.mustBobble = null
    r.possession = team
  }
  // A direct hand-free interception begins a fresh team possession.
  const redirected = meaningful(c.before, c.after)
  // A return pass starts a new incoming ball. Heading it directly is a
  // three even when the cutter handled the first pass of the same play.
  const handled = action === 'kick' || action === 'header' ? r.lastHand === id : r.hands[id]
  const value: Value = setKick ? 3 : spens ? 2 : part === 'hands' || !redirected ? 1 :
    handled ? 2 : 3
  if (part === 'hands') recordHand(r, id)
  const line = r.lines[id]
  const forwarded = !spens && line != null && launch != null && front(launch) > line
  const assist = r.passer != null && id !== r.passer && sideOf(r, r.passer) === team ? r.passer : null
  const shot: Shot = {
    player: id, team, value, tick: c.tick, clock: r.clock, action, part, instant: part === 'rear' && value === 3,
    toward: towardDome(c.p, c.after), forwarded, fromTramp, line,
    launch: launch ? footCopy(launch) : null,
    launchTick: !onGround && r.launchTick[id] >= 0 ? r.launchTick[id] : c.tick,
    shooterPosition:c.feet?midpoint(c.feet):undefined, outsideAtJump:c.outsideAtJump,
    origin: {...c.p}, velocity: {...c.after}, assist, redirected, free,
    opening: r.phase === 'opening',
  }
  if(c.rack)shot.rack=c.rack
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
// A reach can put the ball beyond the ring with the defender still on
// the black. The zone belongs to the defender, never the reaching hand.
export function inGoalArea(c:Fact){
  return c.feet ? zoneAt(midpoint(c.feet))==='zone' : !!c.zone || c.surface==='zone'
}
/** §9.2. Evidence can mark a prior offence jump. Otherwise use the stored
 * shooter's launch and release point to test for a follow outside the plane. */
function following(s: Shot, c: Fact) {
  if (c.pushed && c.clearing) return true
  const attacker=s.shooterPosition??s.origin
  if (!(c.attackerOff ?? (Math.hypot(attacker.x,attacker.y)>COURT.ring))) return false
  if (c.parallel || c.towardAttacker) return true
  if (!s.launch || !c.feet) return false
  const from = midpoint(s.launch), defender=midpoint(c.feet)
  const outside=c.player!=null && s.outsideAtJump?.includes(c.player)
  if(!outside && !c.launch)return false
  const start = outside || !c.launch?.some(tramp) ? {x:0,y:COURT.black} : midpoint(c.launch)
  const dx = defender.x - start.x, dy = defender.y - start.y
  const along = (x: number, y: number) => {
    const dot = dx * x + dy * y
    return dot > 0 && Math.abs(dx * y - dy * x) <= dot * PRESET.reviewTolerance
  }
  return along(attacker.x-from.x,attacker.y-from.y) ||
    along(attacker.x-start.x,attacker.y-start.y)
}

/** Returns true if the defensive touch has been consumed by the ruling. */
export function defendShot(r: RefState, c: Fact, id: number): boolean {
  const shot = r.shot
  if (!shot || shot.team === sideOf(r, id)) return false
  const catchBall = c.kind === 'catch' || c.controlled
  if (shot.value === 3 || shot.part==='rear') {
    if (shot.value===3 && c.deliberateOwnGoal) {
      // A deliberate return that misses is still a loose ball.
      shot.deliberateBy = id
      return true
    }
    // Incidental deflections stay attached to the original value until clear control.
    return !catchBall
  }
  if (!shot.toward || !towardDome(c.p, c.before)) return !catchBall
  const grounded = c.feet?.some(planted)
  const launch = c.launch ?? r.launch[id]
  const validFollow = following(shot, c.launch || !launch ? c : {...c,launch})
  const legalFeet = grounded ? c.feet?.every(black) : launch?.every(black)
  const zone=inGoalArea(c)
  // Incidental body contact away from the goal area is a live ricochet.
  if(c.action==='deflect' && !zone && !catchBall)return true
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
