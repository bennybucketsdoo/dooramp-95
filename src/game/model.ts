import { COURT as C, HZ, PRESET } from '../preset.ts'
import type { Bio } from '../preset.ts'
import type { MatchInjury } from '../injury.ts'
import { neutral } from '../shared.ts'
import type { Ball, Contact, Input, MatchConfig, MatchInputs, Multiplayer, Pair, Player, Pose, Seat, Snapshot, Tactic, Team, TeamId, V2 } from '../shared.ts'
import { front, type RefState } from '../rules/state.ts'
import type { Coach } from './coach.ts'

export interface Setup {
  // Versionless recordings use the input vocabulary they were recorded with.
  simpleControls?:boolean
  config: MatchConfig; home:number; away:number; labels:string[]
  humans:0|1|2; seed:number; lineups?:Pair<Pair<number>>; benny?:boolean
  multiplayer?:Multiplayer
  rosters?:Pair<Bio[]> // Only eligible players on the match sheet.
  captains?:Pair<string>
  injuries?:boolean
  limited?:string[][] // Players carrying a minor injury, by seat rather than venue.
  benBenchSlot?:0|1 // Confirmed replacement in Martinsen's starting pair for Q1 only.
  tactics?:Pair<Tactic>; court?:Snapshot['court']; road?:boolean
  fixedPlans?:boolean // Keep recorded plays and practice setups on their original orders.
  recordedFeed?:boolean // Reproduce the original camera reel's pass aim.
}
export interface Agent {
  mind?:import('./cpu.ts').Mind
  previous:Input; current:Input
  // Ticks are absolute. Negative numbers mean that the request is inactive.
  tossUntil:number; passUntil:number; redirectUntil:number; blockUntil:number
  // Defender positions at this player's last takeoff and a recent outward bump.
  outsideAtJump?:number[]
  pushTick?:number
  finish?:import('./shooting.ts').Finish
  setupReady?:boolean
  popping?:boolean // The carrier has started a pop, including its run-in.
  plantUntil?:number // Hold the stance until the knee return is caught or missed.
  lostKick?:boolean
  gathered?:number
  rack?:'solo'|'alley'
  meterVz?:number
  meterWindow?:number
  lastMeter?:{tick:number;points:1|2|3;vz:number;window:number}
  charge:number; fire:number; got:number; lastBobble:number; stealAt:number
  reachingFor?:number // Same carrier throughout the visible swipe.
  drop:'clamp'|'ground'|null; matAt:number; explosionAt:number; popAt:number
  headerUntil?:number
  want:'hands'|'header'|'knee'|'redirect'|'block'|'steal'|'save'|'huntsman'|'spens'|'kick'|'rear'|'tip'|null
}
export const newAgent = (): Agent => ({
  previous:neutral(),current:neutral(),tossUntil:-1,passUntil:-1,redirectUntil:-1,blockUntil:-1,
  charge:-1,fire:-1,got:-1,lastBobble:-1e4,stealAt:-1e4,drop:null,matAt:-1e4,explosionAt:-1e4,popAt:-1e4,want:null,
})
export interface Pass {
  from:number; arrive:number; low?:boolean; kickAt?:number; kickRadius?:number
  to:number; tick:number; redirect:boolean; tip?:boolean; aim:V2
}
export interface Game {
  tactics:Pair<Tactic>
  coaches:Pair<Coach>
  alley?:{lead:number;wing:number;side:number;tick:number;returning:boolean}
  setup: Setup; ref:RefState; tick:number; players:Player[]; teams:Pair<Team>; ball:Ball
  agents:Agent[]; controlled:Pair<number|null>; inputs:MatchInputs; rng:number
  seats?:Seat[]
  recordedSelection?:Pair<boolean> // Only restored during playback of older manual-control recordings.
  onlinePauseTicks?:number // Exact break time for host migration.
  onlineTimeout?:number; onlineBreak?:number // Seconds remaining while the room freezes play.
  start:number; stopped:number; releaseAt:number; pass:Pass|null
  attempting:boolean; lastAction:number; lastMotion:number
  contacts:Contact[]; recent:Contact[]; // per tick and rolling FX window
  injuries?:MatchInjury[]
  forfeit?:TeamId // Seat unable to continue with two players.
  injuryStream?:{rng:number}
  injuryNotice?:{team:TeamId;replacement?:string;until:number}
  practice:number|null; freeze:number[]; note:string; noteUntil:number
}
export type Command =
  | { kind:'next'|'decline'|'resume'|'injury'|'referee'|'false injury' }
  | { kind:'timeout'; team:TeamId }
  | { kind:'sub'; out:number; into:number; confirmBen?:boolean }
  | { kind:'shooter'; player:number }

