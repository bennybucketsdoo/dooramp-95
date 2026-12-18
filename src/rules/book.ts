import { COURT, HZ, PRESET } from '../preset.ts'
import { other } from '../shared.ts'
import type { PlayerId, Surface, TeamId } from '../shared.ts'
import { activePlayer, clearHands, clearLines, front, log, planted, setInbound, sideOf, stat } from './state.ts'
import type { Fact, Penalty, RefState, Review, Shot } from './state.ts'

function resetPlay(r: RefState, player: PlayerId, tick: number) {
  r.tick = r.startTick = tick
  r.clockTick = null
  r.possession = sideOf(r, player)
  r.holder = r.lastTouch = player
  r.status = 'half'
  r.shot = r.review = r.penalty = r.block = r.attempt = r.lastRelease = null
  r.mustBobble = r.freeThrow = r.timeout = r.shooter = r.restartPlayer = null
  r.groundDeadline = r.outsidePickup = r.groundTick = r.entitled = null
  r.clamp = r.kicker = r.explosion = r.passer = null
  r.mat = r.inbound = r.crossed = r.firstJump = r.openingRebound = false
  r.penaltyGoal = false
  r.bobbleReleased = r.touchedDown = r.out = r.outsidePass = r.recovery = false
  r.outsideBobbles = 0
  clearLines(r)
  r.launch.fill(null)
  r.landed.fill(null)
  r.launchTick.fill(-1)
  clearHands(r)
}

export function beginInbound(r: RefState, team = r.possession, player?: PlayerId, tick = r.tick) {
  if (r.phase === 'final' || (r.phase === 'period' && r.clock === 0)) return
  if (r.penalty) {
    resolvePenalty(r, true)
    // A final-tick whistle can end a period or decide the match. Only the
    // period administrator can start a new period and reset the clock.
    if (r.phase !== 'stoppage') return
    team = r.possession
  }
  if (r.freeThrow) return
  if (r.benRequired && r.config.ben != null) team = sideOf(r, r.config.ben)
  const candidate = r.benRequired ? r.config.ben : player ?? r.restartPlayer
  const id = candidate != null && sideOf(r, candidate) === team && r.active.includes(candidate)
    ? candidate : activePlayer(r, team)
  resetPlay(r, id, tick)
  setInbound(r, id)
}

function setAttempt(r: RefState, id: number, opening: boolean, tick: number) {
  resetPlay(r, id, tick)
  r.benRequired = false
  r.phase = opening ? 'opening' : 'freeThrow'
  r.shooter = id
  r.attempt = { released: false, landed: null, through: false, reboundShot: false, missTick: null }
  log(r, {kind: r.phase, team: sideOf(r, id), player: id,
    text: opening ? 'SHOOT FOR BALL' : 'FREE THROW', rule: opening ? '10.1' : '5'})
}
export function beginOpening(r: RefState, shooter: PlayerId, tick = r.tick) {
  if (r.phase === 'final' || !r.active.includes(shooter)) return
  if (r.config.ben != null && r.period <= 4) {
    r.benRequired = true
    beginInbound(r, sideOf(r, r.config.ben), r.config.ben, tick)
  } else setAttempt(r, shooter, true, tick)
}
export function beginFreeThrow(r: RefState, shooter?: PlayerId, tick = r.tick): boolean {
  if (r.penalty) resolvePenalty(r, true)
  const ft = r.freeThrow
  if (!ft) return false
  const id = shooter ?? ft.player ?? activePlayer(r, ft.team)
  if (!r.active.includes(id) || sideOf(r, id) !== ft.team || (ft.player != null && id !== ft.player))
    return false
  setAttempt(r, id, false, tick)
  return true
}

function lockFinal(r: RefState, team: TeamId, reason: string, rule: string) {
  if (r.phase === 'final') return
  r.phase = 'final'
  r.winner = team
  r.stoppedAt = r.tick
  log(r, {kind: 'final', team, text: reason, rule})
}
/** Account for a live tick even when a contact stops play before tickRef.
 * clockTick prevents the same interval from being charged a second time. */
function clockTo(r: RefState, tick: number) {
  if (r.clockTick == null) return
  const delta = Math.max(0, tick - r.clockTick)
  r.clockTick = tick
  if (r.phase === 'play' && r.config.mode === 'league' && r.timeout == null)
    r.clock = Math.max(0, r.clock - delta)
}
/** Charge only the interval between ball contacts. Eligibility, possession
 * and the ball crossing the edge in midair are independent of the clock. */
