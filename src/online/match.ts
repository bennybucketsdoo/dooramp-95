import { selectCourt, quickCourts } from '../courts.ts'
import { defaultConfig, teams } from '../fixture.ts'
import { planName, setGamePlan } from '../game/coach.ts'
import { command, createGame, preparePeriodSubs, requiresBenWarning, restartTeam } from '../game/flow.ts'
import { clearSeatInput, setSeatConnected, teamHuman, type Game } from '../game/model.ts'
import { stepGame } from '../game/step.ts'
import { HZ } from '../preset.ts'
import { finishAttempt } from '../rules/book.ts'
import { neutral, type Contact, type Input, type MatchInputs, type RuleEvent, type TeamId } from '../shared.ts'
import { subsAllowed, timeoutAllowed } from './coaching.ts'
import type { CoachAction, InputPacket, Restore, Settings } from './protocol.ts'

export const attemptSeconds=12
export const timeoutSeconds=30, breakSeconds=15

// WebSockets preserve order. Keep taps that start and end between two server
// callbacks, but never allow a sender to build an unbounded input backlog.
const buttons=['pump','toss','pass','shoot','redirect','mod','switch'] as const
type Channel={seq:number; pending:Input[]; held:Input; blockToss:boolean}
const channel=():Channel=>({seq:-1,pending:[],held:neutral(),blockToss:false})
function validInput(input:Input){
  return input!=null && typeof input==='object' && !Array.isArray(input) &&
    Number.isFinite(input.x) && Math.abs(input.x)<=1 && Number.isFinite(input.y) && Math.abs(input.y)<=1 &&
    buttons.every(b=>typeof input[b]==='boolean') && Object.keys(input).length===buttons.length+2
}

// Only the first packet and a reconnect contain the whole state. A changed
// scalar or replacement subtree is [value], a deletion is [], and an object
// lists the changed fields or array indices. Resized arrays are replaced.
type Patch=[]|[unknown]|{[key:string]:Patch}
export type FramePacket=
  | {tick:number; game:Game}
  | {tick:number; from:number; patch:Patch; events:RuleEvent[]; contacts:Contact[]}

function changes(old:unknown,now:unknown):Patch|undefined{
  if(old===now)return
  if(now===undefined)return []
  if(old===null || now===null || typeof old!=='object' || typeof now!=='object' ||
    Array.isArray(old)!==Array.isArray(now) || Array.isArray(old) && Array.isArray(now) && old.length!==now.length)
    return [now]
  const a=old as Record<string,unknown>,b=now as Record<string,unknown>
  let patch:Record<string,Patch>|undefined
  for(const key of Object.keys(b)){
    const diff=changes(a[key],b[key])
    if(diff)(patch??={})[key]=diff
  }
  for(const key of Object.keys(a))if(!Object.hasOwn(b,key))(patch??={})[key]=[]
  return patch
}

function apply(old:unknown,patch:Patch):unknown{
  if(Array.isArray(patch))return patch[0]
  const copy=Array.isArray(old)?old.slice():{...old as object}
  for(const [key,value] of Object.entries(patch)){
    if(key==='__proto__' || key==='constructor' || key==='prototype')throw Error('Invalid match field')
    if(Array.isArray(value) && !value.length){
      // Full JSON frames encode empty player slots (e.g. ball locks for a
      // reserve with a high ID) as null. Keep deltas identical after a sub.
      if(Array.isArray(copy))Reflect.set(copy,key,null)
      else Reflect.deleteProperty(copy,key)
    }else Reflect.set(copy,key,apply(Reflect.get(copy,key),value))
  }
  return copy
}

/** Rebuild the server's game for rendering without mutating the previous frame. */
export function readFrame(previous:Game|undefined,packet:FramePacket):Game{
  if('game' in packet)return packet.game
  if(!previous || previous.tick!==packet.from)throw Error('Missing match frame')
  const next=apply(previous,packet.patch) as Game
  const events=packet.events.length?previous.ref.events.concat(packet.events):previous.ref.events
  const kept=next.start===previous.start?previous.recent.filter(c=>c.tick>=next.tick-HZ):[]
  return {...next,ref:{...next.ref,events},recent:kept.concat(packet.contacts)}
}