export function unit(x:number,y:number):V2 {
  const d=Math.hypot(x,y)||1
  return {x:x/d,y:y/d}
}
export function limit(x:number,y:number):V2 {
  const d=Math.max(1,Math.hypot(x,y))
  return {x:x/d,y:y/d}
}
export const distance = (a:V2,b:V2) => Math.hypot(a.x-b.x,a.y-b.y)
export const toWorld = ({x,y}:V2):V2 => limit(x*C.cos-y*C.sin,x*C.sin+y*C.cos)
export const toScreen = ({x,y}:V2):V2 => limit(x*C.cos+y*C.sin,-x*C.sin+y*C.cos)
export const toward = (a:V2,b:V2):V2 => unit(b.x-a.x,b.y-a.y)
export const mate = (g:Game,p:Player) => g.players.find(o=>o.active && o.id!==p.id && o.team===p.team)!
export const fixedTeam = (g:Game,team:TeamId) =>
  g.setup.multiplayer==='duos' || (team===0 && g.setup.multiplayer==='coop')
export const teamHuman = (g:Game,team:TeamId) => g.seats
  ? g.seats.some(s=>s.team===team && s.connected) : team<g.setup.humans
export const seatOf = (g:Game,p:Player) => g.seats
  ? g.seats.findIndex(s=>s.connected && s.player===p.id)
  : g.controlled[p.team]===p.id ? p.team : -1
export const human = (g:Game,p:Player) => seatOf(g,p)>=0
// Reproduce older matches whose setup omitted the then-default 20 ticks.
export const legacyBuffer = (g:Game) => g.ref.config.buffer??20

/** Sample exactly one input per position. A missing packet or a reserved
 * position must never inherit another player's buttons. */
export function readInputs(g:Game,inputs:MatchInputs):MatchInputs {
  if(!g.seats)return [{...inputs[0]},{...inputs[1]}]
  return g.seats.map((s,i)=>s.connected && inputs[i]?{...inputs[i]}:neutral()) as MatchInputs
}

/** Legacy displays and single-player selection use one marker per team. */
export function syncControlled(g:Game) {
  if(!g.seats)return
  for(const team of [0,1] as const)
    g.controlled[team]=g.seats.find(s=>s.team===team && s.connected)?.player??null
}

export function setSeatConnected(g:Game,index:number,connected:boolean):void {
  const seat=g.seats?.[index]
  if(!seat || seat.connected===connected)return
  seat.connected=connected
  // A Versus teammate may have received the ball while a CPU filled in.
  const holder=g.ball.holder
  if(connected && g.setup.simpleControls && g.setup.multiplayer==='versus' &&
      holder!=null && g.players[holder].team===seat.team)seat.player=holder
  syncControlled(g)
  clearSeatInput(g,index)
}

// The new driver must start a fresh meter. A ball already underfoot stays
// loose at its actual position instead of snapping up to the new driver's hands.
export function cancelShotSetup(g:Game){
  const b=g.ball
  if(b.groundSet===1){
    b.holder=g.ref.holder=null
    b.v={x:0,y:0,z:0}
  }
  delete b.rackArm
  delete b.headerLift
  delete b.groundSet
  delete b.groundSpot
}

