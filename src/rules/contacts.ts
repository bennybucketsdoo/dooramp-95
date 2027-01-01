import { COURT, HZ, PRESET } from '../preset.ts'
import { other } from '../shared.ts'
import type { Feet } from '../shared.ts'
import { award, callPenalty, clockSurface, endPlay, openingResult, resolvePenalty, through } from './book.ts'
import { attemptLanding, blockLanding, defendShot, inGoalArea, miss, releaseShot } from './shots.ts'
import { black, clearHands, clearLines, footCopy, front, log, planted, recordHand, sideOf, stat, towardDome, tramp } from './state.ts'
import type { Fact, RefState } from './state.ts'

function enter(r: RefState) {
  if (r.phase === 'inbound') {
    r.phase = 'play'
    r.benRequired = false
  }
}
function gainTeamControl(r: RefState, id: number) {
  if (r.possession === sideOf(r, id)) return
  r.possession = sideOf(r, id)
  clearHands(r)
  clearLines(r)
  r.mustBobble = r.passer = r.explosion = null
  r.bobbleReleased = r.touchedDown = false
}
function live(r: RefState, id: number) {
  enter(r)
  gainTeamControl(r, id)
  r.inbound = r.firstJump = false
  r.outsideBobbles = 0
  r.holder = r.kicker = r.groundTick = r.entitled = null
  if (r.status !== 'live') {
    r.status = 'live'
    log(r, {kind: 'status', text: 'LIVE', player: id, team: sideOf(r, id), rule: '1.1'})
  }
}
function pop(r: RefState, c: Fact, id: number) {
  r.lastTouch = id
  r.holder = null
  if (!r.mat || (c.part !== 'knee' && c.part !== 'head') || c.before.z >= 0 || c.after.z <= 0) {
    const text = !r.mat ? 'NEED MAT' : c.before.z >= 0 ? 'UP AND UP' : 'UP AND DOWN'
    return callPenalty(r, {kind: 'other', text, rule: '1.1', player: id})
  }
  r.shot = null
  live(r, id)
}
function setLine(r: RefState, id: number, feet: Feet) {
  r.lines[id] = front(feet)
  r.lineTick[id] = r.tick
  r.lineAwait[id] = false
}
function land(r: RefState, c: Fact, id: number) {
  const feet = c.feet
  if (!feet || c.grassOnly) return
  const staggered = r.landed[id] != null
  r.landed[id] = footCopy(feet)
  if (r.block?.player === id) {
    blockLanding(r, id, feet)
    if (r.phase !== 'play') return
  }
  // After the horn only the legality of the block remains at issue. Landing
  // with the rebounded ball cannot create a new grounding foul or possession.
  if (r.config.mode === 'league' && !r.clock && !r.attempt) return
  if (r.shooter === id && r.attempt && r.attempt.landed == null) {
    attemptLanding(r, feet)
    return
  }
  if (r.outsidePickup === id) {
    const team = sideOf(r, id)
    if (feet.every(f => f.surface === 'ground')) endPlay(r, team, 'INBOUND', '7')
    else callPenalty(r, {kind: 'grounding', player: id, text: 'LAND OUTSIDE', rule: '7'})
    return
  }
  if (r.lineAwait[id] && feet.some(planted)) setLine(r, id, feet)
  else if (staggered && r.lineTick[id] >= 0 && r.tick - r.lineTick[id] <= PRESET.lineStaggerTicks &&
      !c.deliberateStep && r.lines[id] != null) {
    r.lines[id] = Math.max(r.lines[id]!, front(feet))
  }
  if (r.mustBobble === id && r.bobbleReleased && r.holder !== id) {
    r.touchedDown = true
    r.mustBobble = null
  }
  if (r.holder !== id) return
  if(c.groundKick && feet.some(tramp)){
    // Bringing a non-live ball onto the bed by the shoe completes entry.
    // The kick still needs the ball settled and a legal foot position.
    if(r.inbound && r.status!=='live' && r.possession===sideOf(r,id)){
      enter(r)
      r.inbound=r.firstJump=false
    }
    return
  }
  if(c.groundPop && r.status!=='live' && r.possession===sideOf(r,id) && feet.some(tramp)){
    enter(r)
    r.inbound=false
    // Only the grounded run-in may finish a short step off the springs.
    r.groundDeadline=r.tick+(r.firstJump && r.launchTick[id]<0?Math.round(HZ*.5):PRESET.recoveryTicks)
    return
  }
  if (r.clamp === id) {
    if (feet.some(f => f.surface === 'ground')) callPenalty(r, {kind:'grounding',player:id})
    return
  }
  if (r.inbound && !feet.some(tramp)) return
  enter(r)
  const steppingOn = r.inbound && r.firstJump && r.launchTick[id] < 0
  r.inbound = false
  // Walking on is allowed. The next landing requires an actual loose ball.
  const exception = steppingOn || c.contested || (c.stolen && c.jumpAttempt) ||
    (!r.firstJump && (r.explosion === id || c.shooting || c.rising))
  if (!exception || (feet.some(f => f.surface === 'ground') && !steppingOn && !c.contested))
    return callPenalty(r, {kind: 'grounding', player: id,
      text: r.firstJump ? 'FIRST JUMP • BOBBLE' : 'GROUNDING'})
  r.explosion = null
  r.groundDeadline = r.tick + PRESET.recoveryTicks
}
function launch(r: RefState, c: Fact, id: number) {
  const feet = c.feet ?? c.launch
  if (feet) r.launch[id] = footCopy(feet)
  r.launchTick[id] = c.tick
  r.landed[id] = null
  if (r.holder === id) {
    r.groundDeadline = null
    if (feet?.some(tramp)) {
      enter(r)
      r.inbound = false
    }
  }
}
function boundary(r: RefState, c: Fact) {
  r.out = c.kind === 'outside'
  if (r.out) return
  r.entitled = r.groundTick = r.outsidePickup = null
  r.crossed = true
  // A carrier may still balance on the ring or throw back out before landing.
}
function bounce(r: RefState, c: Fact) {
  if (r.attempt?.released) miss(r)
  switch (c.surface) {
    // A wall changes the flight only. Preserve the release, hand history
    // and eligibility until the next player or playing surface intervenes.
    case 'wall': case 'ring': return
    case 'dome': case 'bar':
      if (r.kicker != null) live(r, r.kicker)
      return
    case 'mat': case 'springs':
      enter(r)
      clockSurface(r, c.surface)
      r.inbound = false
      r.shot = r.kicker = r.groundTick = r.entitled = null
      if (!r.mat && r.status !== 'live') log(r, {kind:'status', text:'POP UP', rule:'1.1'})
      r.mat = true
      // A loose outside kick or bounce pass is hand-eligible only until it
      // hits the trampoline. This does not invalidate an ordinary inbound.
      if (r.recovery) r.status = 'dead'
      r.recovery = false
      return
    case 'ground': {
      clockSurface(r, c.surface)
      if (r.inbound) {
        if (r.outsidePass && r.crossed)
          endPlay(r, other(r.possession), 'DROPPED INBOUND', '6.3', r.lastTouch ?? undefined)
        else {
          r.recovery = true
          r.status = 'half'
        }
        return
      }
      // A legal shot survives a ground bounce. No new hand control is granted.
      r.status = 'dead'
      r.mat = false
      r.out = true
      r.kicker = null
      r.groundTick ??= r.tick
      r.entitled ??= other(r.lastTouch == null ? r.possession : sideOf(r, r.lastTouch))
      return
    }
  }
}
function acquire(r: RefState, c: Fact, id: number) {
  const feet = c.feet ?? r.landed[id]
  const launchFeet = c.launch ?? r.launch[id]
  const grounded = !!feet?.some(planted) && !c.grassOnly
  const team = sideOf(r, id)
  const opposition = team !== r.possession
  const previous = r.lastRelease
  const self = previous?.player === id && (previous.action === 'bobble' || previous.action === 'explosion')
  const exploding = self && previous.action === 'explosion' && previous.descending &&
    c.tick > previous.tick && c.tick - previous.tick <= PRESET.explosionTicks
  const clamping = c.action === 'clamp' && c.part === 'legs'
  if (clamping && r.status !== 'live') {
    if (c.p.z > 1.2 || r.entitled != null && team !== r.entitled)
      return callPenalty(r,{kind:'other',player:id,text:'GROUND CATCH REQUIRED',rule:'4.3'})
    enter(r)
    r.inbound = r.firstJump = false
    r.entitled = r.groundTick = r.groundDeadline = null
  }
  const yardLaunch = !grounded && (c.fromOutside || launchFeet?.every(f => f.surface === 'ground'))
  const pickup = r.entitled === team && r.out
  if (pickup) {
    if (grounded && feet?.some(tramp)) return callPenalty(r, {
      kind:'grounding', player:id, rule:'7', text:'PICK UP OUTSIDE'})
    if (grounded) return endPlay(r, team, 'INBOUND', '7')
    r.outsidePickup = id
  } else if (!clamping && r.status === 'dead' && !yardLaunch && !r.attempt)
    return callPenalty(r, {kind: opposition ? 'np' : 'hands', player: id})
  if (r.status === 'half' && opposition && !pickup && !clamping) {
    const legalIntercept = r.inbound && !grounded && launchFeet?.every(tramp) &&
      (r.crossed || Math.hypot(c.p.x, c.p.y) <= COURT.ring)
    if (!legalIntercept) return callPenalty(r, {kind: 'np', player: id, text: 'PRE-POP HANDS'})
  }
  if (grounded && !r.inbound && !pickup && !clamping && !c.contested) {
    const ownKnee = c.groundPop && r.status==='live' && r.lastTouch===id && !opposition && feet?.some(tramp)
    const recovering = ownKnee || self && c.tick > previous.tick
    if (feet?.some(f => f.surface === 'ground') ||
        !(exploding || recovering || c.rising || c.shooting || (c.stolen && c.jumpAttempt)))
      return callPenalty(r, {kind: 'grounding', player: id})
    r.groundDeadline = r.tick + PRESET.recoveryTicks
  }
  const rebound = r.shot != null || c.action === 'rebound'
  const toward = towardDome(c.p, c.before)
  if (rebound) stat(r, id, 'rebounds')
  else if (opposition && !pickup) stat(r, id, 'steals')
  gainTeamControl(r, id)
  if (opposition && toward && r.status === 'live' && !clamping) {
    r.mustBobble = id
    r.bobbleReleased = r.touchedDown = false
    log(r, {kind:'status', team, player:id, text:'BOBBLE OR PASS', rule:'9.3'})
  }
  if (yardLaunch && !r.inbound && !pickup) {
    r.status = 'half'
    r.mat = false
    r.mustBobble = null
  }
  if (!self && !clamping && r.status === 'live') {
    r.lines[id] = null
    if (grounded && feet) setLine(r, id, feet)
    else r.lineAwait[id] = true
  }
  if (rebound) r.passer = null
  if (r.attempt && r.openingRebound) r.attempt.missTick = null
  if (r.inbound && (grounded ? feet?.some(tramp) : Math.hypot(c.p.x, c.p.y) <= COURT.springs)) {
    enter(r)
    r.inbound = false
    r.firstJump = true
    if (grounded) r.groundDeadline = r.tick + PRESET.recoveryTicks
  }
  if (!clamping) recordHand(r, id)
  r.explosion = exploding ? id : null
  r.clamp = clamping ? id : null
  r.holder = r.lastTouch = id
  r.shot = r.lastRelease = r.kicker = r.groundTick = null
  r.recovery = false
}
function release(r: RefState, c: Fact, id: number, held: boolean) {
  const action = c.action ?? 'pass'
  const grounded = c.feet?.some(planted) && !c.grassOnly
  const matDrop = c.groundPop && action==='mat' && r.status!=='live' && c.feet?.some(tramp) && c.after.z<0
  // Voluntarily letting go is distinct from a bobble. Nobody can catch
  // this ball with their hands until it hits the bed and is popped again.
  // Keep the existing line until a legal catch establishes the new one.
  if (action==='drop' && held && r.phase==='play' && r.status==='live' &&
      !r.inbound && !r.attempt && r.mustBobble!==id && c.part==='hands' && c.after.z<0) {
    r.status='dead'
    r.mat=false
    r.passer=null
    log(r,{kind:'status',text:'DROP',player:id,team:sideOf(r,id),rule:'1.1'})
  } else if (!r.inbound && grounded && !matDrop && action !== 'clamp' && !c.contested && !c.stolen)
    return callPenalty(r, {kind:'grounding', player:id})
  const hand = c.part == null || c.part === 'hands'
  const launchFeet = c.launch ?? r.launch[id]
  if (hand) recordHand(r, id)
  if (action === 'bobble' || action === 'explosion') {
    if (launchFeet?.every(f => f.surface === 'ground') && !r.inbound && ++r.outsideBobbles > 1)
      return callPenalty(r, {kind:'other', player:id, rule:'7', text:'ONE OUTSIDE BOBBLE'})
    if (r.mustBobble === id) r.bobbleReleased = action === 'bobble'
  }
  if (action === 'pass' || action === 'inbound') {
    r.passer = id
    r.mustBobble = null
    if (r.inbound) {
      r.outsidePass = !!c.outsidePass
      r.crossed = Math.hypot(c.p.x, c.p.y) <= COURT.ring
    }
  }
  enter(r)
  r.firstJump = false
  r.holder = r.groundDeadline = r.explosion = r.clamp = null
  r.lastTouch = id
  r.lastRelease = {player:id, action, tick:c.tick, descending:c.descending ?? c.before.z < 0}
}
function contactOffCourt(r: RefState, c: Fact, id: number) {
  const feet = c.feet ?? r.landed[id]
  const takeoff = c.launch ?? r.launch[id]
  const partHands = c.part === 'hands'
  const airborne = !feet?.some(planted)
  const pullback = !partHands && !!feet?.some(black)
  const legalAir = airborne && !!takeoff?.every(tramp)
  if (c.down && !(r.out && (pullback || legalAir))) {
    callPenalty(r, {kind:'grounding', player:id})
    return true
  }
  if (!r.out || r.inbound || c.action !== 'save') return false
  if (r.entitled === sideOf(r, id) && c.part === 'foot') {
    r.lastTouch = id
    return true
  }
  if (!pullback && !legalAir) {
    callPenalty(r, {kind:'grounding', player:id, rule:'7', text:'OUTSIDE SAVE'})
    return true
  }
  r.shot = null
  r.lastTouch = id
  return true
}
function collision(r: RefState, c: Fact) {
  if (c.fan && c.interference && c.affected != null) {
    if (r.shot && r.shot.team === c.affected && r.shot.toward && r.shot.value < 3)
      award(r, r.shot, 'FAN INTERFERENCE')
    else endPlay(r, c.affected, 'FAN INTERFERENCE', '8.6')
    return
  }
  if (c.player == null) return
  const player = c.player, victim = c.other
  if (c.technical || c.delay) {
    if (c.official) callPenalty(r, {kind:'technical', player, rule:c.delay ? '6.3' : '8.3'})
  } else if (c.action === 'screen') {
    if (c.crowded || (c.moved && !c.forced)) callPenalty(r, {kind:'screen', player, victim})
  } else if (c.intentional && victim != null && c.interference) {
    const teammate = sideOf(r, player) === sideOf(r, victim)
    callPenalty(r, {kind:teammate ? 'other' : 'foul', player, victim,
      rule:'8.2', text:teammate ? 'ILLEGAL CONTACT' : 'CONTACT FOUL'})
  }
}

