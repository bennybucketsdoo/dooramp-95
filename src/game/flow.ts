import { ballAt, defaultConfig, stillFeet } from '../fixture.ts'
import { courtIds, teamCourt } from '../courts.ts'
import { HZ, MYSTERY_PLAYER, TIMING } from '../preset.ts'
import { bodyPoint } from '../physics/index.ts'
import { createRef } from '../rules/state.ts'
import {
  beginFreeThrow, beginInbound, benReturn, closeTimeout, nextPeriod,
  nextQuarterBen, officialStop, requestTimeout, requiresBenConfirmation, resolvePenalty, substitute,
} from '../rules/book.ts'
import { neutral, other, vec } from '../shared.ts'
import type { Player, TeamId } from '../shared.ts'
import { fixedTeam, flash, newAgent, pose, readInputs, seatOf, select, syncControlled, teamHuman } from './model.ts'
import type { Command, Game, Setup } from './model.ts'
import { benPlayer, bios, matchup, roster } from './roster.ts'
import { limitMobility, rest, rotateBench } from './conditioning.ts'
import { newCoach, reviewPlans, setGamePlan } from './coach.ts'

export const defaultSetup: Setup = {
  config:defaultConfig,home:0,away:1,labels:[],humans:1,seed:1995,
}
export function createGame(options:Partial<Setup>={}):Game {
  const setup=structuredClone({...defaultSetup,...options})
  if(setup.simpleControls)delete setup.config.buffer
  if(setup.multiplayer)setup.humans=setup.multiplayer==='coop'?1:2
  const teams=matchup(setup.home,setup.away,setup.labels,setup.rosters,setup.captains)
  // Drills and older setups can omit the venue or name a retired one.
  if(!setup.court||!courtIds.includes(setup.court))setup.court=teamCourt(teams[setup.road?1:0])
  // Quick games and rematches get a fresh roll. Scheduled games and recordings
  // already supply a stable seed, including when a saved game is reopened.
  if(options.seed===undefined && teams.some((t,i)=>(setup.rosters?.[i]??bios(t)).some(([name])=>name===MYSTERY_PLAYER)))
    setup.seed=Math.floor(Math.random()*0x100000000)
  const benchSlot=setup.benBenchSlot===0 || setup.benBenchSlot===1?setup.benBenchSlot:undefined
  const players=roster(teams,setup.benny??(setup.config.ben!==null),setup.lineups,benchSlot!=null,setup.seed,setup.rosters)
  // Other limited players arrive with reduced ratings. Mickey's ratings are
  // rolled in roster(), so only his adjustment must happen after the roll.
  for(const p of players)if(p.name===MYSTERY_PLAYER && setup.limited?.[p.team]?.includes(p.name))limitMobility(p)
  setup.config.ben=players.find(p=>p.ben)?.id??null
  const g:Game={
    tactics:setup.tactics?[...setup.tactics]:['balanced','balanced'],
    coaches:[newCoach(),newCoach()],
    setup,ref:createRef(setup.config,0,players.map(p=>p.team),benchSlot),teams,players,tick:0,ball:ballAt(0,0,4),
    controlled:[null,null],inputs:[neutral(),neutral()],agents:players.map(newAgent),
    start:0,stopped:0,attempting:false,pass:null,rng:setup.seed>>>0,releaseAt:-1,
    contacts:[],recent:[],lastAction:0,lastMotion:0,practice:null,freeze:[],note:'',noteUntil:0,
  }
  if(setup.multiplayer){
    const slots=setup.multiplayer==='versus'?[0,2]:setup.multiplayer==='coop'?[0,1]:[0,1,2,3]
    g.seats=slots.map(i=>{
      const player=g.ref.active[i]
      return {team:g.players[player].team,player,connected:true}
    })
    g.inputs=readInputs(g,g.inputs)
  }
  for(const team of [0,1] as const)setGamePlan(g,team,g.tactics[team])
  lineUp(g)
  return g
}
export function place(p:Player,x:number,y:number) {
  delete p.jumpCharge
  const feet=stillFeet(x,y)
  Object.assign(p,{p:vec(x,y),v:vec(),face:{x:0,y:1},feet,launch:structuredClone(feet),
    grounded:true,compress:0,impactSpeed:0,pump:0,stolen:false,launchTick:-120,landTick:0,poseAge:0})
  pose(p,'idle')
}
/** Physical layout follows the referee's possession and active lineup. */
export function lineUp(g:Game,beforeRotation?:number[]) {
  const r=g.ref, id=r.holder
  if(id==null) throw Error('No inbounder or shooter assigned')
  const a=g.players[id], same=r.active.find(i=>g.players[i].team===a.team && i!==id)!
  const [d1,d2]=r.active.filter(i=>g.players[i].team!==a.team)
  for(const p of g.players) p.active=r.active.includes(p.id)
  if(r.phase==='inbound'){
    // Start Alley Oop on the right, with the outlet already on the left.
    // Changing plans during a possession never relocates a player.
    const side=g.tactics[a.team]==='alley'?1:-1
    place(a,side,-7.72)
    place(g.players[same],-side*3.65,-1.4)
    place(g.players[d1],-3.3,2.55)
    place(g.players[d2],2.05,3.72)
  } else {
    place(a,0,-5.6)
    place(g.players[same],-7.65,.8)
    place(g.players[d1],7.65,.85)
    place(g.players[d2],7.65,-2)
  }
  for(const p of g.players) if(p.active) p.landTick=g.tick
  g.agents=g.players.map(newAgent)
  // Rotation and mandatory Ben returns change the player in a position.
  // Keep even disconnected seats on that position through the rotation.
  g.seats?.forEach((s,i)=>{
    if(fixedTeam(g,s.team))s.player=r.active[i]
    else if(beforeRotation)s.player=r.active[beforeRotation.indexOf(s.player)]
  })
  if(beforeRotation)syncControlled(g)
  const previous=g.controlled
  g.controlled=[null,null]
  for(const player of [a,g.players[d1]]){
    const id=previous[player.team]
    select(g,g.recordedSelection?.[player.team] && id!=null && r.active.includes(id)?g.players[id]:player)
  }
  syncControlled(g)
  pose(a,'hold')
  g.ball={...ballAt(0,0,0,id),p:bodyPoint(a,'hands')}
  g.agents[id].got=g.tick
  g.pass=null; g.attempting=false; g.stopped=0
  delete g.alley
  g.recent=[]; g.note=''; g.noteUntil=0
  g.start=g.lastAction=g.lastMotion=g.tick
  g.releaseAt=-1
  for(const id of r.active){
    const index=seatOf(g,g.players[id])
    if(index>=0)g.agents[id].previous={...g.inputs[index]!}
  }
}
export const stopped = (g:Game) => ['stoppage','period','final'].includes(g.ref.phase)
export const restartTeam = (g:Game):TeamId => g.ref.penalty ? other(g.players[g.ref.penalty.player].team) : g.ref.possession
export const nextBen=(g:Game)=>nextQuarterBen(g.ref)
export const requiresBenWarning=(g:Game,out:number)=>requiresBenConfirmation(g.ref,out)
/** Settings may change during play. Don't change a live roster, possession,
 * score or pending ruling to apply a future quarter's opening rule. */
