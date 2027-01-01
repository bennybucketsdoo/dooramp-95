import { COURT, HZ, PHYSICS, TIMING } from '../preset.ts'
import { aimShot, bodyPoint, jumpPower, predictPlayer, solveArc, timeToLand } from '../physics/index.ts'
import type { Move } from '../physics/index.ts'
import { neutral, vec } from '../shared.ts'
import type { Action, Body, Contact, Input, MatchInputs, Player, V2, Vec } from '../shared.ts'
import type { Fact } from '../rules/state.ts'
import type { Game } from './model.ts'
import { fatigue } from './conditioning.ts'
import { alleyCut, alleyHint, lobWindow } from './alley.ts'
import { assisted, enabled } from './assists.ts'
import { canDrop, dropVelocity, onBed, plantedPop, popDrop, popFace, walkingOn } from './groundPop.ts'
import { actions, actionHint, defend } from './actions.ts'
import { arcStrength, shotWindow, timedRelease, finishWindow, finishPoints } from './shooting.ts'
import { kickTiming } from './kicking.ts'
import { pressure, scoopTicks, specialty } from './specialties.ts'
import { attempt, cancelShotSetup, distance, fixedTeam, flash, human, legacyBuffer, mate, pose, readInputs, seatOf, select, teamHuman, toWorld, toward } from './model.ts'

const open = (g:Game,p:Player) => g.ref.phase==='inbound' && g.ball.holder===p.id
const goal={x:0,y:COURT.goalY}
const center={x:0,y:0}
export const fired = (input:Input,old:Input,key:Exclude<keyof Input,'x'|'y'>) => input[key] && !old[key]

export function ownToss(g:Game,p:Player) {
  const a=g.agents[p.id],r=g.ref,last=r.lastRelease
  const eligible=r.phase==='play' && r.status==='live' || attempt(g) && r.shooter===p.id
  return eligible && !a.drop && g.ball.holder==null &&
    g.ball.ignore===p.id && last?.player===p.id && last.tick===a.lastBobble &&
    (last.action==='bobble' || last.action==='explosion')
}
export const selfHeader=(g:Game,p:Player)=> (g.agents[p.id].headerUntil??-1)>=g.tick && ownToss(g,p)

// Read the shooter before routing either team so a simultaneous defense press
// gives the same result for the first and second seats.
function shootingNow(g:Game,inputs:MatchInputs){
  if(g.ref.shot)return true
  const id=g.ball.holder
  if(id==null)return false
  const seat=seatOf(g,g.players[id])
  return g.agents[id].charge>=0 || g.agents[id].fire>=0 || (seat>=0 && !!(inputs[seat]?.shoot || inputs[seat]?.mod))
}

// Only historical matches have an explicit switch command. A live player
// follows the receiver once the catch is secured, never during ball flight.
function recordedSwitch(g:Game, inputs:MatchInputs) {
  for(const t of [0,1] as const) {
    if(fixedTeam(g,t) || !teamHuman(g,t))continue
    const id=g.controlled[t], current=inputs[t]
    const manual=g.recordedSelection?.[t],defense=g.ref.possession!==t
    const loose=!defense && g.ball.holder!==id && (!g.pass || g.players[g.pass.to].team!==t)
    const change=g.setup.simpleControls?(defense || manual) && fired(current,g.inputs[t],'switch'):
      (manual || defense || loose) && fired(current,g.inputs[t],'switch') ||
      !manual && loose && fired(current,g.inputs[t],'pass')
    if(id!=null && change && !attempt(g)){
      const target=mate(g,g.players[id])
      // A handoff in either direction must not release a buffered pass or
      // shot. Let the new driver choose what to do with the same live ball.
      const holder=g.ball.holder
      if(holder===id || holder===target.id){
        const a=g.agents[holder]
        a.charge=a.fire=a.passUntil=a.tossUntil=a.redirectUntil=-1
        delete a.meterVz
        delete a.meterWindow
        delete a.finish
        delete a.rack
        delete a.popping
        delete a.setupReady
        delete a.gathered
        cancelShotSetup(g)
        a.mind=undefined
      }
      select(g,target)
      g.agents[target.id].previous={...current}
    }
  }
}

