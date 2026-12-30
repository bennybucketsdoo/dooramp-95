import { COURT as C, HZ } from '../preset.ts'
import { bodyPoint, insidePlane, predictPlayer, solveArc, timeToLand } from '../physics/index.ts'
import type { Hit, Move, Reach, Response } from '../physics/index.ts'
import { vec } from '../shared.ts'
import type { Action, Body, Contact, Player } from '../shared.ts'
import { kneeReach, onBed, plantedPop, popRebounded } from './groundPop.ts'
import { contactPose, selfHeader, shotVelocity } from './controls.ts'
import { assisted, enabled } from './assists.ts'
import { shotWindow } from './shooting.ts'
import { kickTiming, swinging } from './kicking.ts'
import { scoopTicks } from './specialties.ts'
import { fatigue } from './conditioning.ts'
import type { Game } from './model.ts'
import { attempt, distance, fixedTeam, flash, human, legacyBuffer, mate, overLine, pose, select, teamHuman, toward, toWorld } from './model.ts'
import { inGoalArea } from '../rules/shots.ts'
import { officiate, towardDome } from '../rules/index.ts'
import type { Fact } from '../rules/index.ts'

// The Huntsman needs a planted stance on the black. Normal aerial saves
// still go through the redirect controls and the ordinary Rule 7 check.
function huntsman(g:Game,p:Player):Reach|undefined {
  const {ball,ref:r,tick}=g
  if(!p.grounded||!p.feet.some(f=>f.surface==='mat'))return
  if(r.phase!=='play'||r.status!=='live'||!r.out||r.inbound||r.openingRebound||r.shot||
      r.entitled!=null||r.groundTick!=null||g.pass||insidePlane(ball.p)||!insidePlane(p.p)||
      ball.holder!=null||ball.v.z>=0||ball.p.z>3.6||
      ball.ignore===p.id&&tick<ball.ignoreUntil||tick<(ball.locks?.[p.id]??0))return
  if(p.poseTicks>p.poseAge&&p.pose!=='land'&&p.pose!=='pump')return
  const range=distance(p.p,ball.p)
  if(range<.72||range>2.35)return
  const ray=toward(p.p,ball.p),reach=Math.min(range+.1,1.65)
  // Only the swept ball/shoe intersection can trigger the standard save.
  return {player:p.id,action:'save',part:'foot',radius:.26,offset:vec(ray.x*reach,ray.y*reach,.51)}
}

/** Intersect the actual moving limb, including the small range of motion
 * afforded by reaching. A queued non-hand action never installs a catch. */
