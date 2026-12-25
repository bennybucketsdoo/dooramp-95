import { appearance, tallHead } from '../art/appearance.ts'
import { projectWorld } from '../art/scene.ts'
import { HZ } from '../preset.ts'
import { jumpPower } from '../physics/index.ts'
import type { Snapshot, TeamId } from '../shared.ts'
import { shortPlayerName } from '../shared.ts'
import type { Game } from '../game/model.ts'
import { planName } from '../game/coach.ts'
import { arcStrength, releaseLabel, timingWindow } from '../game/shooting.ts'
import { attempt } from '../game/model.ts'
import { kickTiming } from '../game/kicking.ts'
import { P, box, print, width } from './pixel.ts'
import type { Ctx } from './pixel.ts'

type Rect={x:number;y:number;w:number;h:number}
const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
  Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))

/** Prefer the player's ground marker. Slide the label to either side in traffic. */
export function namePositions(s:Snapshot,bottom:number){
  const occupied:Rect[]=s.players.filter(p=>p.active).map(p=>{
    const {x,y}=projectWorld(p.p)
    const look=appearance(p,s.teams[p.team])
    const extra=tallHead(look)?11:0
    const halfWidth=look?.build==='extraHeavy'?26:look?.build==='heavy'?23:20
    return {x:x-halfWidth,y:y-95-extra,w:halfWidth*2,h:101+extra}
  })
  const ball=projectWorld(s.ball.p)
  occupied.push({x:ball.x-13,y:ball.y-13,w:26,h:26})
  const output=[]
  for(const id of s.controlled){
    if(id==null)continue
    const p=s.players[id]
    if(!p.active)continue
    const base=projectWorld({...p.p,z:Math.min(0,p.p.z)})
    const [first,...rest]=p.name.split(' ')
    const name=p.rookie?p.name:rest.length?first[0]+'. '+rest.join(' '):first
    const w=width(name,1.28)+13,h=18
    let best:Rect|null=null, cost=Infinity
    for(const [dx,dy] of [[0,21],[-w*.53,20],[w*.53,20],[0,41],[-w*.5-24,-3],[w*.5+24,-3]]){
      const rect={x:Math.round(Math.max(5,Math.min(635-w,base.x+dx-w/2))),
        y:Math.round(Math.max(52,Math.min(bottom-h,base.y+dy))),w,h}
      const penalty=occupied.reduce((a,b)=>a+overlap(rect,b),0)
      if(penalty<cost){best=rect;cost=penalty}
      if(!cost)break
    }
    if(best){
      output.push({...best,name,team:p.team,energy:p.energy})
      occupied.push(best)
    }
  }
  return output
}

export function nameplates(c:Ctx,s:Snapshot,bottom:number){
  for(const {x,y,w,h,name,team,energy} of namePositions(s,bottom)){
    const ink=team===0?P.yellow:P.cyan
    box(c,x,y,w,h,P.black)
    box(c,x+1,y+1,w-2,h-2,P.night)
    box(c,x+1,y+1,3,h-2,ink)
    print(c,name,x+8,y+3,1.28,P.white)
    box(c,x+5,y+14,w-6,3,P.steel)
    box(c,x+5,y+14,(w-6)*energy/100,3,energy<22?P.red:energy<45?P.orange:ink)
  }
}

export { releaseLabel, timingWindow }
/** Live hand shots lock the meter when Shoot is released. Kicks and
 * set plays keep their separate timing and feedback. */