export function route(g:Game, inputs:MatchInputs, cpu:(p:Player)=>Input) {
  if(!g.setup.simpleControls || g.recordedSelection)recordedSwitch(g,inputs)
  const previous=g.inputs,shooting=!g.setup.simpleControls && shootingNow(g,inputs)
  let presses:Player[]|undefined
  g.inputs=readInputs(g,inputs)
  for(const p of g.players) if(p.active) {
    const a=g.agents[p.id]
    const seat=seatOf(g,p),who=seat>=0
    const source=who ? g.inputs[seat]! : g.freeze.includes(p.id)? neutral() : cpu(p)
    if(g.setup.simpleControls){
      if(actions(g,p,source,previous))(presses??=[]).push(p)
      continue
    }
    const input={...source}
    if(who && input.pass && g.ref.possession!==p.team){
      input.pass=false
      if(!previous[seat]?.pass){
        if(shooting)input.shoot=true
        else input.toss=true
      }
    }
    if(g.pass && g.players[g.pass.to].team===p.team){
      // A lone driver can direct a teammate's finish. With fixed positions
      // only the receiver (including a CPU substitute) can make that choice.
      const shared=!fixedTeam(g,p.team) && teamHuman(g,p.team)
      if(g.pass.to===p.id && (shared || who || g.pass.low)){
        const physical=shared?g.inputs[p.team]:source
        input.redirect=physical.redirect || g.pass.redirect
        input.mod=physical.mod
        const cpuCatch=g.recordedSelection?.[p.team] && !who && input.toss && !g.pass.tip
        input.toss=(physical.toss || !!cpuCatch) && !input.redirect
        if(g.pass.low){
          // The player's new tap drives the receiving foot, even with a CPU teammate.
          input.redirect=physical.redirect
          input.shoot=false
          input.toss=false
          if(fired(physical,a.previous,'redirect')){
            g.pass.kickAt=g.tick
            g.pass.aim=toWorld(physical)
          }
        } else if(input.redirect) {
          g.pass.tip=false
          g.pass.redirect=true
          g.pass.aim=toWorld(physical)
          a.redirectUntil=Math.max(a.redirectUntil,g.pass.arrive+legacyBuffer(g))
        } else if(g.ref.status==='live' && (physical.shoot || g.pass.tip)){
          // The pass stays loose, even if the receiver misses the hand tip.
          g.pass.tip=true
          g.pass.aim=toWorld(physical)
          input.toss=false
        }
      } else if(shared && g.pass.from===p.id) input.redirect=false
    }
    a.current=input
    const old=a.previous, buffer=legacyBuffer(g), held=g.ball.holder===p.id
    if(fired(input,old,'toss')) a.tossUntil=g.tick+buffer
    // Holding Defend through a steal mustn't pass the ball straight back.
    if(fired(input,old,'pass') && held && (!who || !previous[seat]?.pass))a.passUntil=g.tick+buffer
    if(fired(input,old,'redirect')) {
      a.redirectUntil=g.tick+buffer
      // A later press can meet an existing toss without changing its trajectory.
      if(who && !input.mod && ownToss(g,p) && g.tick<=g.ball.ignoreUntil)
        a.headerUntil=g.ball.ignoreUntil+Math.round(.22*HZ)
      // The run in from the yard lasts longer than an ordinary button buffer.
      if(held && (attempt(g) || who && !input.mod && g.ref.status!=='live' && p.grounded))a.redirectUntil=g.tick+HZ
    }
    if(held){
      if(attempt(g) && p.grounded && !g.attempting){
        g.ball.setupFoot=input.mod && !input.shoot
        if(g.ball.setupFoot) g.ball.p=bodyPoint(p,'foot')
      }
      if(fired(input,old,'shoot') || (input.shoot && a.charge<0 && a.fire<0)){
        a.charge=g.tick
        if(who && !attempt(g) && g.ref.status!=='live' && g.ref.clamp!==p.id){
          // Lower the held ball to the shoe while the player lines up a kick.
          g.ball.setupFoot=true
          const foot=bodyPoint(p,'foot')
          g.ball.scoop={tick:g.tick,duration:14,offset:vec(g.ball.p.x-foot.x,g.ball.p.y-foot.y,g.ball.p.z-foot.z)}
        }
      }
      if(!input.shoot && old.shoot && a.charge>=0 && a.fire<0){
        // Lock in the player's choice even when assistance delays release.
        a.fire=g.tick
        a.meterVz=p.grounded?COURT.launch:p.v.z
        a.meterWindow=shotWindow(g.ball.setupFoot?3:1,p.p)
      }
      if(!input.redirect && old.redirect && (g.ref.clamp===p.id || attempt(g) && g.ball.setupFoot)){
        a.meterVz=p.grounded?COURT.launch:p.v.z
        a.meterWindow=shotWindow(g.ball.setupFoot?3:2,p.p)
      }
      if(attempt(g) && (input.shoot || input.pump || input.redirect || a.fire>=0)) g.attempting=true
      if(open(g,p) && (input.pump || input.toss || input.redirect || input.shoot)) g.attempting=true
    } else {
      const anchor=specialty(p)==='anchor'
      if(fired(input,old,'shoot')) a.blockUntil=g.tick+16+2*p.defense+(anchor?6:0)
      if(fired(input,old,'toss') && g.ref.possession!==p.team && g.tick-a.stealAt>58-2*p.defense-(anchor?7:0)) {
        a.stealAt=g.tick
        pose(p,'steal',28)
      }
      if(input.shoot && p.pose!=='block' && g.ref.possession!==p.team) pose(p,'block',32)
    }
  }
  if(presses)for(const p of presses)defend(g,p,true)
}

