/** Shared serializable data. No DOM, event emitters or random sources in the simulation. */
export type TeamId = 0 | 1
export type Stamina = 1 | 2 | 3
export type Tactic = 'balanced' | 'pressure' | 'passing' | 'attack' | 'alley'
export type Signature = 'windmill' | 'scissor' | 'arch' | 'snap' | 'glide'
export type PlayerId = number // Index in this game's roster. Stable through substitutions.
export type Multiplayer = 'versus' | 'coop' | 'duos'
export type Seat = { team: TeamId; player: PlayerId; connected: boolean }
// Versus uses one seat per side. Co-op uses two home seats, duos adds two away.
export type MatchInputs = [Input, Input, Input?, Input?]
export type Pair<T> = [T, T]
export type V2 = { x: number; y: number }
export type Vec = V2 & { z: number }
export type Surface = 'mat' | 'springs' | 'ring' | 'ground' | 'air'
export type Foot = Vec & { surface: Surface }
export type Feet = Pair<Foot>
export type SurfaceTag = Surface | 'bar' | 'dome' | 'wall' | 'goal' | 'plane' | 'zone'
export type Body = 'hands' | 'head' | 'knee' | 'foot' | 'torso' | 'rear' | 'legs'
export type Pose = 'idle' | 'run' | 'rise' | 'fall' | 'land' | 'pump' | 'hold' | 'bobble'
  | 'shoot' | 'pass' | 'knee' | 'kick' | 'header' | 'clamp' | 'spens' | 'rear'
  | 'block' | 'steal' | 'catch' | 'miss' | 'stumble' | 'celebrate' | 'cheer' | 'dive' | 'whiff' | 'bump'
export interface Team {
  name: string; short: string; year?: 2025 | 2026
  captainNumber?: number
  draftedNames?: string[] // Match roster for franchise portraits and replays.
  logo: 'mice' | 'titans' | 'kings' | 'bdt' | 'fredholers' | 'mice25' | 'reapers' | 'jackracker' | 'bobblers'
    | 'vatos' | 'sharks' | 'berries' | 'hoppers' | 'kruck' | 'scooters' | 'stallions' | 'bobcats'
  color: string; trim: string; ink: string; style: 'pace' | 'power' | 'passing' | 'pressure' | 'aerial'
}
// An initial alone is ambiguous on score banners and substitution notices.
export const shortPlayerName=(name:string)=>name.endsWith('.')?name:name.split(' ').at(-1)!

export interface Player {
  id: PlayerId; team: TeamId; name: string; number: number; active: boolean; ben: boolean
  skin: string; hair: string; signature: Signature
  rookie?: import('./rookies.ts').RookieProfile
  speed: number; jump: number; shooting: number; popUps: number; defense: number; control: number; stamina: Stamina
  ovr: number // permanent roster rating, independent of energy and form
  energy: number // current reserve 0–100
  impactSpeed?: number
  p: Vec; v: Vec; face: V2; grounded: boolean; feet: Feet; launch: Feet
  compress: number; pump: number; stolen: boolean; launchTick: number; landTick: number
  jumpCharge?: number // ticks stored at the bottom of this compression, cleared on takeoff
  pose: Pose; poseAge: number; poseTicks: number; // soles center anchor; timings in 120 Hz ticks
}
export interface Ball {
  headerLift?:number // 0..1 two-handed lift, 1..2 draw in to meet the forehead
  rackArm?:number // 0..1 gather, 1..2 overarm swing
  groundSpot?:V2
  groundSet?:number // amount lowered toward the mat for a ground kick
  shotFrom?: Vec & {screened?:boolean} // camera anchor retained until the next contact
  goalTick?: number // full crossing at the whistle, for the drop inside the dome
  scoop?:{tick:number; offset:Vec; duration?:number}
  p: Vec; v: Vec; holder: PlayerId | null; ignore: PlayerId | null; ignoreUntil: number
  crossing: boolean; spin: number; omega?:Vec; locks?: number[]; setupFoot?:boolean
}
/** Screen-positive right and up, transformed to a world vector by controller code. */
export interface Input {
  x: number; y: number; pump: boolean; toss: boolean; pass: boolean; shoot: boolean
  redirect: boolean; mod: boolean; switch: boolean
}
export type Action = 'inbound' | 'bobble' | 'explosion' | 'mat' | 'drop' | 'pass' | 'shot'
  | 'pop' | 'header' | 'kick' | 'rear' | 'spens' | 'clamp' | 'tip' | 'block' | 'save'
  | 'catch' | 'steal' | 'bdt' | 'deflect' | 'rebound' | 'screen' | 'pump' | 'move'