export function buildReaches(g:Game):Reach[] {
  const out:Reach[]=[], r=g.ref, t=g.tick, ball=g.ball
  if(r.config.mode==='league' && r.phase==='play' && r.clock===0 && !r.attempt) return out
  for(const p of g.players) {
    const a=g.agents[p.id], id=p.id, input=a.current
    a.want=null
    if(a.drop && t>g.releaseAt+60){
      a.drop=null;a.redirectUntil=-1
    }
    if(!p.active || g.freeze.includes(id) || distance(p.p,ball.p)>3.4) continue
    if(attempt(g) && !selfHeader(g,p)) continue
    if(r.openingRebound && p.id!==r.shooter) continue
    const add=(part:Body,action:Action,radius?:number) => out.push({player:id,part,action,radius})
    const pass=g.pass?.to===id, ownToss=r.lastRelease?.player===p.id
    if(g.setup.simpleControls && plantedPop(g,id) && p.grounded && onBed(p)){
      if(r.status!=='live'){
        a.want='knee'
        if(ball.v.z<0 && popRebounded(g,p))out.push(kneeReach(p))
      }else if(r.lastTouch===id && t-a.popAt<=HZ*.5){
        a.want='hands'
        if(ball.v.z<=0)add('hands','catch',.8)
      }
      continue
    }
    const directedPass=pass && !fixedTeam(g,p.team) && teamHuman(g,p.team)
    if(selfHeader(g,p)){
      a.want='header'
      if(!p.grounded && p.launchTick<g.tick){
        // The forward bend brings the forehead out over the chest.
        if(g.setup.simpleControls && a.finish==='header')
          out.push({player:id,part:'head',action:'header',offset:vec(.62*p.face.x,.62*p.face.y,4.94)})
        else add('head','header',.63)
      }
      continue
    }
    // Check again after movement. A queued lob or kick can span a landing.
    // Human-directed redirects (including a controlled pass) still face review.
    const queuedShot=!g.setup.simpleControls && (input.redirect || a.redirectUntil>=t || (pass && g.pass?.redirect))
    if(queuedShot && a.drop!=='clamp' && !human(g,p) && !attempt(g) &&
        r.status==='live' && overLine(g,p) && !directedPass){
      if(g.pass?.to===id)g.pass.redirect=false
      a.redirectUntil=-1
      input.redirect=false
      input.toss=true
    }
    const legPickup=input.mod && !g.pass && !r.inbound && r.mat && r.possession===p.team && ball.p.z<=1.2
    const direct=g.setup.simpleControls?(a.drop==='ground'||legPickup):human(g,p) && input.redirect && input.mod
    if(a.drop==='ground' && !direct){a.drop=null;a.redirectUntil=-1}
    if(direct && r.status!=='live' && !r.shot && (r.entitled==null || r.entitled===p.team)){
      a.want='spens'
      // Trap a low ball between the ankles. A set-down has to reach the
      // surface first. Keep auto-catch and the knee pop out of this path.
      const down=a.drop!=='ground'||g.recent.some(c=>c.kind==='bounce' && c.tick>g.releaseAt &&
        (c.surface==='mat'||c.surface==='springs'||c.surface==='ground'))
      if(down && ball.p.z<=1.2){
        out.push({player:id,part:'legs',action:'clamp',radius:assisted(g,p,'spens')?.71:.51,
          offset:vec(.36*p.face.x,.36*p.face.y,.47)})
      }
      continue
    }
    if(a.drop==='ground')a.drop=null
    if(a.drop){
      a.want='spens'
      add('legs','clamp')
      continue
    }
    const auto=g.setup.simpleControls || assisted(g,p,'pop'), foe=r.possession!==p.team
    if(pass && g.pass?.low) {
      const feed=g.pass
      a.want='kick'
      if(swinging(g,feed))add('foot','kick',.73)
      continue
    }
    if(g.pass?.low && g.pass.from===p.id)continue
    const recentMat=t-a.matAt<2.25*HZ
    const recentPop=t-a.popAt<.76*HZ
    const wantsI=(input.redirect || !g.setup.simpleControls && (a.redirectUntil>=t || pass && g.pass?.redirect)) && !recentPop
    const recover=ownToss && (r.lastRelease?.action==='bobble' || r.lastRelease?.action==='explosion')
    const airborne=!p.grounded
    if(!g.setup.simpleControls && r.status!=='live' && (wantsI || (auto && recentMat)) && !foe &&
        (r.mat || recentMat || !auto || input.mod)){
      if(!r.mat && recentMat) {a.want='knee';continue}
      const high=ball.p.z-p.p.z>3.85 && !recentMat
      if(!g.setup.simpleControls && !r.mat && input.mod){a.want='kick';add('foot','kick');continue}
      a.want=high?'header':'knee'
      if((auto || !human(g,p) || input.redirect) && ball.v.z>=-.08) continue
      // Only a pop-up gets the extra reach. Live headers and kicks use their own contacts.
      const tracking=(p.popUps-7)*.015
      if(recentMat || !high) add('knee','pop',.77+tracking)
      if(!recentMat) add('head','pop',.53+tracking)
      continue
    }
    if(p.name==='Eli Huntsman'&&(!wantsI||ball.p.z-p.p.z<1.3)&&
        !(human(g,p)&&(input.shoot||input.toss||a.blockUntil>=t||a.tossUntil>=t))){
      const reach=huntsman(g,p)
      if(reach){
        a.want='huntsman'
        // Start the pose on landing. Only install the swept reach on a
        // fully planted tick so a pre-landing intersection cannot count.
        if(p.compress!==C.compressionTicks)out.push(reach)
        continue
      }
    }
    if(!g.setup.simpleControls && wantsI && (r.status==='live' || !auto || input.mod)){
      if(!insidePlane(ball.p) && r.out && !attempt(g)){
        a.want='save';add('foot','save',.92);add('knee','save',.81);add('head','save',.74)
      } else if(input.mod) {
        const behind=(ball.p.x-p.p.x)*p.face.x+(ball.p.y-p.p.y)*p.face.y<-.08
        if(behind){a.want='rear';add('rear','rear')}
        else if(direct && r.status==='live'){
          a.want='spens'
          add('legs','clamp',assisted(g,p,'spens')?.69:.55)
          out.push({player:id,part:'legs',action:'clamp',offset:vec(.36*p.face.x,.36*p.face.y,.47),radius:.51})
        }
      } else {
        // A missed self-toss can still be headed. Only offer the low
        // redirect after a bounce or another player's touch.
        const ownFlight=recover && ball.ignore===id && !g.recent.some(c=>c.kind==='bounce'&&c.tick>g.releaseAt)
        a.want=ownFlight||ball.p.z-p.p.z>3.65?'header':'kick'
        add('head','header',.63)
        if(!ownFlight){
          add('foot','kick',.73)
          add('knee','kick',.66)
        }
      }
      continue
    }
    if(!g.setup.simpleControls && r.status==='live' && !foe && (pass && g.pass?.tip || input.mod && input.shoot && human(g,p))){
      a.want='tip'
      if(!p.grounded){
        out.push({player:id,part:'hands',action:'tip',offset:vec(p.face.x*.64,p.face.y*.64,5.12),radius:.84})
        add('hands','tip',.91)
      }
      continue
    }
    if((input.shoot || a.blockUntil>=t) && foe) {
      a.want='block'
      add('hands','block',1.06)
      out.push({player:id,part:'hands',action:'block',offset:vec(p.face.x*.86,p.face.y*.86,4.82),radius:.84})
      continue
    }
    if(recentMat && r.status!=='live' && !input.toss) continue
    if(r.shot?.player===p.id && t-r.shot.tick<42) continue
    if(g.pass?.from===p.id && t-g.pass.tick<55) continue
    const eligible=r.status==='live' || (!foe && r.status==='half') || r.inbound || r.entitled===p.team
    const ready=airborne && (p.v.z>0 || timeToLand(p)>.082)
    const active=input.toss || !g.setup.simpleControls && a.tossUntil>=t
    const catchHelp=g.setup.simpleControls || assisted(g,p,'catching')
    const directCatch=(human(g,p) || directedPass) && !foe && eligible && !recover &&
      (pass || recentPop || r.status==='live' && !r.shot) && (ready || r.inbound)
    const assist=directCatch || (catchHelp && eligible && (pass || recover || recentPop || r.status==='live') && !foe) ||
      (directedPass && !g.pass?.redirect && eligible && enabled(r.config,'catching'))
    if(!active && !assist) continue
    if(foe && !r.inbound && r.status==='half' && !human(g,p)) continue
    if((catchHelp || !human(g,p)) && !ready && !recover && !r.inbound && r.entitled==null && !r.openingRebound) continue
    if((recover || recentPop) && p.grounded && p.compress>5) continue
    a.want=foe?'steal':'hands'
    const what=foe?'steal':r.shot?'rebound':'catch'
    // A clean self-toss has a predictable path. In traffic the defender's
    // anticipation and receiver's control affect how far they track the ball.
    const tracking=(foe?p.defense-7:p.control-8)*.023-fatigue(p)*.08
    const radius=directCatch && !enabled(r.config,'catching') && !active ? .8 :
      pass?1.16+tracking:(recover||recentPop ? .99 : .99+tracking)
    add('hands',what,radius)
    if(pass || active || recentPop) out.push({
      action:what,player:id,part:'hands',offset:vec(p.face.x*.5,p.face.y*.5,5.05),radius:.85,
    })
    if(active && (r.entitled===p.team || p.grounded || ball.p.z<2.5)) {
      out.push({action:what,player:id,part:'hands',offset:vec(p.face.x*.7,p.face.y*.7,1.65),radius:1.06})
    }
  }
  return out
}