/** Discard held actions on a handoff or a shared coaching break. */
export function clearSeatInput(g:Game,index:number){
  const seat=g.seats?.[index]
  if(!seat)return
  g.inputs[index]=neutral()
  // Reset intent without changing the flight, possession, recovery timers
  // or physical obligations (a clamp, for example) of the current player.
  const p=g.players[seat.player],a=g.agents[p.id]
  a.previous=neutral();a.current=neutral()
  a.charge=a.fire=a.tossUntil=a.passUntil=a.redirectUntil=a.blockUntil=-1
  a.want=null
  delete a.reachingFor
  delete a.headerUntil
  delete a.meterVz
  delete a.meterWindow
  delete a.lastMeter
  delete a.finish
  delete a.setupReady
  delete a.popping
  delete a.gathered
  delete a.lostKick
  delete a.rack
  if(g.ball.holder===p.id)cancelShotSetup(g)
  delete a.mind
  delete p.jumpCharge
  p.pump=0
  if(g.pass && g.players[g.pass.to].team===p.team && (g.pass.to===p.id || !fixedTeam(g,p.team))){
    g.pass.redirect=false
    delete g.pass.tip
    delete g.pass.kickAt
    g.agents[g.pass.to].redirectUntil=-1
  }
}
// Use the referee's leading foot. Airborne drift after takeoff is legal.
export function overLine(g:Game,p:Player) {
  const line=g.ref.lines[p.id]
  return line!=null && g.ref.possession===p.team && front(p.grounded?p.feet:p.launch)>line
}
export const attempt = (g:Game) => (g.ref.phase==='opening' || g.ref.phase==='freeThrow') && !g.ref.openingRebound
export function random(g:Pick<Game,'rng'>) {
  g.rng=(Math.imul(g.rng,1664525)+1013904223)>>>0
  return g.rng/4294967296
}
export function pose(p:Player,what:Pose,duration=0) {
  if(p.pose!==what || duration>0) p.poseAge=0
  p.pose=what
  p.poseTicks=duration
}
export function flash(g:Game,text:string,duration=90) {
  g.note=text; g.noteUntil=g.tick+duration
}
export function select(g:Game,p:Player) {
  if(fixedTeam(g,p.team) || !teamHuman(g,p.team))return
  if(g.seats)g.seats[p.team].player=p.id
  g.controlled[p.team]=p.id
}
export function frame(g:Game):Snapshot {
  const r=g.ref
  // A missed free throw or a ball outside can take longer than two
  // seconds to settle. Keep its shooter in the visual journal through
  // the whistle, without reaching back into a different possession.
  const delayed=r.phase==='stoppage' && (r.review?.rule==='7' || r.review?.rule==='5')
  const after=delayed?Math.max(g.start,g.tick-PRESET.replaySeconds*HZ):g.tick-2*HZ
  let first=r.events.length
  while(first>0 && r.events[first-1].tick>after) first--
  const target=g.pass?.to??(g.ball.holder!=null && human(g,g.players[g.ball.holder]) ? mate(g,g.players[g.ball.holder]).id : null)
  const receiver=target==null?null:g.players[target]
  // Selection can change during a bobble or pass. Follow the player the
  // referee is judging, even in a CPU match with no human selection.
  const linePlayer=r.shot ? (r.shot.line==null?null:r.shot.player) :
    r.clamp!=null?null:r.holder??r.lastRelease?.player??r.lastTouch
  // Signal an available three. A clean path and the actual contact still
  // decide the result, including whether a defender can intercept the pass.
  const ready=r.phase==='play' && r.status==='live' && !!receiver &&
    r.lastHand!==receiver.id &&
    (receiver.grounded?receiver.feet:receiver.launch)
      .every(f=>f.surface==='mat' || f.surface==='springs')
  return { court:g.setup.court,tick:g.tick,players:g.players,teams:g.teams,ball:g.ball,controlled:g.controlled,target,ready,
    ...(g.seats?{seats:g.seats}:{}),
    phase:r.phase,winner:r.winner,mode:r.config.mode,exhibition:g.setup.humans===0,stopped:g.stopped,
    status:r.status,possession:r.possession,score:r.score,clock:r.clock,period:r.period,
    linePlayer,linePending:linePlayer!=null && r.lineAwait[linePlayer],
    lines:r.lines,events:r.events.slice(first),contacts:g.recent }
}
/** Copy only the changing fields. Journal entries are appended and never mutated. */
export function snapshot(g:Game):Snapshot {
  const s=frame(g)
  return {...s,players:s.players.map(p=>({...p,p:{...p.p},face:{...p.face},v:{...p.v},
      feet:[{...p.feet[0]},{...p.feet[1]}],launch:[{...p.launch[0]},{...p.launch[1]}]})),
    ball:{...s.ball,p:{...s.ball.p},v:{...s.ball.v},...(s.ball.omega?{omega:{...s.ball.omega}}:{}),locks:s.ball.locks?.slice()},controlled:[...s.controlled],score:[...s.score],
    ...(s.seats?{seats:s.seats.map(seat=>({...seat}))}:{}),
    lines:s.lines.slice(),contacts:s.contacts.slice()}
}