function meter(c:Ctx,s:Snapshot,g:Game,t:TeamId,y:number,timing:boolean){
  const id=s.controlled[t]
  if(id==null || !s.players[id].active)return
  const x=g.setup.humans===2 && g.practice==null?45+t*312:199
  const power=jumpPower(s.players[id])
  if(power && (s.phase==='play' || s.phase==='inbound')){
    const tint=power===1?P.mint:t===0?P.yellow:P.cyan
    box(c,x,y,242,22,P.black)
    box(c,x+1,y+1,240,20,P.night)
    print(c,power===1?'JUMP MAX':'JUMP',x+40,y+6,1.4,tint,'center',68,true)
    for(let i=0;i<15;i++){
      const h=5+Math.floor(i*.6)
      box(c,x+80+10*i,y+17-h,8,h,i<Math.floor(power*15)?tint:P.steel)
    }
    return
  }
  if(!timing)return
  const kick=g.pass?.low && g.pass.from===id?g.pass:null
  if(kick){
    const at=kick.kickAt!=null && kickTiming(g,kick,kick.kickAt).grade==='EARLY'?undefined:kick.kickAt
    const {delta,window,grade,late}=kickTiming(g,kick,at)
    const text=at!=null?grade:grade==='EARLY'?'WAIT':grade==='LATE'?'LATE':'KICK'
    const scale=2
    gauge(c,x,y,text,grade==='ON TIME'?P.mint:text==='WAIT'?P.white:P.orange,
      96+delta*scale,96-window*scale,(window+late)*scale+1)
    return
  }
  const player=s.players[id]
  const held=s.ball.holder===id
  const release=!held && s.contacts.slice().reverse().find(hit=>hit.player===id && hit.kind==='release' &&
    (hit.action==='shot'||hit.action==='spens'||hit.action==='kick') && s.tick-hit.tick<.62*HZ)
  if(!release && (!held || player.grounded))return
  const agent=g.agents[id]
  const arc=release?release.meterVz!=null:!attempt(g) && s.status==='live' && g.ref.clamp!==id
  const velocity=release?(release.meterVz??release.before.z):(arc?agent.meterVz??player.v.z:player.v.z)
  if(arc){
    const lift=arcStrength(velocity)
    const label=release || agent.fire>=0 ? releaseLabel(velocity) :
      lift===1 ? (agent.charge>=0?'RELEASE':'HIGH ARC') : lift>.5 ? 'MID ARC' : 'LOW ARC'
    arcMeter(c,x,y,label,velocity)
    return
  }
  const green=Math.abs(velocity)<=timingWindow
  const text=release?releaseLabel(velocity):g.agents[id].charge<0 && g.ref.clamp!==id && !g.ball.setupFoot?'APEX':green?'RELEASE':velocity>0?'HOLD':'LATE'
  const tint=green?P.mint:release?P.orange:P.white
  gauge(c,x,y,text,tint,76-velocity*6,76-timingWindow*6,timingWindow*12)
}
function arcMeter(c:Ctx,x:number,y:number,label:string,vz:number){
  const left=x+80, center=left+76
  const color=Math.abs(vz)<=timingWindow?P.mint:P.white
  box(c,x,y,242,22,P.black)
  box(c,x+1,y+1,240,20,P.night)
  print(c,label,x+40,y+6,1.4,color,'center',68,true)
  // Column height and the release use the same lift function.
  for(let i=-12;i<=12;i++){
    const lift=arcStrength(i), h=3+Math.round(10*lift)
    const ink=lift===1?P.mint:lift>.5?P.cyan:lift>0?P.bright:P.steel
    box(c,center+i*6-2,y+18-h,5,h,ink)
  }
  const cursor=center-Math.round(Math.max(-72,Math.min(72,vz*6)))
  box(c,cursor-2,y+2,5,18,P.black)
  box(c,cursor-1,y+3,3,16,P.yellow)
}
function gauge(c:Ctx,x:number,y:number,text:string,tint:string,position:number,left:number,width:number){
  const slider=x+80
  box(c,x,y,242,22,P.black)
  box(c,x+1,y+1,240,20,P.night)
  print(c,text,x+40,y+6,1.4,tint,'center',68)
  box(c,slider,y+8,152,6,P.steel)
  for(let i=1;i<8;i++)box(c,slider+i*19,y+8,1,6,P.navy)
  box(c,slider+left,y+7,width,8,P.mint)
  const cursor=slider+Math.round(Math.max(2,Math.min(150,position)))
  box(c,cursor-3,y+3,7,16,P.black);box(c,cursor-1,y+4,3,14,tint)
}
export function playerCues(c:Ctx,s:Snapshot,g:Game,names:boolean,timing:boolean){
  // The guided example uses an idle second seat to keep the lesson repeatable.
  if(g.practice!=null && s.controlled[1]!=null)s={...s,controlled:[s.controlled[0],null]}
  const stopped=['stoppage','period','final'].includes(s.phase)
  const top=g.practice!=null?379:stopped?371:407
  if(names)nameplates(c,s,top-2)
  for(const t of [0,1] as const)meter(c,s,g,t,top,timing)
  if(g.practice==null && !stopped && !g.stopped && g.setup.humans<2)coachNotices(c,s,g)
}

// Stack changes under the score, leaving the Ben Rule banner and dome clear.
function coachNotices(c:Ctx,s:Snapshot,g:Game){
  let top=50
  function row(t:TeamId){
    const y=top,team=s.teams[t]
    top+=23
    box(c,11,y,228,21,P.night)
    box(c,13,y+2,37,17,team.color)
    print(c,team.short,32,y+5,1.5,team.ink,'center',33,true)
    return y+5
  }
  for(const t of [0,1] as const){
    if(t<g.setup.humans)continue
    const changed=g.coaches[t].changed
    if(changed>0 && s.tick>=changed && s.tick-changed<2*HZ){
      const y=row(t)
      print(c,'PLAN',56,y,1.5,P.mint)
      print(c,planName(g.tactics[t]),101,y,1.5,P.white,'left',131)
    }
    for(const e of s.events){
      if(e.kind!=='sub'||e.team!==t||e.player==null||s.tick<e.tick||s.tick-e.tick>=2*HZ)continue
      const y=row(t),into=s.players[e.player],out=e.out==null?null:s.players[e.out]
      const incoming=shortPlayerName(into.name),outgoing=out?shortPlayerName(out.name):''
      const same=incoming===outgoing
      print(c,'IN',56,y,1.4,P.mint)
      print(c,same?into.name.split(' ')[0]:incoming,77,y,1.4,P.white,'left',out?64:154)
      if(out){
        print(c,'OUT',145,y,1.4,P.orange)
        print(c,same?out.name.split(' ')[0]:outgoing,173,y,1.4,P.white,'left',61)
      }
    }
  }
}
