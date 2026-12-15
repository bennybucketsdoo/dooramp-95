import { HZ, PRESET } from '../preset.ts'
import { other, teamOf } from '../shared.ts'
import type { PlayerId, TeamId } from '../shared.ts'
import { activePlayer, front, log, stat } from './state.ts'
import type { Fact, Penalty, RefState, Shot } from './state.ts'

function resetPlay(r: RefState, player: PlayerId, tick: number) {
  r.tick = r.startTick = r.clockTick = tick
  r.possession = teamOf(player)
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
  r.lines.fill(null)
  r.lineAwait.fill(false)
  r.lineTick.fill(-1)
  r.launch.fill(null)
  r.landed.fill(null)
  r.launchTick.fill(-1)
  r.hands.fill(false)
}

export function beginInbound(r: RefState, team = r.possession, player?: PlayerId, tick = r.tick) {
  if (r.phase === 'final') return
  if (r.penalty) {
    resolvePenalty(r, true)
    team = r.possession
  }
  if (r.freeThrow) return
  const candidate = r.benRequired ? r.config.ben : player ?? r.restartPlayer
  const id = candidate != null && teamOf(candidate) === team && r.active.includes(candidate)
    ? candidate : activePlayer(r, team)
  resetPlay(r, id, tick)
  r.phase = 'inbound'
  r.inbound = r.firstJump = true
  r.restartPlayer = id
  r.hands[id] = true
  log(r, {kind: 'restart', team, player: id, text: 'INBOUND', rule: '6.2'})
}

