import { ballAt } from '../fixture.ts'
import type { Game } from '../game/model.ts'
import { COURT } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Player, Team } from '../shared.ts'
import { shadowVictory } from './afterPlay.ts'
import { clamp, colors, mix, point, tau, tint } from './pixels.ts'
import type { Color, Pixels, Pt } from './pixels.ts'
import { drawPlayer } from './players.ts'
import { DOWN, fromScreen, SIDE, SZ } from './projection.ts'
import { rig } from './rig.ts'

export const chairLength=210
export const chairRelease=82
export const chairBounce=153

// Only the final decision counts, including a rear redirect won from behind.
// Jack can come off the bench. Keep the two seats distinct in mirror matches.
export function chairCast(g:Game){
  const winner=g.ref.winner
  if(g.ref.phase!=='final'||winner==null||shadowVictory(g.teams[winner]))return
  const jack=g.players.find(p=>p.team!==winner&&p.name==='Jack Baker')
  if(!jack)return
  const target=g.players.find(p=>p.team===winner&&p.active&&p.name!==jack.name)
  if(target)return {jack,target}
}
export const jackDelay=(g:Game)=>chairCast(g)?chairLength:0

const [ink,shadow,steel,chrome,white,wine,red,scarlet,peach,yellow]=colors(
  '080e21 302942 63819c b3d6ea fffcea 841630 d62539 ff4a41 ffaa76 ffdb47')
const yaw=1.03,cos=Math.cos(yaw),sin=Math.sin(yaw)
const empty=ballAt(0,0,0)
const jackX=173,targetX=318,floor=299
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
function actor(p:Player,x:number,side:number):Player{
  const at=fromScreen(x,floor)
  return {...p,p:vec(at.x,at.y),v:vec(),face:{
    x:COURT.sin*cos+COURT.cos*sin*side,y:-COURT.cos*cos+COURT.sin*sin*side},
    active:true,grounded:true,compress:0,pose:'idle',poseAge:0,poseTicks:0}
}

// Use the actual midpoint between the two hands at release. Subsequent
// frames can be sought independently without running or modifying the match.
function grip(jack:Player,tick:number){
  const act={kind:'chairToss' as const,t:tick/chairLength}
  const body=rig(jack,tick,empty,undefined,false,undefined,{act})
  const [a,b]=body.arms.map(arm=>body.project(arm.palm))
  return point(jackX+(a.x+b.x)/2,floor+(a.y+b.y)/2)
}
function chairPose(jack:Player,tick:number){
  const hand=grip(jack,Math.min(tick,chairRelease))
  const wind=-.67*ease((tick-30)/34)+.89*ease((tick-67)/15)
  if(tick<=chairRelease){
    const take=ease(tick/26)
    return {x:mix(204,hand.x,take),y:mix(272,hand.y,take),angle:wind}
  }
  const hitX=399,hitY=272
  if(tick<chairBounce){
    const f=(tick-chairRelease)/(chairBounce-chairRelease)
    return {x:mix(hand.x,hitX,f),y:mix(hand.y,hitY,f)-4*52*f*(1-f),
      angle:mix(wind,tau,f)}
  }
  const f=(tick-chairBounce)/(chairLength-chairBounce)
  return {x:hitX+f*167,y:hitY-4*89*f*(1-f)+f*21,angle:tau+f*5.1}
}

// Open folding chair. Rotate the whole frame about the axle of the red
// vinyl seat. The two X supports and backrest keep their depth as it turns.
function chair(g:Pixels,pose:ReturnType<typeof chairPose>){
  const a=Math.cos(pose.angle),b=Math.sin(pose.angle)
  const at=(x:number,y:number,z:number)=>{
    const forward=a*y+b*z,up=a*z-b*y
    return point(pose.x+SIDE*(sin*forward-cos*x),pose.y+DOWN*(sin*x+cos*forward)-SZ*up)
  }
  const tube=(p:Pt,q:Pt)=>{
    g.line(p,q,ink,4);g.line(p,q,steel,2);g.line(p,q,chrome)
  }
  const legs=(side:number)=>{
    const foot=at(side,-.68,-1.05),toe=at(side,.69,-1.05)
    tube(foot,at(side,.58,0))
    tube(toe,at(side,-.45,0))
    tube(at(side,-.45,0),at(side,-.78,1.38))
    for(const end of [foot,toe])g.oval(end.x,end.y,2,1,ink)
    const pin=at(side,0,-.52)
    g.oval(pin.x,pin.y,2,2,shadow);g.put(pin.x,pin.y,white)
  }
  const pad=(corners:Pt[],shade:Color)=>{
    g.poly(corners,shade)
    corners.forEach((p,i)=>g.line(p,corners[(i+1)%4],ink,2))
    g.line(corners[0],corners[1],peach)
    g.line(corners[2],corners[3],wine,2)
  }
  legs(-.68)
  tube(at(-.68,-.61,-.91),at(.68,-.61,-.91))
  tube(at(-.68,.59,-.87),at(.68,.59,-.87))
  pad([at(-.67,-.45,0),at(.67,-.45,0),at(.67,.62,0),at(-.67,.62,0)],a>0?scarlet:wine)
  pad([at(-.66,-.78,1.39),at(.66,-.78,1.39),at(.66,-.63,.65),at(-.66,-.63,.65)],red)
  legs(.68)
  tube(at(-.68,-.78,1.39),at(.68,-.78,1.39))
}

export function drawChairToss(g:Pixels,jack:Player,losers:Team,target:Player,winners:Team,tick:number){
  const t=clamp(tick/chairLength)
  const thrower=actor(jack,jackX,1),dodger=actor(target,targetX,-1)
  const pose=chairPose(thrower,tick)
  const shade=(col:Color)=>tint(col,ink,.58)
  for(const x of [jackX,targetX])g.filterOval(x,floor+2,24,5,shade)
  if(pose.x<427)g.filterOval(pose.x,floor+2,14,3,shade)
  drawPlayer(g,dodger,winners,tick,empty,undefined,false,undefined,{act:{kind:'duck',t}})
  if(tick>=63&&tick<90){
    // Three comic surprise marks retract as the player ducks.
    const size=Math.sin(Math.PI*(tick-63)/27)
    for(const j of [-1,0,1]){
      const base=point(targetX+j*11,186+3*Math.abs(j))
      const end=point(base.x+j*6*size,base.y-15*size)
      g.line(base,end,ink,5);g.line(base,end,yellow,3)
    }
  }
  const drawJack=()=>drawPlayer(g,thrower,losers,tick,empty,undefined,false,undefined,{act:{kind:'chairToss',t}})
  if(tick>chairRelease){
    drawJack()
    for(const k of [-1,0,1]){
      const p=point(pose.x-22,pose.y+k*6)
      const vy=tick<chairBounce?(tick-108)/2:(tick-180)*.84
      const q=point(p.x-23+8*Math.abs(k),p.y-vy)
      g.line(q,p,ink,2);g.line(q,p,k?chrome:white)
    }
  }
  chair(g,pose)
  if(tick<=chairRelease)drawJack()
  const hit=tick-chairBounce
  if(hit>=0&&hit<15){
    for(let k=0;k<7;k++){
      const ray=(r:number)=>point(399-r*Math.cos(k*.51),floor-r*Math.sin(k*.51))
      g.line(ray(5+hit*2),ray(23+hit),k%2?white:yellow,2)
    }
  }
  return pose
}