export function queueBenRule(g:Game,enabled:boolean):boolean {
  const r=g.ref
  if(g.practice!=null || r.config.mode!=='league' || r.period>=4 || r.phase==='final')return false
  const ben=benPlayer(g.teams,g.players,g.setup.rosters)
  if(ben==null || g.ref.injured?.includes(ben))return false
  const requested=enabled?ben:null
  if(requested===r.config.ben)delete r.pendingBen
  else r.pendingBen=requested
  return true
}
/** Show any mandatory return before the coach selects the other starter. */
export function preparePeriodSubs(g:Game) {
  const r=g.ref
  if(r.phase!=='period' || r.penalty || r.freeThrow)return
  const entry=benReturn(r)
  if(entry)command(g,{kind:'sub',...entry})
  r.benRequired=nextBen(g)!=null && !r.benchBenNext
}
export function command(g:Game, cmd:Command):boolean {
  const r=g.ref
  const beforeRotation=g.setup.multiplayer==='versus' && (cmd.kind==='next'||cmd.kind==='shooter')
    ? r.active.slice() : undefined
  switch(cmd.kind) {
    case 'next':
      if(r.timeout!==null || !stopped(g) || r.phase==='final') return false
      if(r.penalty){
        resolvePenalty(r,true)
        if(r.winner!==null) return true
        // Accepting a whistle at the horn must not skip the team report
        // and its chance to make changes before the next period.
        if(r.phase==='period'){g.stopped=0;return true}
        if(r.freeThrow && teamHuman(g,r.freeThrow.team)){g.stopped=0;return true}
      }
      const interval=r.phase==='period'
      if(interval){
        rest(g,r.period===2?30:12)
        rotateBench(g)
        nextPeriod(r)
        if(g.setup.config.ben!==r.config.ben){
          g.setup.config.ben=r.config.ben
          g.setup.benny=r.config.ben!=null
          for(const p of g.players)p.ben=p.id===r.config.ben
        }
      }else{
        if(r.freeThrow)beginFreeThrow(r)
        else beginInbound(r)
        rotateBench(g)
      }
      reviewPlans(g,interval)
      lineUp(g,beforeRotation)
      return true
    case 'decline':
      if(!resolvePenalty(r,false)) return false
      g.stopped=0
      flash(g,'PLAY ON')
      return true
    case 'timeout': return requestTimeout(r,cmd.team)
    case 'referee': case 'injury': case 'false injury':
      if(stopped(g)) return false
      officialStop(r,cmd.kind);return true
    case 'resume':
      if(r.timeout===null) return false
      if(typeof r.timeout==='number'){
        rotateBench(g,(out,into)=>command(g,{kind:'sub',out,into}))
        rest(g,5)
        reviewPlans(g)
      }
      closeTimeout(r);return true
    case 'shooter':
      if(!r.freeThrow || !beginFreeThrow(r,cmd.player,g.tick)) return false
      rotateBench(g)
      reviewPlans(g)
      lineUp(g,beforeRotation);return true
    case 'sub': {
      if(!substitute(r,cmd.out,cmd.into,cmd.confirmBen)) return false
      const a=g.players[cmd.out], b=g.players[cmd.into]
      delete a.jumpCharge
      delete b.jumpCharge
      a.active=false;b.active=true
      // An injury stop may freeze the match in mid-air. Keep the same point
      // in flight and any control obligations while swapping roster identity.
      const {p,v,face,feet,launch,grounded,compress,impactSpeed,pump,stolen,launchTick,landTick,
        pose:state,poseAge,poseTicks}=a
      Object.assign(b,structuredClone({p,v,face,feet,launch,grounded,compress,impactSpeed,pump,stolen,launchTick,landTick,
        pose:state,poseAge,poseTicks}))
      g.agents[b.id]={...g.agents[a.id],mind:undefined}
      g.agents[a.id]=newAgent()
      if(g.ball.holder===a.id) g.ball.holder=b.id
      if(g.ball.ignore===a.id) g.ball.ignore=b.id
      if(g.ball.locks){
        g.ball.locks[b.id]=g.ball.locks[a.id]??0
        g.ball.locks[a.id]=0
      }
      if(g.pass?.from===a.id) g.pass.from=b.id
      if(g.pass?.to===a.id) g.pass.to=b.id
      if(g.alley?.lead===a.id)g.alley.lead=b.id
      if(g.alley?.wing===a.id)g.alley.wing=b.id
      const seat=g.seats?.find(s=>s.player===a.id)
      if(seat){
        seat.player=b.id
        syncControlled(g)
      }else if(g.controlled[a.team]===a.id)select(g,b)
      return true
    }
  }
}
export function stationaryTick(g:Game) {
  g.stopped++
  const r=g.ref
  if(g.practice!=null || r.phase==='final') return
  const wait=r.freeThrow && teamHuman(g,r.freeThrow.team) ? 8 :
    r.phase==='period'?TIMING.periodSeconds:r.penalty && teamHuman(g,restartTeam(g))?TIMING.penaltySeconds:
      teamHuman(g,0)||teamHuman(g,1)?TIMING.whistleSeconds:TIMING.exhibitionSeconds
  if(r.penalty && !teamHuman(g,restartTeam(g)) && g.stopped===24){
    const canContinue=r.penaltyPhase==='play' && g.ball.holder!=null &&
      g.players[g.ball.holder].team===restartTeam(g) && r.status==='live'
    if(canContinue) { command(g,{kind:'decline'});return }
  }
  if(g.stopped>=Math.round(wait*HZ)) command(g,{kind:'next'})
}