export function decideHit(g:Game,hit:Hit,move:Move):Response|null {
  const {player:p,action,before,part}=hit, a=g.agents[p.id],r=g.ref
  if(hit.passive) {
    if(g.freeze.includes(p.id) || attempt(g) || r.openingRebound || g.pass?.to===p.id || a.want || !r.shot) return null
    if(r.shot.player===p.id && g.tick-r.shot.tick<42) return null
    if(Math.hypot(before.x,before.y,before.z)<4) return null
    return {action:'deflect',intentional:false,lock:16}
  }
  switch(action){
    case 'clamp': return r.status!=='live' && hit.p.z>1.2?null:{action,grab:true}
    case 'rebound':case 'steal':case 'catch':
      if(g.pass?.to===p.id && (g.pass.redirect || g.pass.tip)) return null
      return {action,grab:true}
    case 'block': {
      if(!r.shot && r.status!=='live') return {action:'bdt',intentional:false}
      // A downward swat leaves a live recoverable ball on the mat.
      const back=toward(hit.p,vec(0,-1,0))
      const v=vec(back.x*8+.12*before.x,back.y*7,-Math.max(4,Math.abs(before.z)*.66))
      return {action,v,lock:19}
    }
    case 'pop': {
      if(g.setup.simpleControls){
        if(!p.grounded || !onBed(p) || !plantedPop(g,p.id) || part!=='knee' || !popRebounded(g,p) || before.z>=0)return null
        // A compact knee lift returns the ball to chest height. Wait until
        // it has risen and turned over before the automatic catch.
        const hand=bodyPoint({...p,pose:'hold'},'hands')
        const v=solveArc(hit.p,hand,.42)
        return {action,v,lock:Math.round(.26*HZ)}
      }
      if((a.current.redirect || assisted(g,p,'pop') || !human(g,p)) && before.z>=0) return null
      const t=part==='head'?.58:Math.max(.32,Math.min(.53,timeToLand(p)+.21))
      const dest=predictPlayer(p,t,move), hand=bodyPoint({...p,p:dest,pose:'hold'},'hands')
      const v=solveArc(hit.p,hand,t)
      v.z=Math.max(7.5,v.z)
      return {action,v,lock:part==='head'?34:17}
    }
    case 'save': {
      const center=vec(p.p.x*.17,p.p.y*.1,4.8)
      return {action,v:solveArc(hit.p,center,.78),lock:19}
    }
    case 'rear':
      if((hit.p.x-p.p.x)*p.face.x+(hit.p.y-p.p.y)*p.face.y>-.08) return null
      break
    case 'kick':
      if(r.status!=='live' && !attempt(g)) {
        return {action,v:solveArc(hit.p,vec(C.halfWidth,C.goalY,C.top),.52),lock:24}
      }
      break
  }
  if(action==='kick' || action==='header' || action==='rear' || action==='tip'){
    return {action,v:shotVelocity(g,p,hit.p,action),lock:24}
  }
  return null
}