export function clockSurface(r: RefState, surface: Surface) {
  if (r.phase !== 'play' || r.config.mode !== 'league' || r.timeout != null) return
  if (surface === 'mat' || surface === 'springs') r.clockTick ??= r.tick
  else if (surface === 'ground') {
    clockTo(r, r.tick)
    r.clockTick = null
  }
}
function closePeriod(r: RefState) {
  if (r.phase === 'period' || r.phase === 'final' || r.config.mode !== 'league') return
  r.shot = r.block = null
  r.holder = null
  r.stoppedAt = r.tick
  const lead = r.score[0] - r.score[1]
  if (r.period >= 4 && lead !== 0) {
    lockFinal(r, lead > 0 ? 0 : 1, 'FINAL', '10.2')
    return
  }
  r.phase = 'period'
  log(r, {kind: 'period', text: r.period < 4 ? 'END OF QUARTER' : 'OVERTIME', rule: '10.2'})
}
/** Restore Ben in the slot he started in. The other starter or substitute
 * keeps their spot. An overtime has its own shoot-off and no locked slot. */
export function benReturn(r: RefState) {
  const ben = r.config.ben
  if (r.phase !== 'period' || r.period >= 4 || ben == null || r.active.includes(ben)) return null
  return {out: r.active[r.benSlot], into: ben}
}
export function nextPeriod(r: RefState, otShooter?: PlayerId) {
  if (r.phase !== 'period') return
  const entry = benReturn(r)
  if (entry) substitute(r, entry.out, entry.into)
  r.period++
  const ot = r.period > 4
  r.clock = Math.round(HZ * (ot ? r.config.overtime : r.config.quarter))
  if (r.period === 3) r.timeouts = [1, 1]
  if (ot) {
    const alternate = (r.period % 2 === 1 ? 0 : 1) as TeamId
    beginOpening(r, otShooter != null && r.active.includes(otShooter)
      ? otShooter : activePlayer(r, alternate))
  } else {
    const id = r.config.ben ?? activePlayer(r, r.period === 4 ? r.openingTeam : other(r.openingTeam))
    r.benRequired = r.config.ben != null
    beginInbound(r, sideOf(r, id), id)
  }
}

function shotFrame(shot: Shot) {
  return shot.launch && shot.launchTick >= 0 && shot.launchTick <= shot.tick ? shot.launchTick : shot.tick
}