/** Human and computer inputs use the same screen axes and locomotion limits. */
export function motion(g:Game,p:Player):Move {
  const a=g.agents[p.id], input=a.current, r=g.ref
  const v=toWorld(input), held=g.ball.holder===p.id
  if(g.freeze.includes(p.id)) return {x:0,y:0,hold:true}
  if(attempt(g)){
    if(p.id!==r.shooter) return {x:0,y:0,hold:true,face:toward(p.p,g.ball.p)}
    return {x:0,y:p.grounded?-.6:0,hold:!g.attempting || !!r.attempt?.landed,pump:g.attempting && p.grounded,
      face:{x:0,y:1},edge:true}
  }
  if(r.openingRebound && p.team!==r.possession) return {x:0,y:0,hold:true,face:toward(p.p,g.ball.p)}
  if(g.setup.simpleControls && open(g,p) && p.grounded && !g.attempting){
    // Circle on the grass until committing to the inbound. Right follows
    // the tangent from the back to the right side, down backs away.
    const inward=toward(p.p,center),back=Math.min(0,input.y)
    return {x:input.x*inward.y+back*inward.x,y:-input.x*inward.x+back*inward.y,
      face:input.pass?toward(p.p,mate(g,p).p):inward}
  }
  if(g.setup.simpleControls && (a.popping || plantedPop(g,p.id))){
    if(plantedPop(g,p.id))return {x:0,y:0,hold:true,face:p.face}
    if(walkingOn(g,p))return {...toward(p.p,center),face:toward(p.p,center),walkOn:true}
    if(p.grounded && !onBed(p))return {...toward(p.p,center),face:toward(p.p,center)}
    return {x:0,y:0,hold:p.grounded,face:popFace(p)}
  }
  if(held && r.inbound && g.attempting && p.grounded && p.id===r.restartPlayer){
    const inward=toward(p.p,center)
    if(g.setup.simpleControls)return {...inward,face:inward,walkOn:true}
    return {...inward,face:toward(p.p,goal)}
  }
  // Plant beside the kick rather than jumping away from a set ball.
  if(g.setup.simpleControls && held && p.grounded && a.finish==='kick' && g.ball.groundSpot &&
      p.id===r.restartPlayer && r.launchTick[p.id]<0)return {x:0,y:0,hold:true,face:p.face}
  if(held && r.firstJump && p.grounded && Math.hypot(p.p.x,p.p.y)<=COURT.springs && g.attempting){
    if(g.setup.simpleControls && p.id===r.restartPlayer && r.launchTick[p.id]<0){
      // The first bounce goes inward from whichever side we entered.
      const inward=toward(p.p,center)
      return {x:inward.x*.65,y:inward.y*.65,face:inward}
    }
    return {x:0,y:.65,face:toward(p.p,goal)}
  }
  let face:V2|undefined
  const receiving=g.pass?.to===p.id
  if(held){
    face=input.pass?toward(p.p,mate(g,p).p):toward(p.p,goal)
    if(!g.setup.simpleControls && input.mod && !input.redirect && (v.x||v.y)) face=v
  } else if(input.mod && input.redirect && !(receiving && g.pass?.low)) face=v.x||v.y?v:receiving?p.face:toward(p.p,g.ball.p)
  else if(receiving || g.ball.holder==null || input.shoot || input.toss || !(v.x||v.y)) face=toward(p.p,g.ball.p)
  if(held && g.ball.groundSpot){
    const dx=g.ball.groundSpot.x-p.p.x,dy=g.ball.groundSpot.y-p.p.y
    const adjust=Math.hypot(dx,dy)>1.2
    return {x:adjust?dx*.6:0,y:adjust?dy*.6:0,face:toward(p.p,goal)}
  }
  const move:Move={...v,pump:fired(input,a.previous,'pump'),face,edge:input.pump && input.mod}
  // Start the cut while the pass is in flight. Steering takes priority.
  if(g.alley?.lead===p.id&&!g.alley.returning&&g.tactics[p.team]==='alley'&&
      (!human(g,p)||(!v.x&&!v.y&&!input.pump&&!input.mod))){
    if(human(g,p))Object.assign(move,alleyCut(p,g.alley.side))
    if(!g.setup.simpleControls && p.compress>0)move.pump=true
  }
  // A tap still pumps the bounce. A sustained press loads the bed only
  // off the ball, so a carrier cannot stall the referee's grounding clock.
  if(human(g,p) && !held && !receiving && !input.mod && input.pump && a.previous.pump)
    move.chargeJump=true
  if(receiving || selfHeader(g,p)) {
    // Keep the forecast course under a pass or toss. Direction now aims the finish.
    move.x=move.y=0;move.pump=false
    if(g.setup.simpleControls && a.finish==='header')move.face=toward(p.p,goal)
  }
  // Start compression in the exact stance that earned the line on the
  // knee catch. Turning toward the dome can otherwise pivot a toe over it.
  if(g.setup.simpleControls && held && p.grounded && !p.compress && r.lineTick[p.id]===g.tick-1)
    move.face={x:0,y:0}
  return move
}