function setAttempt(r: RefState, id: number, opening: boolean, tick: number) {
  resetPlay(r, id, tick)
  r.benRequired = false
  r.phase = opening ? 'opening' : 'freeThrow'
  r.shooter = id
  r.attempt = { released: false, landed: null, through: false, reboundShot: false, missTick: null }
  log(r, {kind: r.phase, team: teamOf(id), player: id,
    text: opening ? 'SHOOT FOR BALL' : 'FREE THROW', rule: opening ? '10.1' : '5'})
}
export function beginOpening(r: RefState, shooter: PlayerId, tick = r.tick) {
  if (r.phase !== 'final' && r.active.includes(shooter)) setAttempt(r, shooter, true, tick)
}
export function beginFreeThrow(r: RefState, shooter?: PlayerId, tick = r.tick): boolean {
  if (r.penalty) resolvePenalty(r, true)
  const ft = r.freeThrow
  if (!ft) return false
  const id = shooter ?? ft.player ?? activePlayer(r, ft.team)
  if (!r.active.includes(id) || teamOf(id) !== ft.team || (ft.player != null && id !== ft.player))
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
  const delta = Math.max(0, tick - r.clockTick)
  r.clockTick = tick
  if (r.phase === 'play' && r.config.mode === 'league' && r.timeout == null)
    r.clock = Math.max(0, r.clock - delta)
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
function forceBen(r: RefState, fallback: TeamId) {
  const ben = r.config.ben
  if (ben == null || r.period > 4) return activePlayer(r, fallback)
  if (!r.active.includes(ben)) {
    const idx = r.active.findIndex(id => teamOf(id) === teamOf(ben))
    if (idx >= 0) {
      r.active[idx] = ben
      log(r, {kind: 'sub', team: teamOf(ben), player: ben, text: 'BEN STARTS', rule: '10.2'})
    }
  }
  return ben
}
export function nextPeriod(r: RefState, otShooter?: PlayerId) {
  if (r.phase !== 'period') return
  r.period++
  const ot = r.period > 4
  r.clock = Math.round(HZ * (ot ? r.config.overtime : r.config.quarter))
  if (r.period === 3) r.timeouts = [1, 1]
  if (ot) {
    const alternate = (r.period % 2 === 1 ? 0 : 1) as TeamId
    beginOpening(r, otShooter != null && r.active.includes(otShooter)
      ? otShooter : activePlayer(r, alternate))
  } else {
    const id = forceBen(r, r.period === 4 ? r.openingTeam : other(r.openingTeam))
    r.benRequired = r.config.ben != null
    beginInbound(r, teamOf(id), id)
  }
}

/** Leave the final play available for replay and review until a restart. */
function stop(r: RefState, team: TeamId, text: string, rule: string, shot: Shot | null) {
  clockTo(r, r.tick)
  r.benRequired = false
  r.stoppedAt = r.tick
  r.phase = 'stoppage'
  r.possession = team
  r.restartPlayer = activePlayer(r, team)
  r.review = { tick: shot?.launchTick ?? r.tick, callTick: r.tick, result: 'pending',
    text, rule, shot, clock: r.clock }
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
  log(r, {kind: 'call', text, rule, player, team: player == null ? undefined : teamOf(player),
    restart: team})
  stop(r, team, text, rule, null)
}
export function openingResult(r: RefState, made: boolean, reason?: string) {
  if (r.phase !== 'opening') return
  const id = forceBen(r, made ? r.possession : other(r.possession))
  const team = teamOf(id)
  const text = r.config.ben != null && r.period <= 4
    ? 'BEN INBOUNDS' : reason ?? (made ? 'WON POSSESSION' : 'OTHER SIDE INBOUNDS')
  if (r.period === 1) r.openingTeam = team
  log(r, {kind: 'opening', team, player: id, text, rule: '10.1', restart: team})
  stop(r, team, text, '10.1', null)
  r.benRequired = r.config.ben != null && r.period <= 4
  r.restartPlayer = id
}
export function finishAttempt(r: RefState) {
  if (r.phase === 'opening') openingResult(r, false)
  else if (r.phase === 'freeThrow') endPlay(r, other(r.possession), 'FREE THROW MISSED', '5')
}
export function award(r: RefState, shot: Shot, reason?: string) {
  if (r.phase === 'stoppage' || r.phase === 'period' || r.phase === 'final') return
  if (shot.opening) {
    const valid = shot.fromTramp && !shot.forwarded
    openingResult(r, valid, valid ? undefined : 'INVALID REBOUND')
    return
  }
  const { player, team, value, instant, assist } = shot
  const restart = other(team)
  if (!shot.fromTramp || shot.forwarded) {
    const rule = shot.forwarded ? '2.3' : '4.1'
    const text = shot.forwarded ? 'FORWARDING • NO SCORE' : 'OUTSIDE • NO SCORE'
    endPlay(r, restart, text, rule, player)
    if (r.review) r.review.tick = shot.launchTick
    return
  }
  const rule = reason ? '9.1' : instant ? '4.5' : shot.free ? '5' : '4.' + (value + 1)
  const text = reason ?? (instant ? 'INSTANT WIN' : value === 1 ? 'GOOD' : value + ' POINTS')
  log(r, {kind: 'score', team, player, value, text, rule, restart})
  if (assist != null) stat(r, assist, 'assists')
  if (instant) stat(r, player, 'specials')
  stop(r, restart, text, rule, shot)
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
  if (r.penalty) r.penaltyGoal = true
  else settleCrossing(r)
}

const penaltyNames = {
  foul: ['FOUL', '8.2'], technical: ['TECHNICAL', '8.3'], np: ['NO POINTER', '8.5'],
  grounding: ['GROUNDING', '8.1'], hands: ['HANDS', '8.4'], screen: ['ILLEGAL SCREEN', '8.2'],
  other: ['TURNOVER', '8'],
} as const

/** A stoppage preserves all contact state until play-on or acceptance. */
export function callPenalty(r: RefState, p: Penalty) {
  if (r.penalty || r.phase === 'stoppage' || r.phase === 'period' || r.phase === 'final') return
  const [text, rule] = penaltyNames[p.kind]
  if (r.phase === 'opening') {
    const helped = teamOf(p.player) !== r.possession
    openingResult(r, helped, helped ? 'INTERFERENCE' : p.text ?? text)
    return
  }
  clockTo(r, r.tick)
  r.penalty = { ...p, text: p.text ?? text, rule: p.rule ?? rule }
  r.penaltyPhase = r.phase
  r.penaltyGoal = false
  r.review = {tick: r.tick, callTick: r.tick, result: 'pending', shot: null,
    text: r.penalty.text!, rule: r.penalty.rule!, clock: r.clock}
  r.phase = 'stoppage'
  r.stoppedAt = r.tick
  log(r, {kind: 'penalty', text: r.penalty.text!, rule: r.penalty.rule, player: p.player,
    team: teamOf(p.player), restart: other(teamOf(p.player))})
}
export function resolvePenalty(r: RefState, accept: boolean): boolean {
  const p = r.penalty
  if (!p) return false
  r.phase = r.penaltyPhase
  const team = other(teamOf(p.player))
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
  const victim = p.victim != null && teamOf(p.victim) === team ? p.victim : activePlayer(r, team)
  if (personal || technical) {
    const count = personal ? ++r.personal[victim] : ++r.teamInfractions[team]
    stat(r, p.player, 'fouls')
    if (count === 3 || count >= 5) {
      r.freeThrow = { team, player: personal ? victim : null }
      log(r, {kind: 'freeThrow', team, player: personal ? victim : undefined,
        value: count, rule: '5', text: 'FREE THROW AWARDED'})
    }
  }
  const lostBall = teamOf(p.player) === r.possession
  endPlay(r, team, p.text!, p.rule, lostBall ? p.player : undefined)
  r.penalty = null
  if (!r.clock && !r.freeThrow) closePeriod(r)
  return true
}

export function canChallenge(r: RefState, team: TeamId, _computer = false): boolean {
  return !!r.review && r.review.result !== 'overturned' && r.wrong[team] < 2 &&
    (r.phase === 'stoppage' || r.phase === 'period' || r.phase === 'final')
}
export function challenge(r: RefState, team: TeamId, computer = false): boolean {
  if (!canChallenge(r, team, computer) || !r.review) return false
  const review = r.review
  const s = review.shot
  // Live calls have an observation tolerance. A review remeasures the actual
  // feet at full stored precision, even if players have since landed or moved.
  if (s && s.team !== team && s.action !== 'spens' && s.line != null && s.launch &&
      front(s.launch) > s.line) {
    review.result = 'overturned'
    review.text = 'FORWARDING • NO SCORE'
    review.rule = '2.3'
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
    if (r.clock === 0) closePeriod(r)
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
  if (recovering || r.holder === from || r.mustBobble === from) r.hands[to] ||= r.hands[from]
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
  if ((r.timeout == null && r.phase !== 'freeThrow' && !r.freeThrow) ||
      idx < 0 || !Number.isInteger(inId) || inId < 0 || inId >= r.stats.length || r.active.includes(inId) ||
      teamOf(outId) !== teamOf(inId) || r.freeThrow?.player === outId || r.shooter === outId ||
      awaitingLanding(r, outId) || (r.benRequired && r.config.ben === outId)) return false
  r.active[idx] = inId
  transferPlay(r, outId, inId)
  log(r, {kind: 'sub', player: inId, team: teamOf(inId), text: 'SUBSTITUTION', rule: '10.3'})
  return true
}

/** Call after all contacts of this fixed step. A released shot survives the horn. */
export function tickRef(r: RefState, tick: number) {
  r.tick = tick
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
      r.shot == null && r.lastTouch != null && teamOf(r.lastTouch) !== r.entitled ? r.lastTouch : undefined)
}