/** Leave the final play available for replay and review until a restart. */
function stop(r: RefState, team: TeamId, text: string, rule: string, shot: Shot | null) {
  clockTo(r, r.tick)
  r.benRequired = false
  r.stoppedAt = r.tick
  r.phase = 'stoppage'
  r.possession = team
  r.restartPlayer = activePlayer(r, team)
  r.review = { tick: shot ? shotFrame(shot) : r.tick, callTick: r.tick, result: 'pending',
    text, rule, shot: shot && structuredClone(shot), clock: r.clock }
  r.holder = r.shooter = r.shot = r.attempt = r.block = r.groundTick = null
  r.mustBobble = null
  r.openingRebound = false
}
export function endPlay(r: RefState, team: TeamId, text: string, rule = '7', player?: PlayerId) {
  if (r.phase === 'final' || r.phase === 'period' || (r.phase === 'stoppage' && !r.penalty)) return
  if (r.phase === 'opening') {
    openingResult(r, team === r.possession, text)
    return
  }
  if (player != null) stat(r, player, 'turnovers')
  log(r, {kind: 'call', text, rule, player, team: player == null ? undefined : sideOf(r, player),
    restart: team})
  stop(r, team, text, rule, null)
}
export function openingResult(r: RefState, made: boolean, reason?: string) {
  if (r.phase !== 'opening') return
  const team = made ? r.possession : other(r.possession)
  const id = activePlayer(r, team)
  const text = reason ?? (made ? 'WON POSSESSION' : 'OTHER SIDE INBOUNDS')
  if (r.period === 1) r.openingTeam = team
  log(r, {kind: 'opening', team, player: id, text, rule: '10.1', restart: team})
  stop(r, team, text, '10.1', null)
  r.restartPlayer = id
}
export function finishAttempt(r: RefState) {
  if (r.phase === 'opening') openingResult(r, false)
  else if (r.phase === 'freeThrow') endPlay(r, other(r.possession), 'FREE THROW MISSED', '5')
}
function recordDisallowed(r: RefState, shot: Shot) {
  if (!r.review) return
  r.review.tick = shotFrame(shot)
  // No score event exists to void. Keep this distinct from an awarded make.
  r.review.disallowed = structuredClone(shot)
}
export function award(r: RefState, shot: Shot, reason?: string) {
  if (r.phase === 'stoppage' || r.phase === 'period' || r.phase === 'final') return
  if (shot.opening) {
    const valid = shot.fromTramp && !shot.forwarded
    openingResult(r, valid, valid ? undefined : 'INVALID REBOUND')
    if (!valid) recordDisallowed(r, shot)
    return
  }
  const { player, team, value, instant, assist } = shot
  const restart = other(team)
  if (!shot.fromTramp || shot.forwarded) {
    const rule = shot.forwarded ? '2.3' : '4.1'
    const text = shot.forwarded ? 'FORWARDING • NO SCORE' : 'OUTSIDE • NO SCORE'
    endPlay(r, restart, text, rule, player)
    recordDisallowed(r, shot)
    return
  }
  const rule = reason==='FAN INTERFERENCE' ? '8.6' : reason ? '9.1' : instant ? '4.5' : shot.free ? '5' : '4.' + (value + 1)
  const text = reason ?? (instant ? 'INSTANT WIN' : value === 1 ? 'GOOD' : value + ' POINTS')
  log(r, {kind: 'score', team, player, value, text, rule, restart})
  if (assist != null) stat(r, assist, 'assists')
  if (instant) stat(r, player, 'specials')
  stop(r, restart, text, rule, shot)
  // An awarded goal depends on the interfering contact or the defender's
  // landing. Show that frame first, retaining the shooter's feet separately.
  if(reason && r.review)r.review.tick=r.tick
  if (instant) lockFinal(r, team, text, '4.5')
  else if (r.config.mode === 'classic' && r.score[team] >= PRESET.classicTarget &&
    r.score[team] - r.score[restart] >= PRESET.margin)
    lockFinal(r, team, 'FINAL', 'CLASSIC')
}

function settleCrossing(r: RefState) {
  if (!r.shot) return
  if (r.block) r.block.through ??= r.shot
  else if (r.attempt && r.attempt.landed !== true) r.attempt.through = true
  else award(r, r.shot)
}

/** The court emits a goal only after the trailing edge clears the plane. A
 * crossing later in the same step as a foul is preserved for play-on. */
export function through(r: RefState, c: Fact) {
  if (!r.shot || c.halfCrossing || c.backward || c.before.y < 0 || c.after.y < 0) return
  if (r.shot.deliberateBy != null) {
    const player = r.shot.deliberateBy
    r.shot = null
    return callPenalty(r, {kind:'grounding', player, rule:'9.1', text:'DELIBERATE REDIRECT'})
  }
  if (!r.penalty) return settleCrossing(r)
  if (!r.review || c.tick !== r.review.callTick) return
  r.penaltyGoal = true
  if (!r.block && (!r.attempt || r.attempt.landed === true))
    r.review.crossing ??= structuredClone(r.shot)
}

const penaltyNames = {
  foul: ['FOUL', '8.2'], technical: ['TECHNICAL', '8.3'], np: ['NO POINTER', '8.5'],
  grounding: ['GROUNDING', '8.1'], hands: ['HANDS', '8.4'], screen: ['ILLEGAL SCREEN', '8.2'],
  other: ['TURNOVER', '8'],
} as const

