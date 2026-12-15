import { COURT as C, HZ } from '../preset.ts'
import { insidePlane, projectBall, timeToLand } from '../physics/index.ts'
import { neutral, vec } from '../shared.ts'
import type { Input, Player, V2 } from '../shared.ts'
import { attempt, distance, limit, mate, random, toScreen } from './model.ts'
import type { Game } from './model.ts'

const difficulty={
  rookie:{delay:23,look:.17,error:.47,block:.26,three:.18},
  pro:{delay:14,look:.29,error:.26,block:.56,three:.42},
  allstar:{delay:8,look:.44,error:.14,block:.8,three:.57},
}
function run(p:Player,dest:V2,drive=1) {
  // A mat step is a ballistic leap covering several feet. Aim the next
  // compression, steering only for a reachable correction during flight.
  const on=insidePlane(p.p), t=on?Math.max(.16,timeToLand(p)):.105
  const stop=on?3.95:1.5
  const dx=dest.x-p.p.x-(p.grounded?.09:t)*p.v.x
  const dy=dest.y-p.p.y-(p.grounded?.09:t)*p.v.y
  if(Math.hypot(dx,dy)<.23) return {x:0,y:0}
  return toScreen(limit(dx/stop*drive,dy/stop*drive))
}
function predict(g:Game,p:Player,horizon:number) {
  const ball=g.ball
  const now=projectBall(ball,horizon)
  const range=Math.hypot(now.x,now.y)
  if(range>6.2 && insidePlane(p.p)) {
    now.x*=5.75/range;now.y*=5.75/range
  }
  return now
}
function decide(g:Game,p:Player) {
  const a=g.agents[p.id], t=g.tick, r=g.ref, team=g.teams[p.team], b=g.ball
  const tune=difficulty[r.config.difficulty]
  const opponent=r.possession!==p.team
  const friend=mate(g,p)
  const ballOwner=b.holder==null?null:g.players[b.holder]
  const pos=ballOwner?.p??b.p
  const lead=distance(p.p,pos)<distance(friend.p,pos)
  const recovery=!ballOwner && !g.pass && !r.shot && (r.lastRelease==null || t-r.lastRelease.tick>2*HZ)
  const yLane=Math.min(4.55,Math.max(-.9,pos.y+(team.style==='pressure'?1.2:2.95)))
  const runRight=p.id<friend.id?-1:1
  const scoreLead=r.score[p.team]-r.score[1-p.team]
  a.decideAt=t+tune.delay+Math.floor(random(g)*6)
  if(ballOwner===p){
    if(a.got>a.decideAt-tune.delay-26 || a.tactic===0){
      const pass=team.style==='passing'?.42:.24
      const risk=scoreLead>1?.13:team.style==='power'?.42:.31
      const roll=random(g)
      a.tactic=scoreLead>=2 && r.clock>0 && r.clock<20*HZ ? 1 :
        roll<pass?3:roll<pass+risk?2:1
      a.aim=(random(g)-.5)*2*tune.error
    }
    a.run={x:0,y:0}
  } else if(!insidePlane(p.p) && r.entitled!==p.team) {
    a.run={x:p.p.x*.35,y:0}
  } else if(r.openingRebound && p.id===r.shooter) {
    a.run=predict(g,p,tune.look)
  } else if(opponent && !r.shot && !recovery) {
    if(lead) {
      const cut=Math.max(.05,Math.min(.83,(yLane-pos.y)/(C.goalY-pos.y)))
      a.run={x:pos.x*(1-cut)+a.aim,y:yLane}
    } else {
      const off=g.players.find(v=>v.active && v.team!==p.team && v.id!==b.holder && v.id!==r.lastTouch)
      const side=off?Math.sign(off.p.x||runRight):runRight
      a.run={x:side*(team.style==='pressure'?2.55:3.15),y:Math.min(3.25,(off?.p.y??0)+2)}
    }
    a.tactic=random(g)<tune.block?4:5
  } else if(recovery || r.shot || (opponent && !ballOwner && r.status==='live') || r.entitled===p.team) {
    a.run=lead?predict(g,p,tune.look):{x:-Math.sign(pos.x||runRight)*2.7,y:2.6}
    a.tactic=5
  } else if(g.pass?.to===p.id || r.lastRelease?.player===p.id || t-a.popAt<100){
    a.run={...p.p}
  } else {
    const width=team.style==='pace'?4.5:team.style==='passing'?4.2:3.8
    const side=friend.p.x>.6?-1:friend.p.x<-.6?1:Math.sign(p.p.x||runRight)
    a.run={x:width*side,y:Math.max(-1.6,Math.min(1.65,friend.p.y+2.35))}
  }
}
/** CPU choices are ordinary held inputs. No aim override, reach bonus or
 * foreknowledge of which button a human will press on this tick. */
