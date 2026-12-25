import { COURT as C, HZ, PRESET } from '../preset.ts'
import type { Bio } from '../preset.ts'
import type { MatchInjury } from '../injury.ts'
import { neutral } from '../shared.ts'
import type { Ball, Contact, Input, MatchConfig, Pair, Player, Pose, Snapshot, Tactic, Team, TeamId, V2 } from '../shared.ts'
import { front, type RefState } from '../rules/state.ts'
import type { Coach } from './coach.ts'

export interface Setup {
  config: MatchConfig; home:number; away:number; labels:string[]
  humans:0|1|2; seed:number; lineups?:Pair<Pair<number>>; benny?:boolean
  rosters?:Pair<Bio[]> // Only eligible players on the match sheet.
  captains?:Pair<string>
  injuries?:boolean
  limited?:string[][] // Players carrying a minor injury, by seat rather than venue.
  benBenchSlot?:0|1 // Confirmed replacement in Martinsen's starting pair for Q1 only.
  tactics?:Pair<Tactic>; court?:Snapshot['court']; road?:boolean
  fixedPlans?:boolean // Keep recorded plays and practice setups on their original orders.
  recordedFeed?:boolean // Reproduce the original camera reel's pass aim.
  manualSwitch?:boolean // Keep each human seat on its chosen player between possessions.
}
export interface Agent {
  mind?:import('./cpu.ts').Mind
  previous:Input; current:Input
  // Ticks are absolute. Negative numbers mean that the request is inactive.
  tossUntil:number; passUntil:number; redirectUntil:number; blockUntil:number
  // Defender positions at this player's last takeoff and a recent outward bump.
  outsideAtJump?:number[]
  pushTick?:number
  meterVz?:number
  charge:number; fire:number; got:number; lastBobble:number; stealAt:number
  drop:'clamp'|'ground'|null; matAt:number; explosionAt:number; popAt:number
  headerUntil?:number
  want:'hands'|'header'|'knee'|'redirect'|'block'|'steal'|'save'|'huntsman'|'spens'|'kick'|'rear'|'tip'|null
}
export const newAgent = (): Agent => ({
  previous:neutral(),current:neutral(),tossUntil:-1,passUntil:-1,redirectUntil:-1,blockUntil:-1,
  charge:-1,fire:-1,got:-1,lastBobble:-1e4,stealAt:-1e4,drop:null,matAt:-1e4,explosionAt:-1e4,popAt:-1e4,want:null,
})
export interface Pass {
  from:number; arrive:number; low?:boolean; kickAt?:number
  to:number; tick:number; redirect:boolean; tip?:boolean; aim:V2
}
export interface Game {
  tactics:Pair<Tactic>
  coaches:Pair<Coach>
  alley?:{lead:number;wing:number;side:number;tick:number;returning:boolean}
  setup: Setup; ref:RefState; tick:number; players:Player[]; teams:Pair<Team>; ball:Ball
  agents:Agent[]; controlled:Pair<number|null>; inputs:Pair<Input>; rng:number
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
export const human = (g:Game,p:Player) => g.controlled[p.team]===p.id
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
  if(g.setup.humans>p.team) g.controlled[p.team]=p.id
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
    lines:s.lines.slice(),contacts:s.contacts.slice()}
}