/** A stoppage preserves all contact state until play-on or acceptance. */
export function callPenalty(r: RefState, p: Penalty, contact?: Fact) {
  if (r.penalty || r.phase === 'stoppage' || r.phase === 'period' || r.phase === 'final') return
  const [text, rule] = penaltyNames[p.kind]
  if (r.phase === 'opening') {
    const helped = sideOf(r, p.player) !== r.possession
    openingResult(r, helped, helped ? 'INTERFERENCE' : p.text ?? text)
    return
  }
  clockTo(r, r.tick)
  r.penalty = { ...p, text: p.text ?? text, rule: p.rule ?? rule }
  r.penaltyPhase = r.phase
  r.penaltyGoal = false
  r.review = {tick: r.tick, callTick: r.tick, result: 'pending', shot: null,
    text: r.penalty.text!, rule: r.penalty.rule!, clock: r.clock, penalty:{...r.penalty}}
  if (contact && contact.tick === r.tick && contact.player === p.player)
    r.review.fact = structuredClone(contact)
  r.phase = 'stoppage'
  r.stoppedAt = r.tick
  log(r, {kind: 'penalty', text: r.penalty.text!, rule: r.penalty.rule, player: p.player,
    team: sideOf(r, p.player), restart: other(sideOf(r, p.player))})
}
export function resolvePenalty(r: RefState, accept: boolean): boolean {
  const p = r.penalty
  if (!p) return false
  r.phase = r.penaltyPhase
  const team = other(sideOf(r, p.player))
  const crossed = r.penaltyGoal
  r.penaltyGoal = false
  if (!accept) {
    r.penalty = null
    r.review = null
    r.groundDeadline = null
    if (r.phase === 'inbound') r.startTick = r.tick
    log(r, {kind: 'status', text: 'PLAY ON', team, rule: '8'})
    if (crossed) settleCrossing(r)
    if (!r.clock && !r.shot && !r.block) closePeriod(r)
    return true
  }
  const personal = p.kind === 'foul' || p.kind === 'screen'
  const technical = p.kind === 'technical' || p.kind === 'np'
  const whistle = r.review
  const victim = p.victim != null && sideOf(r, p.victim) === team ? p.victim : activePlayer(r, team)
  if (personal || technical) {
    const count = personal ? ++r.personal[victim] : ++r.teamInfractions[team]
    stat(r, p.player, 'fouls')
    if (count === 3 || count >= 5) {
      r.freeThrow = { team, player: personal ? victim : null }
      log(r, {kind: 'freeThrow', team, player: personal ? victim : undefined,
        value: count, rule: '5', text: 'FREE THROW AWARDED'})
    }
  }
  const lostBall = sideOf(r, p.player) === r.possession
  endPlay(r, team, p.text!, p.rule, lostBall ? p.player : undefined)
  if (whistle?.penalty) {
    whistle.accepted = {personal:personal ? victim : null, technical:technical ? team : null, turnover:lostBall}
    r.review = whistle
  }
  r.penalty = null
  if (!r.clock && !r.freeThrow) closePeriod(r)
  return true
}

export function canChallenge(r: RefState, team: TeamId, _computer = false): boolean {
  return !!r.review && r.review.result !== 'overturned' && r.wrong[team] < 2 &&
    (r.phase === 'stoppage' || r.phase === 'period' || r.phase === 'final')
}

/** Only contrary evidence can reverse a whistle. Missing measurements, an
 * unrelated contact and subjective calls without contrary facts all stand. */
function contradictsPenalty(review: Review) {
  const p = review.penalty, c = review.fact
  if (!p || !c || c.player !== p.player || c.tick !== review.callTick) return false
  if (p.kind === 'screen')
    return c.kind === 'collision' && c.action === 'screen' && !c.crowded && (c.forced || c.moved === false)
  if (p.kind === 'foul')
    return c.kind === 'collision' && c.other === p.victim && (c.interference === false || c.intentional === false)
  if (p.kind === 'hands' || p.kind === 'np')
    return c.kind === 'touch' && !c.delay && c.part === 'hands' && (c.action === 'bdt' || c.intentional === false)
  if (p.kind !== 'grounding') return false
  if (p.rule === '7' && c.kind === 'touch' && c.action === 'save' && c.feet) {
    // The live official sees the surface tag. Review uses raw sole locations.
    const onBlack = c.feet.some(f => planted(f) && f.x*f.x + f.y*f.y <= COURT.black**2)
    const validLeap = c.feet.every(f => !planted(f)) &&
      c.launch?.every(f => planted(f) && f.x*f.x + f.y*f.y <= COURT.springs**2)
    return (c.part !== 'hands' && onBlack) || validLeap
  }
  if (p.rule !== '8.1' || c.down) return false
  if (c.kind === 'land') return c.grassOnly || c.contested
  if (c.kind === 'catch' || c.kind === 'release')
    return c.grassOnly || c.contested || c.feet?.every(f => !planted(f) || f.z > 0)
  return false
}

function preciseForwarding(s: Shot) {
  return s.action !== 'spens' && s.line != null && s.launch != null && front(s.launch) > s.line
}