export function cpuInput(g:Game,p:Player):Input {
  const r=g.ref, b=g.ball, a=g.agents[p.id], t=g.tick, age=t-g.start
  const tune=difficulty[r.config.difficulty], input=neutral()
  if(t>=a.decideAt) decide(g,p)
  if(attempt(g)) {
    if(r.shooter===p.id && !r.attempt?.released && age>=44+tune.delay){
      input.shoot=p.grounded || p.v.z>1+a.aim*4
      input.x=a.aim
    }
    return input
  }
  if(r.openingRebound && p.id!==r.shooter) return input
  const foe=r.possession!==p.team, d=distance(b.p,p.p), inAir=!p.grounded
  const near=timeToLand(p), got=t-a.got
  if(b.holder===p.id){
    if(r.phase==='inbound') {
      if(age<36+tune.delay) return input
      if(a.tactic===3) input.pass=true
      else Object.assign(input,run(p,{x:0,y:0}))
      return input
    }
    if(r.clamp===p.id) {input.redirect=p.grounded || p.v.z>1;return input}
    if(p.grounded) {
      if(!insidePlane(p.p)) Object.assign(input,run(p,{x:0,y:0}))
      else if(r.firstJump) Object.assign(input,toScreen({x:0,y:.69}))
      return input
    }
    if(r.status!=='live'){
      if(p.v.z<3.7 && got>3) input.redirect=true
      else if(near<.08) input.toss=true
      return input
    }
    if(r.mustBobble===p.id) {
      if(got>6 || near<.12) {
        if(a.tactic===3) input.pass=true
        else input.toss=true
      }
      return input
    }
    const line=r.lines[p.id]
    if(line!=null && p.launch.some(f=>f.y>line+.02)){
      input.pass=got>5 || near<.125
      return input
    }
    if(p.launch.some(f=>f.surface==='ground')){input.pass=true;return input}
    if(got<tune.delay && near>.11 && a.charge<0) return input
    if(a.tactic===3 && r.passer==null && insidePlane(mate(g,p).p)){
      input.pass=true
    } else if(a.tactic===2 && near>.145 && got<50) {
      input.redirect=true
      input.x=a.aim
    } else if(a.charge<0 && (near<.21 || p.v.z< -3.6)) {
      input.toss=true
    } else {
      input.shoot=a.charge<0 || p.v.z>.85+a.aim*6
      input.x=a.aim; input.y=a.aim*.55
    }
    return input
  }
  if(g.pass?.to===p.id) {
    if(t-g.pass.tick>tune.delay && r.status==='live' && (a.tactic===3 || (g.pass.tick%100)<tune.three*100)) input.redirect=true
    else input.toss=true
    return input
  }
  if(!foe && !r.shot && (t-a.matAt<2.3*HZ || r.lastRelease?.player===p.id || t-a.popAt<100)){
    if(a.drop) {input.redirect=true;return input}
    if(r.status!=='live' && r.mat && t-a.matAt<2.3*HZ) input.redirect=true
    else if(r.status==='live' || r.lastRelease?.action!=='mat') input.toss=true
    return input
  }
  Object.assign(input,run(p,a.run))
  if(foe && (r.status==='live' || r.inbound && b.holder===null)) {
    const shot=r.shot, opposing=b.holder===null?null:g.players[b.holder]
    const charge=opposing && opposing.pose==='shoot' && opposing.poseAge>tune.delay*.7
    const risk=p.launch.some(f=>f.surface!=='mat') && p.grounded===false
    if(!risk && (shot && t-shot.tick>=tune.delay*.38 || charge && d<3.45 && a.tactic===4)){
      input.shoot=true
      input.pump=p.grounded && p.compress>0
    } else if(!shot && b.holder===null && d<2.7 && inAir && t-g.releaseAt>tune.delay && b.p.z>p.p.z+1.55){
      input.toss=true
    }
  }
  if(b.holder==null && !r.shot && !foe && r.status==='live' && d<2.9) input.toss=true
  if(b.holder==null && r.mat && r.status!=='live' && !foe && d<2.2 && b.v.z<0) input.redirect=true
  if(!insidePlane(p.p) && p.grounded && r.entitled!==p.team) Object.assign(input,run(p,vec()))
  if(!insidePlane(b.p) && d<2 && r.out && inAir && !r.shot) input.redirect=true
  return input
}
