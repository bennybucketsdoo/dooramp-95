import { COURT, HZ, PRESET } from '../preset.ts'
import type {
  Action, Body, Contact, Eligibility, Feet, Foot, LineScore, MatchConfig, Pair,
  Phase, PlayerId, RuleEvent, TeamId, V2, Vec,
} from '../shared.ts'

/** Additional evidence comes from the simulation or a recorded official decision.
 * No call uses pixels or a renderer. Omitted physical evidence is not fabricated. */
export interface Evidence {
  shooting?: boolean; rising?: boolean; descending?: boolean; jumpAttempt?: boolean
  down?: boolean; contested?: boolean; stolen?: boolean; deliberateStep?: boolean
  outsidePass?: boolean; pushed?: boolean; clearing?: boolean; parallel?: boolean
  outsideAtJump?:number[]
  attackerOff?: boolean; deliberateOwnGoal?: boolean; zone?: boolean
  interference?: boolean; delay?: boolean; official?: boolean; moved?: boolean; forced?: boolean
  crowded?: boolean; technical?: boolean; fan?: boolean; affected?: TeamId
  shot?: boolean; controlled?: boolean; towardAttacker?: boolean; fromOutside?: boolean
  grassOnly?: boolean; halfCrossing?: boolean; backward?: boolean
}
export type Fact = Contact & Evidence
export type Value = 1 | 2 | 3
export interface Shot {
  player: PlayerId; team: TeamId; value: Value; tick: number; clock: number
  action: Action; part: Body; instant: boolean; toward: boolean; forwarded: boolean
  rack?:'solo'|'alley'
  fromTramp: boolean; line: number | null; launch: Feet | null; launchTick: number
  shooterPosition?:V2; outsideAtJump?:number[]; deliberateBy?:PlayerId
  origin: Vec; velocity: Vec; assist: PlayerId | null; redirected: boolean
  free: boolean; opening: boolean
}
export interface Penalty {
  kind: 'foul' | 'technical' | 'np' | 'grounding' | 'hands' | 'screen' | 'other'
  player: PlayerId; victim?: PlayerId; text?: string; rule?: string
}
export interface Review {
  tick: number; callTick: number
  shot: Shot | null; text: string; rule: string; clock: number
  // The deciding frame can precede the whistle, which can itself precede
  // penalty acceptance. Keep its evidence separate from mutable play state.
  fact?: Fact; penalty?: Penalty; disallowed?: Shot
}
export interface RefState {
  tick: number; config: MatchConfig; phase: Phase; status: Eligibility; clock: number
  period: number; score: Pair<number>; possession: TeamId; holder: PlayerId | null
  lines: (number | null)[]; mat: boolean; hands: boolean[]; lastTouch: PlayerId | null
  lastHand: PlayerId | null
  shot: Shot | null; mustBobble: PlayerId | null; events: RuleEvent[]; stats: LineScore[]
  restartPlayer: PlayerId | null; shooter: PlayerId | null
  freeThrow: {team: TeamId; player: PlayerId | null} | null
  winner: TeamId | null; openingRebound: boolean; active: PlayerId[]; sides: TeamId[]
  timeouts: Pair<number>; review: Review | null
  penalty: Penalty | null; timeout: TeamId | 'referee' | 'injury' | null

  // Administration outlives individual plays.
  openingTeam: TeamId; benRequired: boolean; benSlot: number; personal: number[]; teamInfractions: Pair<number>
  pendingBen?:PlayerId|null // Undefined keeps the current rule. Null turns it off next quarter.
  benchBenNext?:boolean // A confirmed substitution at this break only.
  injured?:PlayerId[] // Ruled out for the rest of this game.
  penaltyPhase: Phase; penaltyGoal: boolean; stoppedAt: number; startTick: number
  // Last accounted tick, or null while waiting for the ball to touch the trampoline.
  clockTick: number | null

  // Individual facts retained only until a new play or change of control.
  launch: (Feet | null)[]; landed: (Feet | null)[]; launchTick: number[]
  lineAwait: boolean[]; lineTick: number[]; firstJump: boolean
  lastRelease: {player: PlayerId; action: Action; tick: number; descending: boolean} | null
  passer: PlayerId | null; explosion: PlayerId | null; clamp: PlayerId | null
  groundDeadline: number | null; bobbleReleased: boolean; touchedDown: boolean
  kicker: PlayerId | null; out: boolean; entitled: TeamId | null; outsideBobbles: number
  outsidePickup: PlayerId | null; inbound: boolean; crossed: boolean; outsidePass: boolean
  recovery: boolean; groundTick: number | null
  attempt: {
    released: boolean; landed: boolean | null; through: boolean
    reboundShot: boolean; missTick: number | null
  } | null
  block: { player: PlayerId; shot: Shot; through: Shot | null; eventIndex: number } | null
}

