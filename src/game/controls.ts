import { COURT, HZ, PHYSICS, TIMING } from '../preset.ts'
import { aimShot, bodyPoint, jumpPower, predictPlayer, solveArc, timeToLand } from '../physics/index.ts'
import type { Move } from '../physics/index.ts'
import { neutral, vec } from '../shared.ts'
import type { Action, Body, Contact, Input, Player, V2, Vec } from '../shared.ts'
import type { Fact } from '../rules/state.ts'
import type { Game } from './model.ts'
import { fatigue } from './conditioning.ts'
import { alleyCut, alleyHint, lobWindow } from './alley.ts'
import { assisted, enabled } from './assists.ts'
import { arcStrength } from './shooting.ts'
import { kickTiming } from './kicking.ts'
import { pressure, scoopTicks, specialty } from './specialties.ts'
import { attempt, distance, flash, human, mate, pose, select, toWorld, toward } from './model.ts'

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

/** Switch only on an explicit press or a secured change of control. A redirect
 * requested during a pass belongs to the intended receiver until ball contact. */
export function route(g:Game, inputs:[Input,Input], cpu:(p:Player)=>Input) {
  for(const t of [0,1] as const) {
    const id=g.controlled[t], current=inputs[t]
    const change=g.setup.manualSwitch ? fired(current,g.inputs[t],'switch') :
      fired(current,g.inputs[t],'pass') && g.ball.holder!==id && (!g.pass || g.players[g.pass.to].team!==t)
    if(id!=null && change && !attempt(g)){
      const target=mate(g,g.players[id])
      // A handoff in either direction must not release a buffered pass or
      // shot. Let the new driver choose what to do with the same live ball.
      const holder=g.ball.holder
      if(holder===id || holder===target.id){
        const a=g.agents[holder]
        a.charge=a.fire=a.passUntil=a.tossUntil=a.redirectUntil=-1
        delete a.meterVz
        a.mind=undefined
      }
      select(g,target)
      g.agents[target.id].previous={...current}
    }
    g.inputs[t]={...current}
  }
  for(const p of g.players) if(p.active) {
    const a=g.agents[p.id]
    const who=human(g,p)
    const input=who ? {...inputs[p.team]} : g.freeze.includes(p.id)? neutral() : {...cpu(p)}
    if(g.pass && p.team<g.setup.humans && g.players[g.pass.to].team===p.team){
      if(g.pass.to===p.id){
        const physical=inputs[p.team]
        input.redirect=physical.redirect || g.pass.redirect
        input.mod=physical.mod
        const cpuCatch=g.setup.manualSwitch && !who && input.toss && !g.pass.tip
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
          a.redirectUntil=Math.max(a.redirectUntil,g.pass.arrive+g.ref.config.buffer)
        } else if(g.ref.status==='live' && (physical.shoot || g.pass.tip)){
          // The pass stays loose, even if the receiver misses the hand tip.
          g.pass.tip=true
          g.pass.aim=toWorld(physical)
          input.toss=false
        }
      } else if(g.pass.from===p.id) input.redirect=false
    }
    a.current=input
    const old=a.previous, buffer=g.ref.config.buffer, held=g.ball.holder===p.id
    if(fired(input,old,'toss')) a.tossUntil=g.tick+buffer
    if(fired(input,old,'pass') && held) a.passUntil=g.tick+buffer
    if(fired(input,old,'redirect')) {
      a.redirectUntil=g.tick+buffer
      // A later press can meet an existing toss without changing its trajectory.
      if(who && !input.mod && ownToss(g,p) && g.tick<=g.ball.ignoreUntil)
        a.headerUntil=g.ball.ignoreUntil+Math.round(.22*HZ)
      if(attempt(g) && held) a.redirectUntil=g.tick+HZ
    }
    if(held){
      if(attempt(g) && p.grounded && !g.attempting){
        g.ball.setupFoot=input.mod && !input.shoot
        if(g.ball.setupFoot) g.ball.p=bodyPoint(p,'foot')
      }
      if(fired(input,old,'shoot') || (input.shoot && a.charge<0 && a.fire<0)) a.charge=g.tick
      if(!input.shoot && old.shoot && a.charge>=0 && a.fire<0){
        // Lock in the player's choice even when assistance delays release.
        a.fire=g.tick
        a.meterVz=p.grounded?COURT.launch:p.v.z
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
  if(held && r.inbound && g.attempting && p.grounded && p.id===r.restartPlayer) return {...toward(p.p,center),face:toward(p.p,goal)}
  if(held && r.firstJump && p.grounded && Math.hypot(p.p.x,p.p.y)<=COURT.springs && g.attempting){
    return {x:0,y:.65,face:toward(p.p,goal)}
  }
  let face:V2|undefined
  const receiving=g.pass?.to===p.id
  if(held){
    face=input.pass?toward(p.p,mate(g,p).p):toward(p.p,goal)
    if(input.mod && !input.redirect && (v.x||v.y)) face=v
  } else if(input.mod && input.redirect && !(receiving && g.pass?.low)) face=v.x||v.y?v:receiving?p.face:toward(p.p,g.ball.p)
  else if(receiving || g.ball.holder==null || input.shoot || input.toss || !(v.x||v.y)) face=toward(p.p,g.ball.p)
  const move:Move={...v,pump:fired(input,a.previous,'pump'),face,edge:input.pump && input.mod}
  // Start the cut while the pass is in flight. Steering takes priority.
  if(g.alley?.lead===p.id&&!g.alley.returning&&g.tactics[p.team]==='alley'&&
      (!human(g,p)||(!v.x&&!v.y&&!input.pump&&!input.mod))){
    if(human(g,p))Object.assign(move,alleyCut(p,g.alley.side))
    if(p.compress>0)move.pump=true
  }
  // A tap still pumps the bounce. A sustained press loads the bed only
  // off the ball, so a carrier cannot stall the referee's grounding clock.
  if(human(g,p) && !held && !receiving && !input.mod && input.pump && a.previous.pump)
    move.chargeJump=true
  if(receiving || selfHeader(g,p)) {
    // Keep the forecast course under a pass or toss. Direction now aims the finish.
    move.x=move.y=0;move.pump=false
  }
  return move
}

function release(g:Game,p:Player,action:Action,part:Body,v:Vec,lock:number,origin?:Vec):Fact {
  const ball=g.ball,a=g.agents[p.id]
  const point=origin??bodyPoint(p,part)
  const fact:Fact={tick:g.tick,sub:1,kind:'release',player:p.id,action,part,intentional:true,
    p:{...point},before:{...p.v},after:{...v},feet:p.feet,launch:p.launch,descending:p.v.z<0}
  Object.assign(ball,{p:{...point},v,holder:null,ignore:p.id,ignoreUntil:g.tick+lock,crossing:false,locks:[],setupFoot:false})
  delete ball.scoop
  g.releaseAt=g.lastAction=g.tick
  a.charge=a.fire=a.passUntil=-1
  delete a.meterVz
  // One timed tap must request both halves of an explosion. Keep the
  // remaining catch window while the loose ball can still be stolen.
  if(action!=='explosion') a.tossUntil=-1
  return fact
}
export function shotVelocity(g:Game,p:Player,from:Vec,style:Action):Vec {
  const a=g.agents[p.id], forced=g.pass?.to===p.id && (g.pass.redirect||g.pass.tip||g.pass.low)
  const aim=forced ? g.pass!.aim : toWorld(a.current)
  const skill=style==='spens'?'spens':style==='kick'?'kicking':'shooting'
  const adjusted=forced && g.pass?.low?enabled(g.ref.config,skill):assisted(g,p,skill)
  const low=forced && g.pass?.low && g.pass.kickAt!=null
  const timing=low?kickTiming(g,g.pass!,g.pass!.kickAt).delta/12:p.grounded?0:-p.v.z/11
  // Preserve opening and free-throw trajectories for every roster and drill.
  const setPlay=attempt(g)
  const role=specialty(p), contest=setPlay?0:pressure(g,p)
  const hand=style==='shot', shooter=role==='shooter'
  const specialist=role==='kicker' && skill==='kicking'
  const aimFactor=hand ? 1 : .85
  const accuracy=.7+.045*(10-p.shooting)+.22*fatigue(p)
  const touch=setPlay?1:hand?(shooter?.66:.88):style==='spens'&&role==='spens'?.65:
    style==='header'&&role==='aerial'?.64:specialist?.8:1
  const crowd=contest*(hand&&shooter?.4:1)
  const carry=setPlay?1:hand?(shooter?.58:.84):1
  const cone=adjusted ? TIMING.assistedCone : TIMING.baseCone
  return aimShot(from,{
    arc:setPlay?undefined:hand?arcStrength(a.meterVz??p.v.z):style==='tip'?.55:undefined,
    speed:style==='shot'?TIMING.shootSpeed:style==='header'?TIMING.headerSpeed:TIMING.redirectSpeed,
    velocity:vec(p.v.x*carry,p.v.y*carry,p.v.z*carry),
    timing:timing*accuracy*touch*(1+crowd*.45),
    aim:{x:aim.x*aimFactor,y:aim.y*aimFactor},
    assist:cone*(1-crowd*.72),
  })
}
function handShot(g:Game,p:Player):Fact {
  const from=bodyPoint(p,'hands')
  const v=shotVelocity(g,p,from,'shot')
  pose(p,'shoot',34)
  const meterVz=g.agents[p.id].meterVz??p.v.z
  const fact=release(g,p,'shot','hands',v,26,from)
  if(!attempt(g))fact.meterVz=meterVz
  return fact
}
function passBall(g:Game,p:Player):Fact {
  const target=mate(g,p), a=g.agents[p.id], input=a.current
  const from=bodyPoint(p,'hands'), inbound=open(g,p)
  // Choose a reachable passing arc: catch above the mat, never during compression.
  const low=human(g,p) && input.mod && g.ref.status==='live'
  // On the return, lead the cutter before the landing that would put
  // their next jump over the line. Keep late feeds on the normal arc.
  const lob=g.alley?.wing===p.id&&!g.alley.returning&&input.redirect&&!low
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
  const dir=toward(land,from), aim=toWorld(input)
  const live=g.ref.status==='live'
  const redirect=live && input.redirect && !low
  const height=low?1.04:lob?5.36:live?5.12:3.82, reach=low?.76:.35
  const location=vec(land.x+dir.x*reach+aim.x*.8,land.y+dir.y*reach+aim.y*.8,land.z+height)
  const v=solveArc(from,location,t)
  // A good passer compensates for more of their own sideways momentum.
  const drift=(.08+.024*(9-p.control)+.065*fatigue(p))*(specialty(p)==='playmaker'?.45:1)
  v.x+=p.v.x*drift;v.y+=p.v.y*drift
  const tip=live && input.shoot && !redirect && !low && human(g,p)
  g.pass={from:p.id,to:target.id,tick:g.tick,arrive:g.tick+Math.round(HZ*t),redirect,tip,aim}
  if(low){
    g.pass.low=true
    g.agents[target.id].previous.redirect=g.inputs[p.team].redirect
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
  const from=bodyPoint(p,'hands')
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
  const at=predictPlayer(p,seconds,move)
  const to=vec(at.x+.38*p.face.x,at.y+.38*p.face.y,COURT.ball)
  a.drop='ground'
  a.redirectUntil=g.tick+Math.round(seconds*HZ)+30
  pose(p,'bobble',20)
  return release(g,p,'clamp','hands',solveArc(from,to,seconds),8,from)
}

/** Buffered intent never awards a score. Each return is a real, exposed launch. */
export function releaseIntent(g:Game,p:Player,move:Move):Fact|null {
  const a=g.agents[p.id], r=g.ref, input=a.current
  const t=g.tick, age=t-a.got, near=timeToLand(p)
  const auto=assisted(g,p,'bobbling'), shooting=assisted(g,p,'shooting')
  const ft=attempt(g), inbound=open(g,p), held=g.ball.holder===p.id
  if(!held) return null
  if(r.clamp===p.id) {
    if(!input.redirect && !p.grounded && age>=scoopTicks(p)) {
      if(r.status!=='live' && assisted(g,p,'spens') && p.v.z>1.5)return null
      const from=bodyPoint(p,'legs'), v=shotVelocity(g,p,from,'spens')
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
  if(ft && g.ball.setupFoot){
    if(input.redirect) return null
    a.redirectUntil=-1
    const from=bodyPoint(p,'foot')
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
  const a=g.agents[p.id],r=g.ref
  if(selfHeader(g,p))return ['QUEUED','SELF HEADER']
  if(attempt(g)){
    if(g.ball.setupFoot)return ['I','RELEASE AT PEAK FOR THREE']
    if(a.redirectUntil>=g.tick)return ['QUEUED','SELF HEADER']
    return g.attempting?['L','RELEASE AT APEX']:['L','HOLD TO LEAP   I SELF HEADER']
  }
  if(open(g,p)) return ['K','PASS  SPACE ENTER  SHIFT+I SPENS']
  if(jumpPower(p))return ['SPACE','RELEASE TO JUMP']
  if(ownToss(g,p) && g.tick<g.ball.ignoreUntil)return ['I','SELF HEADER FOR TWO']
  if(g.pass && g.pass.to===mate(g,p).id && r.status==='live') {
    if(g.pass.low){
      const grade=kickTiming(g,g.pass,g.pass.kickAt).grade
      if(g.pass.kickAt!=null)return ['KICK',grade==='EARLY'?'EARLY   TAP I AGAIN':grade]
      return ['I',grade==='EARLY'?'WAIT FOR THE LOW PASS':grade==='LATE'?'LATE':'KICK NOW']
    }
    if(g.pass.redirect)return ['QUEUED',a.current.mod?'REAR REDIRECT':'HEADER']
    if(g.pass.tip)return ['QUEUED','HAND TIP']
    if(g.alley?.lead===p.id&&!g.alley.returning)return ['CUT','LET GO TO CUT OR STEER UP FRONT']
    if(g.alley?.returning)return ['ALLEY OOP','CATCH THE RETURN']
    return ['I','HEADER   L HAND TIP']
  }
  if(g.ball.holder===p.id) {
    if(r.clamp===p.id) return ['I','RELEASE AT PEAK   SPENS 2']
    if(a.charge>=0) return ['L','GREEN FOR HIGH ARC']
    if(r.mustBobble===p.id) return ['J','BOBBLE OR K PASS']
    if(r.status!=='live') return ['I','SEND TO MAT  SHIFT+I SPENS']
    return alleyHint(g,'K','L','I')??['L','SHOOT  I SELF HEADER  K PASS  SHIFT+I SPENS']
  }
  if(a.drop==='ground')return ['SHIFT+I','HOLD TO CATCH WITH LEGS']
  if(g.ref.possession!==p.team) return ['L','BLOCK   J STEAL   '+(g.setup.manualSwitch?'U':'K')+' SWITCH']
  if(g.setup.manualSwitch && g.ball.holder!=null)return ['U','SWITCH OR GET OPEN FOR A PASS']
  if(r.status!=='live' && (r.mat || g.tick-a.matAt<150)) return ['I','HOLD TO POP']
  if(a.want==='header') return ['I','HEADER QUEUED']
  return ['J','CATCH   I REDIRECT']
}