function release(g:Game,p:Player,action:Action,part:Body,v:Vec,lock:number,origin?:Vec):Fact {
  const ball=g.ball,a=g.agents[p.id]
  const point=origin??bodyPoint(p,part)
  const fact:Fact={tick:g.tick,sub:1,kind:'release',player:p.id,action,part,intentional:true,
    p:{...point},before:{...p.v},after:{...v},feet:p.feet,launch:p.launch,descending:p.v.z<0}
  Object.assign(ball,{p:{...point},v,holder:null,ignore:p.id,ignoreUntil:g.tick+lock,crossing:false,locks:[],setupFoot:false})
  delete ball.scoop
  delete ball.rackArm
  delete ball.headerLift
  delete ball.groundSet
  delete ball.groundSpot
  g.releaseAt=g.lastAction=g.tick
  a.charge=a.fire=a.passUntil=-1
  delete a.popping
  delete a.meterVz
  delete a.meterWindow
  // One timed tap must request both halves of an explosion. Keep the
  // remaining catch window while the loose ball can still be stolen.
  if(action!=='explosion') a.tossUntil=-1
  return fact
}
export function shotVelocity(g:Game,p:Player,from:Vec,style:Action):Vec {
  const a=g.agents[p.id], forced=g.pass?.to===p.id && (g.pass.redirect||g.pass.tip||g.pass.low)
  const aim=g.setup.simpleControls && human(g,p)?{x:0,y:0}:forced ? g.pass!.aim : toWorld(a.current)
  const skill=style==='spens'?'spens':style==='kick'?'kicking':'shooting'
  const adjusted=forced && g.pass?.low && !fixedTeam(g,p.team)?enabled(g.ref.config,skill):assisted(g,p,skill)
  const low=forced && g.pass?.low && g.pass.kickAt!=null
  const points=style==='kick'?3:style==='spens'||style==='header'?2:1
  const held=g.ball.holder===p.id
  const header=g.setup.simpleControls && style==='header' && a.finish==='header'
  const rack=g.setup.simpleControls && style==='shot' && a.finish==='rack'
  const vz=held || header?a.meterVz??p.v.z:p.v.z
  const window=(held || header) && a.meterWindow!=null?a.meterWindow:shotWindow(points,p.p)
  const timed=timedRelease(vz,window)
  // The opening toss decides possession and awards no points. Its existing
  // jump assistance still controls the actual launch when Shoot is tapped.
  const opening=g.ref.phase==='opening' && !g.ref.openingRebound
  const manual=(human(g,p) || g.setup.simpleControls) && !opening && !low && (style==='shot' || header || style==='spens' || style==='kick' && held)
  const timing=low?kickTiming(g,g.pass!,g.pass!.kickAt).delta/12:p.grounded?0:-(manual?timed.velocity:p.v.z)/11
  // Set plays have no nearby defender and keep the standard set-shot arc.
  const setPlay=attempt(g)
  const role=specialty(p), contest=setPlay?0:pressure(g,p)
  const hand=style==='shot', shooter=role==='shooter'
  const specialist=role==='kicker' && skill==='kicking'
  const aimFactor=hand ? 1 : .85
  const accuracy=(.7+.045*(10-p.shooting)+.22*fatigue(p))*(rack?.62:1)
  const touch=setPlay?1:hand?(shooter?.66:.88):style==='spens'&&role==='spens'?.65:
    style==='header'&&role==='aerial'?.64:specialist?.8:1
  const crowd=contest*(hand&&shooter?.4:1)
  const carry=g.setup.simpleControls && style==='kick'?0:rack?.25:setPlay?1:hand?(shooter?.58:.84):1
  const miss=manual?Math.max(0,Math.abs(timed.error)-1):0
  const cone=(adjusted ? TIMING.assistedCone : TIMING.baseCone)/(1+miss*.8)
  const launch=aimShot(from,{
    arc:setPlay || rack?undefined:hand?arcStrength(manual?timed.velocity:vz):style==='tip'?.55:undefined,
    speed:rack?38:style==='shot'?TIMING.shootSpeed:style==='header'?TIMING.headerSpeed:TIMING.redirectSpeed,
    velocity:vec(p.v.x*carry,p.v.y*carry,p.v.z*carry),
    timing:timing*accuracy*touch*(1+crowd*.45),
    aim:{x:aim.x*aimFactor,y:aim.y*aimFactor},
    assist:cone*(1-crowd*.72),
  })
  // A badly mistimed release pulls to one side. Apply the error to the
  // initial velocity only, so the frame and defenders still decide the play.
  if(miss>0){
    const spread=Math.min(.48,miss*.135*accuracy*(1+crowd*.35))
    launch.x+=Math.sign(timed.error)*spread*launch.y
  }
  return launch
}
function handShot(g:Game,p:Player):Fact {
  const from=bodyPoint(p,'hands')
  const v=shotVelocity(g,p,from,'shot')
  pose(p,'shoot',34)
  const meterVz=g.agents[p.id].meterVz??p.v.z
  const window=g.agents[p.id].meterWindow??shotWindow(1,p.p)
  g.agents[p.id].lastMeter={tick:g.tick,points:1,vz:meterVz,window}
  const fact=release(g,p,'shot','hands',v,26,from)
  if(!attempt(g))fact.meterVz=meterVz
  return fact
}
function passBall(g:Game,p:Player):Fact {
  const target=mate(g,p), a=g.agents[p.id], input=a.current
  const from=g.ball.headerLift!=null?g.ball.p:bodyPoint(p,'hands'), inbound=open(g,p)
  // The sender aims the pass. A teammate may request a finish on the
  // very same tick, before the first in-flight input arrives.
  const separate=fixedTeam(g,p.team) && teamHuman(g,p.team)
  const finish=separate?g.agents[target.id].current:input
  // Choose a reachable passing arc: catch above the mat, never during compression.
  const low=!g.setup.simpleControls && human(g,p) && input.mod && g.ref.status==='live'
  // On the return, lead the cutter before the landing that would put
  // their next jump over the line. Keep late feeds on the normal arc.
  const lob=g.alley?.wing===p.id&&!g.alley.returning&&(g.setup.simpleControls||finish.redirect)&&!low
  const left=lob?timeToLand(target):0
  const deadline=left>lobWindow?left:Infinity
  const ideal=Math.max(low?.54:.36,Math.min(.68,.27+distance(p.p,target.p)/23,deadline-.03))
  let t=ideal, best=Infinity
  for(let f=ideal-.12;f<=ideal+.34&&f<deadline;f+=.04){
    const z=predictPlayer(target,f).z
    const cost=Math.abs(ideal-f)+(z<.3?.46:0)-Math.min(z,1.5)*.09
    if(cost<best){ t=f; best=cost }
  }
  const land=predictPlayer(target,t)
  const dir=toward(land,from), aim=g.setup.simpleControls?{x:0,y:0}:toWorld(input)
  const live=g.ref.status==='live'
  const redirect=!g.setup.simpleControls && live && finish.redirect && !low
  const height=low?1.04:lob?5.36:live?5.12:3.82, reach=low?.76:.35
  const location=vec(land.x+dir.x*reach+aim.x*.8,land.y+dir.y*reach+aim.y*.8,land.z+height)
  const v=solveArc(from,location,t)
  // A good passer compensates for more of their own sideways momentum.
  const drift=(.08+.024*(9-p.control)+.065*fatigue(p))*(specialty(p)==='playmaker'?.45:1)
  v.x+=p.v.x*drift;v.y+=p.v.y*drift
  const tip=!g.setup.simpleControls && live && finish.shoot && !redirect && !low && human(g,separate?target:p)
  g.pass={from:p.id,to:target.id,tick:g.tick,arrive:g.tick+Math.round(HZ*t),redirect,tip,aim:separate?toWorld(finish):aim}
  if(low){
    g.pass.low=true
    g.pass.kickRadius=shotWindow(3,land)
    if(!separate)g.agents[target.id].previous.redirect=g.inputs[p.team].redirect
  }
  a.redirectUntil=-1
  pose(p,'pass',29)
  return release(g,p,inbound?'inbound':'pass','hands',v,28,from)
}
function matDrop(g:Game,p:Player,move:Move):Fact {
  const a=g.agents[p.id], from=bodyPoint(p,'hands')
  // Intersect the fabric first. Aim the ricochet at a moving player's future
  // knee; the actual surface restitution, traffic and input still decide it.
  const down=-11.4, speed=Math.sqrt(down*down+2*COURT.gravity*(from.z-COURT.ball))
  const strike=(down+speed)/COURT.gravity
  const t=strike+Math.max(.35,2*speed*PHYSICS.matRestitution/COURT.gravity-.19)
  const dest=predictPlayer(p,t,move)
  const v=vec((dest.x+p.face.x*.48-from.x)/t,(dest.y+p.face.y*.48-from.y)/t,down)
  a.matAt=g.tick; a.redirectUntil=-1
  pose(p,'bobble',24)
  return release(g,p,'mat','hands',v,Math.round((strike+.04)*HZ),from)
}
function tossBall(g:Game,p:Player,move:Move,explosion:boolean):Fact {
  const a=g.agents[p.id]
  const t=explosion?TIMING.explosionFlight:Math.max(.38,Math.min(1.12,timeToLand(p)+.34))
  const from=g.ball.headerLift!=null?g.ball.p:bodyPoint(p,'hands')
  const point=predictPlayer(p,t,{...move,pump:false})
  const target=vec(point.x+p.face.x*.84,point.y+p.face.y*.84,point.z+3.8)
  const v=solveArc(from,target,t)
  if(explosion) {
    v.z=Math.max(p.v.z+4.6,v.z);a.explosionAt=g.tick
    // Regrabbing is the second half of the move, even on short buffers.
    a.tossUntil=Math.max(a.tossUntil,g.tick+TIMING.explosionCatch+Math.max(0,p.control-7))
  }
  a.lastBobble=g.tick
  pose(p,'bobble',26)
  return release(g,p,explosion?'explosion':'bobble','hands',v,
    explosion?TIMING.explosionLock:Math.max(18,Math.round(HZ*(t-.135))),from)
}
// Lead the forehead on this rise, or the next bounce if there's no time
// left before landing. Only the thrower has a lockout on the exposed toss.
function tossHeader(g:Game,p:Player):Fact{
  const a=g.agents[p.id],near=timeToLand(p)
  const next=near<.4 || g.ref.mustBobble===p.id
  const seconds=next?near+.48:Math.max(.18,Math.min(.3,p.v.z/COURT.gravity))
  const from=bodyPoint(p,'hands')
  const dest=predictPlayer(p,seconds)
  const target=vec(dest.x+p.face.x*.76,dest.y+p.face.y*.76,dest.z+5.15)
  const flight=Math.round(seconds*HZ)
  a.headerUntil=g.tick+flight+12
  a.lastBobble=g.tick
  a.redirectUntil=-1
  pose(p,'bobble',Math.min(26,flight))
  return release(g,p,'bobble','hands',solveArc(from,target,seconds),flight-4,from)
}
function setupSpens(g:Game,p:Player):Fact {
  const a=g.agents[p.id]
  const from=bodyPoint(p,'hands')
  const v=vec(p.v.x-p.face.x*2.4,p.v.y-p.face.y*2.4,p.v.z-10.5)
  a.drop='clamp'
  a.redirectUntil=-1
  pose(p,'clamp',46)
  return release(g,p,'clamp','hands',v,9,from)
}