export interface Contact {
  tick: number; sub?: number; kind: 'land' | 'launch' | 'bounce' | 'catch' | 'touch'
    | 'release' | 'goal' | 'outside' | 'return' | 'collision'
  player?: PlayerId; other?: PlayerId; part?: Body; surface?: SurfaceTag
  rack?:'solo'|'alley'
  selfHeader?:boolean // close hand release and the following forehead strike
  groundKick?:boolean
  groundPop?:boolean // Non-live setup or immediate return from the planted knee.
  meterVz?: number // release input before any wait for shooting assistance
  action?: Action; intentional?: boolean; p: Vec; before: Vec; after: Vec
  huntsman?: V2 // fixed direction of the outside foot through the follow-through
  feet?: Feet; launch?: Feet; // foot facts at contact, and at most recent launch
}
export type Eligibility = 'dead' | 'half' | 'live'
export type Phase = 'opening' | 'inbound' | 'play' | 'stoppage' | 'freeThrow' | 'period' | 'final'
export interface RuleEvent {
  tick: number; kind: 'call' | 'score' | 'status' | 'stat' | 'restart' | 'period' | 'review'
    | 'penalty' | 'timeout' | 'sub' | 'final' | 'opening' | 'freeThrow'
  text: string; rule?: string; team?: TeamId; player?: PlayerId; value?: number
  restart?: TeamId; stat?: string; sides?: TeamId[]; out?: PlayerId
}
export interface LineScore {
  made: [number, number, number]; attempts: [number, number, number]
  assists: number; rebounds: number; blocks: number; steals: number; turnovers: number
  fouls: number; specials: number; points: number
}
export type Assist = 'shooting'|'bobbling'|'catching'|'pop'|'kicking'|'spens'
export interface MatchConfig {
  assists?: Partial<Record<Assist,boolean>>
  mode: 'league' | 'classic'; quarter: number; overtime: number; ben: PlayerId | null
  difficulty: 'rookie' | 'pro' | 'allstar'; assisted: boolean
  buffer?: number // Timing stored with legacy replays only.
}
/** Visual preparation for the next touch. It never installs a reach. */
export type Windup = {kind:'header'|'tip'|'knee'|'rear';amount:number}
  | {kind:'kick'|'catch'|'charge';amount:number}
/** Intent and timing for the visual approach to a defensive play. */
export type Hustle = {
  kind:'block'|'steal'|'fake'|'save'|'retrieve'|'catch'
  amount:number; age:number
  huntsman?: V2
}
/** Every rendered frame can be reproduced from this record including transient cues. */
export interface Snapshot {
  court?: import('./courts.ts').Court
  winner?: TeamId | null
  mode?: MatchConfig['mode']
  exhibition?: boolean
  stopped?: number
  renderFacing?: readonly V2[] // interpolated turns, independent of aim and physical feet
  windup?: readonly (Windup|undefined)[]
  hustle?: readonly (Hustle|undefined)[]
  tick: number; players: Player[]; teams: Pair<Team>; ball: Ball
  controlled: Pair<PlayerId | null>; target: PlayerId | null; ready?: boolean
  seats?: Seat[]
  phase: Phase; status: Eligibility; possession: TeamId; score: Pair<number>
  clock: number; period: number; // clock in ticks, period 5+ is overtime
  // The last handler still owns the guide while the ball is loose.
  linePlayer?: PlayerId | null; linePending?: boolean
  lines: (number | null)[]; events: RuleEvent[]; contacts: Contact[]
}
export interface SceneOptions {
  landing?: boolean
  training: boolean; debug: boolean; replay: boolean; showMarkers: boolean
}
export const vec = (x=0, y=0, z=0): Vec => ({ x, y, z })
export const neutral = (): Input => ({x:0,y:0,pump:false,toss:false,pass:false,shoot:false,redirect:false,mod:false,switch:false})
export const other = (t: TeamId): TeamId => t === 0 ? 1 : 0
/** Conventional slots for stand-alone fixtures. Live games use the actual player or referee roster. */
export const teamOf = (id: PlayerId): TeamId => (id<4 ? id<2 : id%2===0) ? 0 : 1