/** Keep a settled quarter or final if the corrected score leaves its outcome
 * unchanged. Only a new winner or a newly tied game needs another decision. */
function settleReviewClock(r: RefState, phase: RefState['phase'], winner: TeamId | null) {
  if (r.clock || r.config.mode !== 'league' || r.phase === 'final') return
  if (phase === 'period' && (r.period < 4 || r.score[0] === r.score[1])) r.phase = 'period'
  else if (winner != null && r.score[winner] > r.score[other(winner)]) {
    r.phase = 'final'
    r.winner = winner
  } else closePeriod(r)
}

function overturnPenalty(r: RefState, review: Review, team: TeamId) {
  const p = review.penalty!, applied = review.accepted
  if (applied) {
    if (applied.personal != null) r.personal[applied.personal]--
    if (applied.technical != null) r.teamInfractions[applied.technical]--
    if (applied.personal != null || applied.technical != null) stat(r, p.player, 'fouls', -1)
    if (applied.turnover) stat(r, p.player, 'turnovers', -1)
  }
  r.penalty = r.freeThrow = null
  r.penaltyGoal = false
  review.result = 'overturned'
  review.text = 'NO PENALTY'
  r.clock = review.clock
  if (review.crossing) {
    // A complete, already released shot can cross later in the whistle tick.
    // Apply the ordinary scoring rules exactly once, including the inbound.
    r.phase = r.penaltyPhase
    if (r.clockTick != null) r.clockTick = r.tick
    r.winner = null
    award(r, {...review.crossing, forwarded:preciseForwarding(review.crossing)})
    if (r.review) review.text += ' • ' + r.review.text
  } else {
    if (r.phase === 'stoppage') stop(r, team, review.text, review.rule, null)
    r.possession = team
    r.restartPlayer = activePlayer(r, team)
  }
  r.review = review
  log(r, {kind:'review', player:p.player, team, rule:review.rule,
    text:'OVERTURNED • NO PENALTY', restart:r.possession})
}

export function challenge(r: RefState, team: TeamId, computer = false): boolean {
  if (!canChallenge(r, team, computer) || !r.review) return false
  const review = r.review
  const phase = r.phase, winner = r.winner
  if (review.penalty && sideOf(r, review.penalty.player) === team && contradictsPenalty(review)) {
    overturnPenalty(r, review, team)
    settleReviewClock(r, phase, winner)
    return true
  }
  const s = review.shot
  // Live calls have an observation tolerance. A review remeasures the actual
  // feet at full stored precision, even if players have since landed or moved.
  if (s && s.team !== team && preciseForwarding(s)) {
    review.result = 'overturned'
    review.text = 'FORWARDING • NO SCORE'
    review.rule = '2.3'
    review.tick = shotFrame(s)
    r.winner = null
    r.phase = 'stoppage'
    r.possession = team
    r.restartPlayer = activePlayer(r, team)
    r.clock = review.clock
    log(r, {kind: 'review', team: s.team, player: s.player, value: -s.value, stat: 'void',
      rule: '2.3', text: 'OVERTURNED • FORWARDING', restart: team})
    if (s.assist != null) stat(r, s.assist, 'assists', -1)
    if (s.instant) stat(r, s.player, 'specials', -1)
    stat(r, s.player, 'turnovers')
    settleReviewClock(r, phase, winner)
    return true
  }
  review.result = 'upheld'
  r.wrong[team] = computer ? 2 : r.wrong[team] + 1
  log(r, {kind: 'review', team, text: 'CALL STANDS', rule: '10.4'})
  return false
}

export function requestTimeout(r: RefState, team: TeamId) {
  if (r.timeout !== null || r.penalty || r.possession !== team || !r.timeouts[team] ||
    (r.phase !== 'stoppage' && r.phase !== 'inbound')) return false
  r.timeouts[team]--
  r.timeout = team
  log(r, {kind: 'timeout', team, text: 'TIMEOUT', rule: '10.3'})
  return true
}
export function closeTimeout(r: RefState) { r.timeout = null }
export function officialStop(r: RefState, type: 'referee' | 'injury' | 'false injury' | 'resume') {
  if (r.phase === 'final') return
  r.timeout = type === 'referee' || type === 'injury' ? type : null
  log(r, {kind: 'timeout', text: type.toUpperCase(), rule: '10.3'})
}