// Set the ball DOWN beside the shoes on the inbound. No knee pop, no
// automatic hand catch. The player must actually secure it with the legs.
function setDown(g:Game,p:Player,move:Move):Fact{
  const a=g.agents[p.id],from=bodyPoint(p,'hands')
  const seconds=p.grounded?.15:Math.max(.14,Math.min(.32,timeToLand(p)))
  // The entry stride ends on this landing. Aim for the ankles during
  // compression, not where another walking step would put them.
  const at=predictPlayer(p,seconds,move.walkOn?undefined:move)
  const to=vec(at.x+.38*p.face.x,at.y+.38*p.face.y,COURT.ball)
  a.drop='ground'
  if(!g.setup.simpleControls)a.redirectUntil=g.tick+Math.round(seconds*HZ)+30
  pose(p,'bobble',20)
  return release(g,p,'clamp','hands',solveArc(from,to,seconds),8,from)
}

// Normal play always uses a physical release and the referee's contacts.
// A held shot never stalls the bounce or causes a forced shot at landing.
function simpleRelease(g:Game,p:Player,move:Move):Fact|null{
  const a=g.agents[p.id],r=g.ref,t=g.tick,age=t-a.got
  const set=attempt(g),inbound=open(g,p),near=timeToLand(p)
  if(!set && a.current.pass && (inbound || !p.grounded) && a.fire<0)return passBall(g,p)
  if(a.current.redirect && human(g,p) && canDrop(g,p)){
    const from=bodyPoint(p,'hands')
    pose(p,'bobble',24)
    return release(g,p,'drop','hands',dropVelocity(p,from),8,from)
  }
  if(a.finish==='kick' && a.fire<0)return null
  if(!set && a.finish==='spens' && r.clamp!==p.id){
    if(!inbound && (p.grounded || near<=.32))return setDown(g,p,move)
    return null
  }
  if(!set && r.status!=='live' && a.popping && a.charge<0){
    if(!p.grounded || !onBed(p) || p.compress || move.walkOn || t-Math.max(p.landTick,a.got)<8 || g.ball.scoop)return null
    const {from,v,lock}=popDrop(g,p)
    const fact=release(g,p,'mat','hands',v,lock,from)
    fact.groundPop=true
    return fact
  }
  if(a.fire>=0 && a.finish!=null && !inbound){
    const finish=a.finish
    if(finish==='kick'){
      if(g.ball.groundSet!==1 || !p.grounded || r.inbound || !p.feet.some(f=>f.surface==='mat'||f.surface==='springs'))return null
    }else if(p.grounded)return null
    if(finish==='header' && (g.ball.headerLift??0)<2)return null
    if(finish==='rack' && t-a.fire<12 && near>.06)return null
    if(set && p.v.z>1.2 && assisted(g,p,'shooting'))return null
    const points=finishPoints(finish)
    const vz=a.meterVz??p.v.z,window=a.meterWindow??finishWindow(finish,p.p)
    a.lastMeter={tick:t,points,vz,window}
    if(finish==='header'){
      // The palms let go at the brow. The ball is briefly free, then
      // the swept head contact redirects it on this jump. Keep the old
      // long toss for legacy controls only.
      const from=g.ball.p
      const v=vec(p.v.x*.25-2.5*p.face.x,p.v.y*.25-2.5*p.face.y,p.v.z+.85)
      a.lastBobble=t
      a.headerUntil=t+3
      const fact=release(g,p,'bobble','hands',v,1,from)
      fact.selfHeader=true
      a.meterVz=vz
      a.meterWindow=window
      return fact
    }
    const part=finish==='spens'?'legs':finish==='kick'?'foot':'hands'
    const action=finish==='rack'?'shot':finish
    const from={...g.ball.p}
    const v=shotVelocity(g,p,from,action)
    pose(p,action==='shot'?'shoot':action,finish==='rack'?46:38)
    const fact=release(g,p,action,part,v,26,from)
    fact.meterVz=vz
    if(finish==='kick')fact.groundKick=true
    if(finish==='rack'){
      fact.rack=a.rack
      flash(g,a.rack==='alley'?'ALLEY-OOP RACK':'RACK',70)
    }
    delete a.finish
    delete a.rack
    return fact
  }
  if(set || inbound || p.grounded || age<2 || r.clamp===p.id)return null
  if(near<TIMING.approachSeconds && a.fire<0){
    delete a.finish
    return tossBall(g,p,move,false)
  }
  return null
}