/** Consume a fact exactly once, in tick / sub-tick order. The same path is
 * used by AI, humans, deterministic input playback, and isolated fixtures. */
export function officiate(r: RefState, c: Fact): void {
  const previous = r.review
  applyFact(r, c)
  if (r.review && r.review !== previous && r.review.callTick === c.tick)
    r.review.fact = structuredClone(c)
}
function applyFact(r: RefState, c: Fact): void {
  const id = c.player
  if (r.penalty && c.kind === 'goal') return through(r, c)
  if ((r.penalty?.kind === 'foul' || r.penalty?.kind === 'screen') &&
    id != null && sideOf(r, id) !== sideOf(r, r.penalty.player) &&
    c.intentional && (c.kind === 'release' || c.kind === 'touch')) resolvePenalty(r, false)
  if (r.phase === 'final' || r.phase === 'period' || r.phase === 'stoppage') return
  r.tick = c.tick
  if (c.kind === 'collision') {
    // Only interference with the outstanding shot can affect a play after zero.
    if (r.config.mode === 'league' && r.phase === 'play' && !r.clock && !(c.fan && r.shot)) return
    return collision(r, c)
  }
  if (c.kind === 'goal') return through(r, c)
  if (c.kind === 'bounce') return bounce(r, c)
  if (c.kind === 'outside' || c.kind === 'return') return boundary(r, c)
  if (id == null) return
  if (c.kind === 'launch') return launch(r, c, id)
  if (c.kind === 'land') return land(r, c, id)
  // A physical release is still a release if the attempt is illegal. This
  // matters when the other side declines the call and the ball stays loose.
  const held = r.holder === id
  if (c.kind === 'release' && held) {
    r.holder = r.groundDeadline = null
    r.lastTouch = id
  }
  if (r.attempt && r.shooter !== id) {
    if (r.phase === 'opening') openingResult(r, true, 'INTERFERENCE')
    else if (sideOf(r, id) !== r.possession)
      callPenalty(r, {kind:'other', player:id, text:'FREE THROW INTERFERENCE', rule:'5'})
    return
  }
  if (r.config.mode === 'league' && !r.clock && !r.attempt && r.phase === 'play') {
    if (r.shot && sideOf(r, id) !== r.shot.team) defendShot(r, c, id)
    if (c.kind === 'catch' && r.phase === 'play') {
      r.holder = id
      r.shot = null
    }
    return
  }
  // In the goal area a kick, tip or save can interfere just like a swat.
  if (r.shot && r.shot.team !== sideOf(r,id) && c.kind === 'touch' && inGoalArea(c) &&
      (r.shot.value===3 || (r.shot.toward && towardDome(c.p,c.before)))) {
    r.lastTouch = id
    if (defendShot(r,c,id)) return
  }
  if (contactOffCourt(r, c, id)) return
  if (c.delay && c.intentional) return callPenalty(r, {kind:'np', player:id})
  if (r.shot && r.shot.team !== sideOf(r, id) && (c.kind === 'catch' || c.action === 'block' ||
    c.action === 'bdt' || c.action === 'deflect' || c.deliberateOwnGoal || c.controlled)) {
    r.lastTouch = id
    if (defendShot(r, c, id)) return
  }
  if (c.action === 'bdt' || (c.part === 'hands' && c.intentional === false && c.kind === 'touch')) {
    r.lastTouch = id
    if (r.shot?.team === sideOf(r, id)) r.shot = null
    return
  }
  if (c.kind === 'catch' || c.controlled) return acquire(r, c, id)
  if (c.action === 'pop') return pop(r, c, id)
  if (c.shot || c.action === 'shot' || c.action === 'header' ||
    c.action === 'kick' || c.action === 'rear' || c.action === 'spens' ||
    (c.action === 'tip' && c.kind === 'release')) return releaseShot(r, c, id)
  if (c.kind === 'release') return release(r, c, id, held)
  r.lastTouch = id
  if (c.part === 'hands' && c.intentional !== false) {
    if (r.status === 'dead' || (r.status === 'half' && sideOf(r, id) !== r.possession)) {
      const defensive = sideOf(r, id) !== r.possession && c.action !== 'block'
      return callPenalty(r, {kind:defensive ? 'np' : 'hands', player:id})
    }
    recordHand(r, id)
  }
}
