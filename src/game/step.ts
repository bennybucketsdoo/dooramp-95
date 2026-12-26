import { COURT, HZ, PRESET } from '../preset.ts'
import { matHeight, stepBall, stepPlayers, surfaceAt } from '../physics/index.ts'
import { callPenalty, endPlay, finishAttempt, tickRef } from '../rules/index.ts'
import { neutral, other, vec } from '../shared.ts'
import type { MatchInputs } from '../shared.ts'
import { buildReaches, decideHit, handleFact } from './contacts.ts'
import { challengeGroundKick } from './groundKick.ts'
import { stealHeldBall } from './steal.ts'
import { animate, motion, releaseIntent, route } from './controls.ts'
import { cpuInput } from './cpu.ts'
import { exertion } from './conditioning.ts'
import { checkInjuries } from './injuries.ts'
import { trackAlley } from './alley.ts'
import { command, restartTeam, stationaryTick, stopped } from './flow.ts'
import type { Game } from './model.ts'
import { flash, human, pose, readInputs, teamHuman } from './model.ts'

function recovery(g:Game) {
  const r=g.ref, b=g.ball, p=b.p
  if(stopped(g)) return
  if(b.holder!=null){
    const player=g.players[b.holder]
    // No repeated standing possession off court after a missed outside save.
    if(player.grounded && !player.compress && r.phase==='play' && r.outsidePickup==null &&
        g.tick-g.agents[player.id].got>=PRESET.delaySeconds*HZ){
      callPenalty(r,{kind:'grounding',player:player.id})
    }
    return
  }
  if(Math.hypot(b.v.x,b.v.y,b.v.z)>1.2 || p.z>COURT.ball+.65) g.lastMotion=g.tick
  if(r.attempt){
    if(g.tick-g.lastMotion>2*HZ || (p.y>21 || Math.abs(p.x)>17)) finishAttempt(r)
    return
  }
  const away=p.y>21 && b.v.y>=0 || p.y< -14 && b.v.y<=0 || Math.abs(p.x)>15 && p.x*b.v.x>=0
  const resting=g.tick-g.lastMotion>HZ*1.7
  if((away && !r.block) || resting || g.tick-g.lastAction>HZ*PRESET.delaySeconds && !r.shot){
    const id=r.lastTouch
    const restart=r.entitled??(id==null?other(r.possession):other(g.players[id].team))
    endPlay(r,restart,away?'OUT OF BOUNDS':resting?'DEAD BALL':'DELAY','7',r.shot?undefined:id??undefined)
  }
}

/** One fixed 1/120 s step. All seats and CPU players share this path. */
export function stepGame(g:Game, inputs:MatchInputs=[neutral(),neutral()]) {
  const r=g.ref
  if(r.timeout!==null || r.phase==='final') return
  g.tick++
  const t=g.tick
  g.contacts=[]
  while(g.recent.length && g.recent[0].tick<t-HZ) g.recent.shift()
  if(stopped(g)){
    const phase=r.phase
    tickRef(r,t)
    const previous=g.inputs
    g.inputs=readInputs(g,inputs)
    const advance=g.inputs.some((input,i)=>{
      const team=g.seats?.[i].team??i
      return team<g.setup.humans && input?.pass && !previous[i]?.pass &&
        (!r.penalty || restartTeam(g)===team) && (!r.freeThrow || r.freeThrow.team===team)
    })
    // An input for the whistle cannot also dismiss a newly opened break.
    if(phase!=='period' && r.phase==='period'){g.stopped=0;return}
    if(advance) command(g,{kind:'next'})
    else stationaryTick(g)
    return
  }
  const live=r.phase==='play'
  route(g,inputs,p=>cpuInput(g,p))
  exertion(g)
  const moves=g.players.map(p=>p.active?motion(g,p):{x:0,y:0,hold:true})
  const previous=g.players.filter(p=>p.active).map(p=>({...p,p:{...p.p},v:{...p.v}}))
  const actorFacts=stepPlayers(g.players,moves,t)
  const holder=g.ball.holder
  const ballFacts=stepBall(g.ball,g.players,t,{
    court:g.setup.court??'mice',
    previous,passive:!!r.shot,reaches:holder==null?buildReaches(g):[],
    respond:hit=>decideHit(g,hit,moves[hit.player.id]),
  })
  for(const fact of [...actorFacts,...ballFacts].sort((a,b)=>(a.sub??1)-(b.sub??1))) handleFact(g,fact)
  if(!stopped(g) && holder!=null && g.ball.holder===holder && r.holder===holder &&
      !challengeGroundKick(g,g.players[holder]) && !stealHeldBall(g,g.players[holder])){
    const release=releaseIntent(g,g.players[holder],moves[holder])
    if(release) handleFact(g,release)
  }
  if(g.pass && t>g.pass.arrive+32){
    const p=g.players[g.pass.to]
    pose(p,g.pass.low?'whiff':'miss',34)
    if(teamHuman(g,p.team)) flash(g,'MISSED PASS',70)
    g.pass=null
  }
  if(g.ball.holder!=null && g.ball.holder!==r.holder && r.penalty){
    // A declined handling violation must still leave a playable ball.
    g.ball.holder=null
    g.ball.v=vec(0,0,1)
  }
  recovery(g)
  if(g.alley||g.tactics[r.possession]==='alley')trackAlley(g)
  // A loose ball can roll off the ring or back onto the bed without a bounce.
  const {p,v}=g.ball
  const rolling=g.ball.holder==null && v.z===0 && p.z<=COURT.ball+matHeight(g.players,p.x,p.y)
  tickRef(r,t,rolling?surfaceAt(p.x,p.y):undefined)
  for(const p of g.players) if(p.active){
    const a=g.agents[p.id]
    const ended=a.stealAt+27===t && g.ball.holder!==p.id
    if(ended && p.pose==='steal' && human(g,p)) pose(p,'miss',22)
    animate(g,p)
    a.previous=a.current
  }
  if(live && g.setup.injuries && g.contacts.length)checkInjuries(g)
  if(stopped(g)) {
    g.stopped=0
    if(g.contacts.some(c=>c.kind==='goal'))g.ball.goalTick=t
    const score=r.events.slice(-6).find(e=>e.tick===t && e.kind==='score')
    if(score) for(const p of g.players) if(p.active && p.team===score.team) pose(p,p.id===score.player?'celebrate':'cheer',110)
  }
}