/** Buffered intent never awards a score. Each return is a real, exposed launch. */
export function releaseIntent(g:Game,p:Player,move:Move):Fact|null {
  const a=g.agents[p.id], r=g.ref, input=a.current
  const t=g.tick, age=t-a.got, near=timeToLand(p)
  const auto=assisted(g,p,'bobbling'), shooting=assisted(g,p,'shooting')
  const ft=attempt(g), inbound=open(g,p), held=g.ball.holder===p.id
  if(!held) return null
  if(g.setup.simpleControls)return simpleRelease(g,p,move)
  if(r.clamp===p.id) {
    if(!input.redirect && !p.grounded && age>=scoopTicks(p)) {
      if(r.status!=='live' && assisted(g,p,'spens') && p.v.z>1.5)return null
      const from=bodyPoint(p,'legs'), v=shotVelocity(g,p,from,'spens')
      a.lastMeter={tick:t,points:2,vz:a.meterVz??p.v.z,window:a.meterWindow??shotWindow(2,p.p)}
      pose(p,'spens',41)
      return release(g,p,'spens','legs',v,26,from)
    }
    return null
  }
  if(!ft && a.passUntil>=t && (inbound || !p.grounded)) return passBall(g,p)
  if(!ft && r.status!=='live' && input.mod && input.redirect) {
    if((p.grounded && !r.firstJump && Math.hypot(p.p.x,p.p.y)<=COURT.springs) || (!p.grounded && near<=.32))
      return setDown(g,p,move)
    return null
  }
  if(p.grounded) return null
  if(g.ball.setupFoot){
    if(ft ? input.redirect : a.fire<0 || r.phase!=='play' || r.inbound)return null
    a.redirectUntil=-1
    const from=bodyPoint(p,'foot')
    a.lastMeter={tick:t,points:3,vz:a.meterVz??p.v.z,window:a.meterWindow??shotWindow(3,p.p)}
    pose(p,'kick',38)
    return release(g,p,'kick','foot',shotVelocity(g,p,from,'kick'),24,from)
  }
  const redirect=a.redirectUntil>=t || (input.redirect && !a.previous.redirect)
  if(redirect && (!ft || p.v.z<7)){
    if(!ft && r.status==='live' && input.mod)return setupSpens(g,p)
    if(ft || (r.status==='live' && (input.y>-.5 || input.toss || a.tossUntil>=t)))return tossHeader(g,p)
    if(p.v.z<4.2 || !assisted(g,p,'pop') || (age>2 && near<.17)) return matDrop(g,p,move)
    a.redirectUntil=Math.max(a.redirectUntil,t+12)
  }
  if(a.fire>=0) {
    const early=p.v.z>(ft?1.2:2.25)
    if(!shooting || !early || near<.12) return handShot(g,p)
  }
  if(ft) return null
  if(age<2) return null
  const press=a.tossUntil>=t
  const rescue=near<TIMING.approachSeconds && age>2 && g.practice!==1 && r.explosion!==p.id
  const secondTap=fired(input,a.previous,'toss') && t-a.lastBobble<2*HZ && a.got>a.lastBobble && r.mustBobble!==p.id
  if(press && p.v.z<-.5 && near>.115 && near<.31 && r.status==='live' && !input.mod && (!auto || secondTap)){
    return tossBall(g,p,move,true)
  }
  if(r.explosion===p.id && auto && !press)return null
  if(press || (input.toss && auto && near<TIMING.assistedBobble) || (rescue && auto && a.charge<0 && a.fire<0)){
    if(auto && near>.28 && !input.mod){a.tossUntil=t+10;return null}
    return tossBall(g,p,move,false)
  }
  if(a.charge>=0 && shooting && rescue) return handShot(g,p)
  return null
}