const oldSix: TeamId[] = [0, 0, 1, 1, 0, 1]
// Headers and kicks use the most recent deliberate hand contact. Other redirects
// retain the individual hand history for the full team possession.
export function recordHand(r: RefState, id: PlayerId) {
  r.hands[id] = true
  r.lastHand = id
}
export function clearHands(r: RefState) {
  r.hands.fill(false)
  r.lastHand = null
}
/** A pending first landing belongs to the possession that earned it. */
export function clearLines(r: RefState) {
  r.lines.fill(null)
  r.lineAwait.fill(false)
  r.lineTick.fill(-1)
}
export const sideOf = (r: Pick<RefState, 'sides'>, id: PlayerId): TeamId => r.sides[id]
export function emptyLine(): LineScore {
  return { made: [0, 0, 0], attempts: [0, 0, 0], assists: 0, rebounds: 0,
    blocks: 0, steals: 0, turnovers: 0, fouls: 0, specials: 0, points: 0 }
}
export type Counted = Exclude<keyof LineScore, 'points' | 'attempts' | 'made'> | 'attempt'

/** Scoring and stats are projections of the same ordered event stream. Review
 * corrections are additive, preserving what the player actually saw on court. */
function applyEvent(book: Pick<RefState, 'score' | 'stats' | 'sides'>, event: RuleEvent) {
  // A forfeit awards an official result without inventing a scorer or
  // erasing individual stats already earned before play ended.
  if(event.kind==='final' && event.rule==='FORFEIT' && event.team!=null){
    book.score[0]=Number(event.team===0)
    book.score[1]=Number(event.team===1)
    return
  }
  const { player, value, stat } = event
  if (player == null) return
  const row = book.stats[player]
  if (event.kind === 'score' || (event.kind === 'review' && stat === 'void')) {
    const n = value ?? 0
    if (Math.abs(n) < 1 || Math.abs(n) > 3) return
    book.score[event.team ?? sideOf(book, player)] += n
    row.points += n
    row.made[Math.abs(n) - 1] += Math.sign(n)
  } else if (event.kind === 'stat' && stat) {
    if (stat === 'attempt' && value) row.attempts[Math.abs(value) - 1] += Math.sign(value)
    else if (stat === 'assists' || stat === 'rebounds' || stat === 'blocks' ||
      stat === 'steals' || stat === 'turnovers' || stat === 'fouls' || stat === 'specials')
      row[stat] += value ?? 1
  }
}
export function reconcile(events: readonly RuleEvent[]) {
  // Even unused reserves need an empty line in the box score. Older journals
  // have no roster header and follow the original six-player ordering.
  const sides = events.find(e => e.sides)?.sides ?? oldSix
  const book = { sides, score: [0, 0] as Pair<number>, stats: sides.map(emptyLine) }
  for (const event of events) applyEvent(book, event)
  return { score: book.score, stats: book.stats }
}
export function log(r: RefState, event: Omit<RuleEvent, 'tick'>) {
  const entry = { tick: r.tick, ...event }
  r.events.push(entry)
  applyEvent(r, entry)
}
export function stat(r: RefState, player: number, name: Counted, value = 1) {
  if (r.phase === 'opening') return
  log(r, { kind: 'stat', stat: name, text: name.toUpperCase(), player, team: sideOf(r, player), value })
}

export const tramp = (f: Foot) => f.surface === 'mat' || f.surface === 'springs'
export const black = (f: Foot) => f.surface === 'mat'
export const planted = (f: Foot) => f.surface !== 'air'
export function front(feet: Feet) {
  return Math.max(...feet.filter(planted).map(f => f.y))
}
export function footCopy(feet: Feet): Feet { return [{...feet[0]}, {...feet[1]}] }

/** §9.1 Horizontal projection, including the full front bar. Ignore height. */
export function towardDome(p: V2, v: V2): boolean {
  if (v.y <= 0) return false
  const t = (COURT.goalY - p.y) / v.y
  if (t >= 0 && Math.abs(p.x + v.x * t) <= COURT.halfWidth) return true
  const dy = COURT.domeY - p.y
  const u = Math.max(0, (dy * v.y - p.x * v.x) / (v.x * v.x + v.y * v.y))
  return (p.x + v.x * u) ** 2 + (dy - v.y * u) ** 2 <= COURT.domeRadius ** 2
}

/** Magnitude of the change due to turning, in ft/s. A faster ball along its
 * original path is still a glancing contact under our §4.6 interpretation. */