function evidence(g:Game,c:Fact):Fact {
  if(c.player==null) return c
  const id=c.player,p=g.players[id],a=g.agents[id],r=g.ref
  if(c.kind==='launch'){
    a.outsideAtJump=g.players.filter(o=>o.active && o.team!==p.team && !insidePlane(o.p)).map(o=>o.id)
  }
  if(c.kind==='release' || c.kind==='touch')c={...c,outsideAtJump:a.outsideAtJump}
  if(c.kind==='touch' && c.action==='header' && g.setup.simpleControls && a.finish==='header')
    c={...c,selfHeader:true}
  if(c.action==='save'&&a.want==='huntsman')return {...c,huntsman:toward(p.p,c.p)}
  const shot=g.ref.shot
  if(shot && shot.team!==p.team && (c.kind==='catch'||c.kind==='touch') && inGoalArea(c)){
    // A forced exit only excuses an immediate effort to get back or clear
    // the flight path. Waiting in the lane or reaching to block is different.
    if(a.pushTick!=null && g.tick-a.pushTick<=HZ*.3 && c.action==='deflect'){
      const move=toWorld(a.current)
      const clearing=move.y<-.15 || (Math.abs(move.x)>.25 && move.x*p.p.x>=0)
      if(clearing)return {...c,pushed:true,clearing:true}
    }
    if(shot.value===3 && c.intentional && c.kind==='touch' &&
        (c.action==='header' || c.action==='kick' || c.action==='rear' || c.action==='tip') &&
        towardDome(c.p,c.after))return {...c,deliberateOwnGoal:true}
  }
  if(c.kind==='touch' && c.action==='tip')return {...c,shot:true}
  if(c.kind==='land' || c.kind==='catch'){
    return {...c,rising:c.kind==='catch' && p.v.z>0,stolen:p.stolen,
      // Only a real release edge on the contact frame can carry a shot
      // through compression. Holding the button grants no protection.
      groundPop:!!g.setup.simpleControls && (c.kind==='land'?a.popping && r.status!=='live':
        plantedPop(g,id) && g.tick-a.popAt<=HZ*.5 && r.lastTouch===id && c.action==='catch'),
      groundKick:!!g.setup.simpleControls && a.finish==='kick',
      jumpAttempt:a.current.pump || p.compress>0,shooting:c.kind==='land' && a.charge>=0 && a.fire===g.tick}
  }
  if(c.kind==='collision' && c.other!=null && c.part==='torso' && g.players[c.other].team!==p.team){
    const d=distance(c.before,c.after)
    const victim=g.players[c.other]
    // A shoulder collision transfers the lost component of velocity to the
    // other player. Only a push toward the yard near the rim can qualify.
    if(d>1 && c.before.y-c.after.y>.75 && victim.p.y>C.black-1 && victim.p.y<C.ring+.4)
      g.agents[c.other].pushTick=g.tick
    const pushing=a.current.mod && a.current.pump && d>3.8
    if(pushing) return {...c,intentional:true,interference:true}
    if(d>5 && g.ball.holder!==p.id && g.ref.possession===p.team && a.current.mod) {
      return {...c,action:'screen',moved:true}
    }
  }
  if(c.kind==='release' && c.action==='inbound') return {...c,outsidePass:g.pass!=null && !insidePlane(g.players[g.pass.to].p)}
  return c
}