export function animate(g:Game,p:Player) {
  const a=g.agents[p.id]
  p.poseAge++
  if(g.ball.holder===p.id && g.ref.clamp===p.id) {pose(p,'clamp');return}
  if(p.poseAge<p.poseTicks) return
  if(g.ball.holder===p.id){
    pose(p,g.ref.clamp===p.id?'clamp':a.charge>=0?'shoot':'hold')
  } else if(p.grounded) {
    pose(p,p.compress?(p.pump?'pump':'land'):Math.hypot(p.v.x,p.v.y)>.4?'run':'idle')
  } else pose(p,p.v.z>0?'rise':'fall')
}
export function contactPose(g:Game,c:Contact) {
  if(c.player==null) return
  const p=g.players[c.player]
  if(c.kind==='land' && c.before.z< -12 && p.poseTicks<=p.poseAge) pose(p,'land',14)
  if(c.kind==='collision' && c.action==='pump') {
    pose(p,'stumble',22)
    if(human(g,p)) flash(g,'BOUNCE STOLEN',65)
  }
  if(c.kind==='collision' && c.other!=null && c.part==='torso'){
    const q=g.players[c.other], speed=distance(c.before,c.after)
    if(speed>5) pose(q,'stumble',14)
    if(speed>1.45 && p.team!==q.team) for(const body of [p,q]){
      if(g.ball.holder!==body.id && body.poseAge>=body.poseTicks)pose(body,'bump',19)
    }
  }
}
export function nextHint(g:Game,p:Player):[string,string] {
  if(g.setup.simpleControls)return actionHint(g,p)
  const a=g.agents[p.id],r=g.ref
  if(selfHeader(g,p))return ['QUEUED','SELF HEADER']
  if(attempt(g)){
    if(g.ball.setupFoot)return ['I','RELEASE AT PEAK FOR THREE']
    if(a.redirectUntil>=g.tick)return ['QUEUED','SELF HEADER']
    return g.attempting?['L','RELEASE AT APEX']:['L','HOLD TO LEAP   I SELF HEADER']
  }
  if(open(g,p)) return ['K','PASS  POPUP POP UP  L KICK 3']
  if(jumpPower(p))return ['SPACE','RELEASE TO JUMP']
  if(ownToss(g,p) && g.tick<g.ball.ignoreUntil)return ['I','SELF HEADER FOR TWO']
  const fixed=fixedTeam(g,p.team)
  const cutting=g.alley?.lead===p.id && !g.alley.returning
  if(fixed && cutting)return ['CUT','LET GO TO CUT OR STEER UP FRONT']
  if(g.pass && g.pass.to===(fixed?p.id:mate(g,p).id) && r.status==='live') {
    if(g.pass.low){
      const grade=kickTiming(g,g.pass,g.pass.kickAt).grade
      if(g.pass.kickAt!=null)return ['KICK',grade==='EARLY'?'EARLY   TAP I AGAIN':grade]
      return ['I',grade==='EARLY'?'WAIT FOR THE LOW PASS':grade==='LATE'?'LATE':'KICK NOW']
    }
    if(g.pass.redirect)return ['QUEUED',a.current.mod?'REAR REDIRECT':'HEADER']
    if(g.pass.tip)return ['QUEUED','HAND TIP']
    if(cutting)return ['CUT','LET GO TO CUT OR STEER UP FRONT']
    if(g.alley?.returning)return ['ALLEY OOP','CATCH THE RETURN']
    if(fixed)return ['J','CATCH   I HEADER   L HAND TIP']
    return ['I','HEADER   L HAND TIP']
  }
  if(g.ball.holder===p.id) {
    if(r.clamp===p.id) return ['I','RELEASE AT PEAK   SPENS 2']
    if(a.charge>=0) return ['L',g.ball.setupFoot?'KICK 3   RELEASE IN GREEN':'RELEASE IN GREEN']
    if(r.mustBobble===p.id) return ['J','BOBBLE OR K PASS']
    if(r.status!=='live') return ['POPUP','POP UP  L KICK 3  SHIFT+I SPENS']
    return alleyHint(g,'K','L','I')??['L','SHOOT  I SELF HEADER  K PASS  SHIFT+I SPENS']
  }
  if(a.drop==='ground')return ['SHIFT+I','HOLD TO CATCH WITH LEGS']
  if(g.ref.possession!==p.team) {
    const action=shootingNow(g,g.inputs)?'BLOCK':'STEAL'
    return ['K',action]
  }
  if(fixed && (g.ball.holder!=null || g.pass?.from===p.id))return ['MOVE','GET OPEN FOR A PASS']
  if(r.status!=='live' && (r.mat || g.tick-a.matAt<150)) return ['POPUP','HOLD TO POP']
  if(a.want==='header') return ['I','HEADER QUEUED']
  return ['J','CATCH   I REDIRECT']
}