/** Exactly one simulation per room. The transport supplies the authenticated
 * seat and calls step once per 120 Hz tick, including during stoppages. */
export class Match {
  readonly game:Game
  private channels:Channel[]
  private previous?:Game
  private eventCount=0
  private get pauseTicks(){return this.game.onlinePauseTicks??0}
  private set pauseTicks(ticks:number){
    if(ticks)this.game.onlinePauseTicks=ticks
    else delete this.game.onlinePauseTicks
  }

  constructor(settings:Settings,restore?:Restore,winterdomeUnlocked=false){
    if(restore){
      const g=this.game=structuredClone(restore.game)
      this.channels=g.seats!.map(channel)
      for(const [i,seat] of g.seats!.entries()){
        const connected=restore.connected.includes(i)
        if(seat.connected!==connected)setSeatConnected(g,i,connected)
        else if(connected)clearSeatInput(g,i)
      }
      return
    }
    const {home,away,lineups,benny,mode,rules,quarter,overtime,difficulty}=settings
    this.game=createGame({home,away,lineups,benny,multiplayer:mode,simpleControls:true,
      config:{...defaultConfig,mode:rules,quarter,overtime,difficulty},
      court:selectCourt(settings.court,teams[home],teams[away],Math.random,quickCourts(winterdomeUnlocked)),
      seed:Math.floor(Math.random()*0x100000000)})
    this.channels=this.game.seats!.map(channel)
  }

  receive(seat:number,packet:InputPacket):boolean{
    const c=this.channels[seat]
    if(!Number.isInteger(seat) || !c || !this.game.seats![seat].connected || this.game.ref.phase==='final' ||
       packet?.type!=='input' || !Number.isSafeInteger(packet.seq) || packet.seq<=c.seq || !validInput(packet.input))
      return false
    if(this.pauseTicks){c.seq=packet.seq;return false}
    const pending=c.pending,latest=pending.at(-1)
    // Keep older clients' packet shape, but ignore the retired switch command.
    const next={...packet.input,switch:false}
    // Stick movement can be coalesced. A button edge always gets a tick.
    if(latest && buttons.every(key=>latest[key]===next[key]))pending.pop()
    if(pending.length>=24)return false
    pending.push(next)
    c.seq=packet.seq
    return true
  }

  disconnect(seat:number){this.connect(seat,false)}
  reconnect(seat:number){this.connect(seat,true)}
  private connect(seat:number,connected:boolean){
    const s=this.game.seats![seat]
    if(!Number.isInteger(seat) || !s || s.connected===connected)return
    this.channels[seat]=channel()
    setSeatConnected(this.game,seat,connected)
  }

  /** The room authenticates the captain. The match owns both team identity
   * and rule enforcement, even if the client's menu is a few frames old. */
  coach(side:TeamId,action:CoachAction):void{
    const g=this.game,r=g.ref
    if(r.phase==='final')throw Error('Game over')
    if(!teamHuman(g,side))throw Error('Choose your own team')
    switch(action?.kind){
      case 'plan':
        if(typeof action.tactic!=='string' || typeof planName(action.tactic)!=='string')
          throw Error('Unknown game plan')
        setGamePlan(g,side,action.tactic)
        return
      case 'timeout':
        if(r.timeout!==null)throw Error('Timeout already in progress')
        if(!r.timeouts[side])throw Error('No timeouts left')
        if(!timeoutAllowed(g,side) || !command(g,{kind:'timeout',team:side}))
          throw Error('Call timeout on your inbound')
        this.pause('onlineTimeout',timeoutSeconds)
        return
      case 'resume':
        if(r.timeout!==side)throw Error('Only the calling team can resume')
        this.resume()
        return
      case 'sub': {
        const {out,into,confirmBen}=action
        if(!subsAllowed(g))throw Error('Substitution window closed')
        if(!Number.isInteger(out) || !Number.isInteger(into) ||
           g.players[out]?.team!==side || g.players[into]?.team!==side ||
           !r.active.includes(out) || r.active.includes(into))
          throw Error('Choose your own starter and reserve')
        if(r.shooter===out || r.freeThrow?.player===out)throw Error('Shooter must stay in')
        if(requiresBenWarning(g,out) && confirmBen!==true)throw Error('Confirm benching Ben')
        if(!command(g,{kind:'sub',out,into,confirmBen:confirmBen===true}))
          throw Error('Substitution unavailable')
        return
      }
      default:throw Error('Unknown coaching action')
    }
  }