// Sample the lane once for the camera. Keep a shot near the hands of a
// potential blocker without warping its path as players move in or out.
function screened(g:Game,shot:Contact){
  const {p,after:v}=shot
  return g.players.some(a=>{
    if(!a.active||a.id===shot.player||g.freeze.includes(a.id))return false
    const x=a.p.x-p.x,y=a.p.y-p.y,vx=v.x-a.v.x,vy=v.y-a.v.y
    const t=Math.min(.38,(x*vx+y*vy)/(vx*vx+vy*vy||1))
    if(t<=0)return false
    const height=p.z+t*(v.z-.5*C.gravity*t)
    const feet=Math.max(0,a.p.z+t*(a.v.z-.5*C.gravity*t))
    return Math.hypot(x-vx*t,y-vy*t,Math.max(0,height-feet-6.2))<2.1
  })
}

export function handleFact(g:Game,c:Contact) {
  const f=evidence(g,c)
  if(c.kind==='catch' || c.kind==='touch' || c.kind==='bounce'){
    const id=g.ref.lastRelease?.player
    if(id!=null)delete g.agents[id].headerUntil
  }
  g.contacts.push(f)
  g.recent.push(f)
  const r=g.ref
  const previousTeam=r.possession
  officiate(r,f)
  if(c.kind==='release'||c.kind==='touch'||c.kind==='catch'||c.kind==='bounce'){
    if((c.kind==='release'||c.kind==='touch') && r.shot?.tick===c.tick && r.shot.player===c.player)
      g.ball.shotFrom=screened(g,c)?{...r.shot.origin,screened:true}:r.shot.origin
    else delete g.ball.shotFrom
  }
  contactPose(g,c)
  // A bank changes the arrival point. Release the old pass routing and
  // timing window so either side can play the actual rebound.
  if(c.kind==='bounce' && c.surface==='wall')g.pass=null
  if(c.kind==='bounce' && (c.surface==='bar' || c.surface==='dome')) {
    if(c.surface==='bar') flash(g,'OFF THE BAR',74)
  }
  if(c.player==null) return
  const p=g.players[c.player], a=g.agents[p.id]
  if(c.kind==='catch' && r.holder===p.id){
    for(const agent of g.agents)if(agent.drop){agent.drop=null;agent.redirectUntil=-1}
    g.lastAction=g.tick
    a.got=g.tick
    delete a.plantUntil
    if(r.status==='live' || c.action!=='catch')delete a.popping
    a.drop=null; a.tossUntil=-1
    a.redirectUntil=(!g.setup.simpleControls && c.action!=='clamp' && r.status!=='live' && a.current.redirect &&
      assisted(g,p,'pop')) ? g.tick+legacyBuffer(g) : -1
    a.charge=a.fire=-1
    delete a.meterVz
    delete a.meterWindow
    delete a.lastMeter
    if(g.setup.simpleControls){
      const leg=c.action==='clamp'
      if(leg){
        a.finish='spens'
        a.setupReady=true
        if(a.current.mod)a.charge=g.tick
      }else {delete a.finish;delete a.setupReady}
      delete a.rack
      delete a.gathered
      // A rack starts on the catch only if Shoot is still held. On a shared
      // team, the passer controls the receiver until automatic selection.
      const shared=!fixedTeam(g,p.team) && !g.recordedSelection?.[p.team] && teamHuman(g,p.team)
      if(g.pass?.to===p.id && r.status==='live' && (shared?g.inputs[p.team].shoot:a.current.shoot)){
        a.charge=g.tick
        a.finish='shot'
        a.setupReady=true
        a.rack='alley'
      }
    }
    a.want=null
    if(g.ball.scoop && c.action==='clamp')g.ball.scoop.duration=scoopTicks(p)
    pose(p,c.action==='clamp'?'clamp':'catch',13)
    if(!g.recordedSelection?.[p.team] && !fixedTeam(g,p.team) && !human(g,p) && teamHuman(g,p.team)) {
      select(g,p)
      a.current={...g.inputs[p.team]}
    }
    // Change defenders only on an opponent's completed pass or a turnover.
    // A small distance margin keeps a close matchup with the current defender.
    if(g.setup.simpleControls && !g.recordedSelection && (previousTeam!==p.team || g.pass?.to===p.id)){
      const defense=p.team===0?1:0,id=g.controlled[defense]
      if(id!=null && !fixedTeam(g,defense)){
        const current=g.players[id],other=mate(g,current)
        if(!g.freeze.includes(other.id) && distance(other.p,p.p)+.75<distance(current.p,p.p)){
          select(g,other)
          g.agents[other.id].current={...g.inputs[defense]}
        }
      }
    }
    g.pass=null
  } else if(c.kind==='touch') {
    g.lastAction=g.tick
    if(r.shot?.tick===g.tick && r.shot.player===p.id){
      const low=g.pass?.low && g.pass.to===p.id?kickTiming(g,g.pass,g.pass.kickAt):null
      a.lastMeter={tick:g.tick,points:r.shot.value,vz:low?.vz??a.meterVz??p.v.z,window:low?.radius??a.meterWindow??shotWindow(r.shot.value,p.p)}
      delete a.meterVz
      delete a.meterWindow
      delete a.finish
    }
    if(c.action==='pop'){
      a.popAt=g.tick
      if(g.setup.simpleControls)a.plantUntil=g.tick+Math.round(.48*HZ)
      pose(p,c.part==='head'?'header':'knee',33)
      if(r.status==='live') flash(g,'LIVE',54)
    } else if(c.action==='header') pose(p,'header',37)
    else if(c.action==='kick' || c.action==='save') {
      if(f.huntsman){
        pose(p,'dive',42)
        if(r.phase==='play'&&!r.penalty)flash(g,'THE HUNTSMAN',68)
      }else if(c.action==='save' && c.part!=='foot' && !p.grounded)pose(p,'dive',42)
      else pose(p,c.part==='head'?'header':c.part==='knee'?'knee':'kick',40)
    } else if(c.action==='rear') pose(p,'rear',40)
    else if(c.action==='block') pose(p,'block',26)
    else if(c.action==='tip') pose(p,'shoot',27)
    a.redirectUntil=-1;a.drop=null
    if(c.action!=='bdt') g.pass=null
  }
}