export function meaningful(before: Vec, after: Vec): boolean {
  const a = Math.hypot(before.x, before.y, before.z)
  const b = Math.hypot(after.x, after.y, after.z)
  if (!a || !b) return false
  return b * Math.hypot(after.x / b - before.x / a, after.y / b - before.y / a,
    after.z / b - before.z / a) >= PRESET.redirectDelta
}
export function activePlayer(r: RefState, team: TeamId): PlayerId {
  return r.active.find(id => sideOf(r, id) === team) ?? r.sides.indexOf(team)
}
export function ballPrompt(r: RefState) {
  if (r.phase === 'inbound' && r.benRequired) return 'BEN RULE'
  if (r.phase === 'opening') return r.openingRebound ? 'REBOUND' : 'FOR BALL'
  if (r.phase === 'freeThrow') return 'FREE THROW'
  if (r.mustBobble != null) return 'BOBBLE OR PASS'
  if (r.clamp != null || r.shot?.action==='spens') return 'SPENS 2'
  if (r.status === 'live') return 'LIVE'
  return r.mat ? 'POP UP' : 'NEED MAT'
}

/** First possession and later inbounds use the same touch and restart rules. */
export function setInbound(r: RefState, id: PlayerId) {
  r.phase = 'inbound'
  r.inbound = r.firstJump = true
  r.restartPlayer = id
  recordHand(r, id)
  log(r, {kind: 'restart', team: r.possession, player: id,
    text: r.benRequired ? 'BEN RULE' : 'INBOUND', rule: r.benRequired ? '10.2' : '6.2',
    ...(!r.events.length && {sides: [...r.sides]})})
}

export function createRef(config: MatchConfig, openingShooter = 0, sides: TeamId[] = oldSix, benBenchSlot?:0|1): RefState {
  if (sides[config.ben ?? openingShooter] == null || sides[openingShooter] == null)
    throw new RangeError('Opening player is absent from the roster')
  const required = [benBenchSlot == null ? config.ben : null, openingShooter]
  const active = ([0, 1] as const).flatMap(side => {
    const pair = sides.flatMap((owner, id) => owner === side ? [id] : []).slice(0, 2)
    if (pair.length < 2) throw new RangeError('Each team needs two players')
    for (const id of required) {
      if (id == null || sides[id] !== side || pair.includes(id)) continue
      pair[required.includes(pair[1]) ? 0 : 1] = id
    }
    return pair
  })
  // A confirmed pregame swap keeps both chosen starters and gives the
  // replacement the opening inbound. Ben retains that slot for Q2.
  const ben = config.ben
  const benSlot = ben != null && benBenchSlot != null && !active.includes(ben)
    ? 2 * sides[ben] + benBenchSlot : active.indexOf(ben ?? -1)
  const first = ben == null ? openingShooter : active[benSlot]
  const team = sides[first]
  const slots = <T>(value: T): T[] => Array<T>(sides.length).fill(value)
  const r: RefState = {
    tick: 0, config: {...config}, phase: 'opening', status: 'half',
    clock: config.mode === 'classic' ? 0 : Math.round(config.quarter * HZ), period: 1,
    score: [0, 0], possession: team, holder: first, lines: slots(null), mat: false,
    hands: slots(false), lastHand: null, lastTouch: first, shot: null, mustBobble: null,
    events: [], sides: [...sides], stats: sides.map(emptyLine), restartPlayer: null, shooter: null,
    freeThrow: null, winner: null, openingRebound: false, active, timeouts: [1, 1],
    review: null, penalty: null, timeout: null, openingTeam: team,
    benRequired: ben != null && first === ben, benSlot,
    personal: slots(0), teamInfractions: [0, 0], penaltyPhase: 'play', penaltyGoal: false, stoppedAt: 0,
    startTick: 0, clockTick: null,
    launch: slots(null), landed: slots(null), launchTick: slots(-1), lineAwait: slots(false),
    lineTick: slots(-1), firstJump: false, lastRelease: null, passer: null, explosion: null,
    clamp: null, groundDeadline: null, bobbleReleased: false, touchedDown: false,
    kicker: null, out: false, entitled: null, outsideBobbles: 0, outsidePickup: null,
    inbound: false, crossed: false, outsidePass: false, recovery: false, groundTick: null,
    attempt: null, block: null,
  }
  if (ben != null) setInbound(r, first)
  else {
    r.shooter = first
    r.attempt = { released: false, landed: null, through: false, reboundShot: false, missTick: null }
    log(r, {kind: 'opening', text: 'SHOOT FOR BALL', rule: '10.1', team, player: first, sides: [...sides]})
  }
  return r
}