  // Shared breaks count room steps, while all play timers stay at the same
  // tick. Menu presses and shots buffered before a timeout cannot leak out.
  private pause(field:'onlineTimeout'|'onlineBreak',seconds:number){
    const g=this.game
    g[field]=seconds
    this.pauseTicks=seconds*HZ
    this.channels.forEach((c,i)=>{
      this.channels[i]={...channel(),seq:c.seq}
      if(g.seats![i].connected)clearSeatInput(g,i)
    })
  }
  private resume(){
    const g=this.game
    command(g,{kind:g.onlineTimeout!=null?'resume':'next'})
    delete g.onlineTimeout
    delete g.onlineBreak
    this.pauseTicks=0
  }
  private periodBreak(){
    const g=this.game,r=g.ref
    if(r.phase!=='period'||r.penalty||r.freeThrow)return false
    preparePeriodSubs(g)
    this.pause('onlineBreak',breakSeconds)
    return true
  }

  step(){
    const g=this.game,r=g.ref
    if(r.phase==='final')return
    if(this.pauseTicks){
      const field=g.onlineTimeout!=null?'onlineTimeout':'onlineBreak'
      if(--this.pauseTicks===0)this.resume()
      else g[field]=Math.ceil(this.pauseTicks/HZ)
      return
    }
    const inputs=this.channels.map(c=>{
      c.held=c.pending.shift()??c.held
      if(!c.held.toss)c.blockToss=false
      return c.blockToss?{...c.held,toss:false}:c.held
    }) as MatchInputs
    // Pass already advances a whistle through stepGame. Consume Play On
    // here so the same press cannot also toss or steal the live ball.
    if(r.penalty){
      const team=restartTeam(g)
      const i=g.seats!.findIndex((s,i)=>s.connected && s.team===team && inputs[i]?.toss && !g.inputs[i]?.toss)
      if(i>=0 && command(g,{kind:'decline'})){
        if(this.periodBreak())return
        this.channels[i].blockToss=true
        inputs[i]={...inputs[i]!,toss:false}
      }
    }
    stepGame(g,inputs)
    // A player who walks away must not freeze an opening or a free throw.
    // A jump started before the deadline still has time to finish naturally.
    if(r.attempt && !r.attempt.released && g.tick-g.start>=(attemptSeconds+(g.attempting?3:0))*HZ)
      finishAttempt(r)
    this.periodBreak()
  }

  /** Send each result to every client in order. A returning client prompts
   * a full broadcast, giving everyone the same baseline for the next delta. */
  packet(forceFull=false):FramePacket{
    const g=this.game,old=this.previous,tick=g.tick
    // The journal only grows and the contact window slides every tick.
    // Append new entries once instead of diffing or copying either history.
    const current=structuredClone({...g,ref:{...g.ref,events:[]},recent:[]})
    this.previous=current
    const fromEvent=this.eventCount
    this.eventCount=g.ref.events.length
    if(!old || forceFull)return {tick,game:structuredClone(g)}
    return {tick,from:old.tick,patch:changes(old,current)??{},
      events:g.ref.events.slice(fromEvent),contacts:g.recent.filter(c=>c.tick>old.tick)}
  }
}