function awaitingLanding(r: RefState, id: PlayerId) {
  if (r.block?.player === id) return true
  // A catch may have cleared r.shot, while the original shot or an outlet
  // is still awaiting a ruling. A later jump has its own landing.
  return r.landed[id] == null && [r.shot, r.block?.shot, r.block?.through].some(
    shot => shot?.player === id && r.launchTick[id] <= shot.tick)
}

/** The replacement occupies the same spot in the ongoing play. Keep historical
 * touches, assist credit, box scores and personal foul counts with their owners. */
function transferPlay(r: RefState, from: PlayerId, to: PlayerId) {
  const release = r.lastRelease
  const recovering = release?.player === from &&
    (release.action === 'bobble' || release.action === 'explosion' || release.action === 'clamp')
  if (recovering) release.player = to
  if (recovering || r.holder === from || r.mustBobble === from) {
    r.hands[to] ||= r.hands[from]
    if (r.lastHand === from) r.lastHand = to
  }
  if (r.holder === from) r.lastTouch = to
  for (const key of ['restartPlayer','holder','mustBobble','explosion','clamp','outsidePickup'] as const)
    if (r[key] === from) r[key] = to

  const move = <T>(slots: T[], empty: T) => {
    slots[to] = slots[from]
    slots[from] = empty
  }
  move(r.launch, null)
  move(r.landed, null)
  move(r.launchTick, -1)
  move(r.lines, null)
  move(r.lineTick, -1)
  move(r.lineAwait, false)
}

export function substitute(r: RefState, outId: PlayerId, inId: PlayerId): boolean {
  const idx = r.active.indexOf(outId)
  const interval = r.phase === 'period' && !r.penalty && !r.freeThrow
  const required = r.benRequired || (interval && r.period < 4)
  if ((!interval && r.timeout == null && r.phase !== 'freeThrow' && !r.freeThrow) ||
      idx < 0 || !Number.isInteger(inId) || inId < 0 || inId >= r.stats.length || r.active.includes(inId) ||
      sideOf(r, outId) !== sideOf(r, inId) || r.freeThrow?.player === outId || r.shooter === outId ||
      awaitingLanding(r, outId) || (required && r.config.ben === outId)) return false
  r.active[idx] = inId
  transferPlay(r, outId, inId)
  log(r, {kind: 'sub', player: inId, team: sideOf(r, inId), text: 'SUBSTITUTION', rule: '10.3'})
  return true
}

/** Call after all contacts of this fixed step. A released shot survives the horn. */
export function tickRef(r: RefState, tick: number, rollingSurface?: Surface) {
  r.tick = tick
  if (rollingSurface) clockSurface(r, rollingSurface)
  clockTo(r, tick)
  if (r.timeout !== null || r.phase === 'final' || r.phase === 'period') return
  if (r.config.mode === 'league' && r.clock === 0 && !r.penalty && !r.freeThrow &&
    (r.phase === 'play' || r.phase === 'stoppage')) {
    const pending = r.block?.shot ?? r.shot
    if (!pending || tick - pending.tick > PRESET.hornSeconds * HZ) closePeriod(r)
    return
  }
  if (r.phase === 'stoppage') return
  if (r.phase === 'inbound' && tick - r.startTick >= HZ * PRESET.delaySeconds && r.holder != null) {
    callPenalty(r, {kind:'technical', player:r.holder, text:'DELAY OF GAME', rule:'6.3'})
    return
  }
  if (r.attempt) {
    if (r.attempt.released && r.shot && r.attempt.missTick == null &&
        tick - r.shot.tick > PRESET.hornSeconds * HZ) {
      finishAttempt(r)
      return
    }
    if (r.attempt.missTick != null && tick - r.attempt.missTick >= PRESET.openingSeconds * HZ)
      finishAttempt(r)
    return
  }
  if (r.holder != null && r.groundDeadline !== null && tick > r.groundDeadline) {
    callPenalty(r, {kind: 'grounding', player: r.holder})
    return
  }
  if (r.groundTick != null && r.entitled != null && tick - r.groundTick >= PRESET.saveSeconds * HZ)
    endPlay(r, r.entitled, 'OUT OF BOUNDS', '7',
      r.shot == null && r.lastTouch != null && sideOf(r, r.lastTouch) !== r.entitled ? r.lastTouch : undefined)
}
