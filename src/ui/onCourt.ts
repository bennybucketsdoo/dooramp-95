import { appearance, tallHead } from '../art/appearance.ts'
import { seatColors, seatPlayers } from '../art/seats.ts'
import { courtProject, courtScale } from '../art/projection.ts'
import { HZ } from '../preset.ts'
import { jumpPower } from '../physics/index.ts'
import type { Snapshot, TeamId } from '../shared.ts'
import { shortPlayerName } from '../shared.ts'
import type { Game } from '../game/model.ts'
import { planName } from '../game/coach.ts'
import { selfHeader } from '../game/controls.ts'
import { meterSample } from '../game/meter.ts'
import { shotWindow } from '../game/shooting.ts'
import { drawShotMeter } from './shotMeter.ts'
import { attempt, fixedTeam, teamHuman } from '../game/model.ts'
import { kickTiming } from '../game/kicking.ts'
import { P, box, print, width } from './pixel.ts'
import type { Ctx } from './pixel.ts'

type Rect={x:number;y:number;w:number;h:number}
const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
  Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))

/** Prefer the player's ground marker. Slide the label to either side in traffic. */
export function namePositions(s:Snapshot,bottom:number){
  const scale=courtScale(s)
  const occupied:Rect[]=s.players.filter(p=>p.active).map(p=>{
    const {x,y}=courtProject(s,p.p)
    const look=appearance(p,s.teams[p.team])
    const extra=tallHead(look)?11:0
    const halfWidth=(look?.build==='extraHeavy'?26:look?.build==='heavy'?23:20)*scale
    return {x:x-halfWidth,y:y-(95+extra)*scale,w:halfWidth*2,h:(101+extra)*scale}
  })
  const ball=courtProject(s,s.ball.p),radius=13*scale
  occupied.push({x:ball.x-radius,y:ball.y-radius,w:2*radius,h:2*radius})
  const output=[]
  // All bodies reserve space, but only connected players get a nameplate.
  for(const [seat,id] of seatPlayers(s).entries()){
    if(id==null)continue
    const p=s.players[id]
    if(!p.active)continue
    const base=courtProject(s,{...p.p,z:Math.min(0,p.p.z)})
    const [first,...rest]=p.name.split(' ')
    const prefix=s.seats?'P'+(seat+1)+'  ':''
    const name=prefix+(p.rookie?p.name:rest.length?first[0]+'. '+rest.join(' '):first)
    const w=width(name,1.28)+13,h=18
    let best:Rect|null=null, cost=Infinity
    // The ground marker follows the court camera. Labels stay full size.
    const gap=20*scale,side=w*.5+24*scale
    for(const [dx,dy] of [[0,gap+1],[-w*.53,gap],[w*.53,gap],[0,gap+h+3],[-side,-3],[side,-3]]){
      const rect={x:Math.round(Math.max(5,Math.min(635-w,base.x+dx-w/2))),
        y:Math.round(Math.max(52,Math.min(bottom-h,base.y+dy))),w,h}
      const penalty=occupied.reduce((a,b)=>a+overlap(rect,b),0)
      if(penalty<cost){best=rect;cost=penalty}
      if(!cost)break
    }
    if(best){
      output.push({...best,name,team:p.team,seat,energy:p.energy})
      occupied.push(best)
    }
  }
  return output
}

export function nameplates(c:Ctx,s:Snapshot,bottom:number,remoteSeat?:number){
  for(const {x,y,w,h,name,team,seat,energy} of namePositions(s,bottom)){
    const ink=s.seats?seatColors[seat]:team===0?P.yellow:P.cyan
    const mine=seat===remoteSeat
    box(c,x,y,w,h,P.black)
    box(c,x+1,y+1,w-2,h-2,mine?ink:P.night)
    box(c,x+1,y+1,3,h-2,ink)
    print(c,name,x+8,y+3,1.28,mine?P.night:P.white)
    box(c,x+5,y+14,w-6,3,P.steel)
    box(c,x+5,y+14,(w-6)*energy/100,3,energy<22?P.red:energy<45?P.orange:ink)
  }
}

export { releaseLabel, timingWindow } from '../game/shooting.ts'
/** Show only the local shooter's release window during network play. */
function meter(c:Ctx,s:Snapshot,g:Game,id:number,i:number,y:number,timing:boolean,personal:boolean){
  if(!s.players[id].active)return
  const t=s.players[id].team
  const col=s.seats?.length===4?t:i
  const x=personal?214:s.seats || g.setup.humans===2 && g.practice==null?45+col*312:199
  const labelSeat=()=>{
    if(!s.seats)return
    box(c,x-29,y,29,22,seatColors[i])
    print(c,'P'+(i+1),x-15,y+6,1.45,P.night,'center',25,true)
  }
  const power=jumpPower(s.players[id])
  if(power && (s.phase==='play' || s.phase==='inbound')){
    const tint=power===1?P.mint:s.seats?seatColors[i]:t===0?P.yellow:P.cyan
    labelSeat()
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
  if(g.setup.simpleControls){
    const sample=meterSample(g,g.players[id])
    if(sample)drawShotMeter(c,s,g.pass?.to??id,sample.points,sample.vz,sample.window,false)
    return
  }
  const feed=g.pass && (fixedTeam(g,t)?g.pass.to:g.pass.from)===id?g.pass:null
  if(feed && (feed.redirect || feed.tip)){
    const target=s.players[feed.to],points=feed.tip?1:3
    drawShotMeter(c,s,feed.to,points,target.v.z,shotWindow(points,target.p),false)
    return
  }
  const kick=feed?.low?feed:null
  if(kick){
    const at=kick.kickAt!=null && kickTiming(g,kick,kick.kickAt).grade==='EARLY'?undefined:kick.kickAt
    const {vz,radius}=kickTiming(g,kick,at)
    drawShotMeter(c,s,kick.to,3,vz,radius,at!=null)
    return
  }
  const player=s.players[id],agent=g.agents[id]
  if(selfHeader(g,player)){
    drawShotMeter(c,s,id,2,player.v.z,shotWindow(2,player.p),false)
    return
  }
  const released=agent.lastMeter
  if(s.ball.holder!==id){
    if(released && s.tick>=released.tick && s.tick-released.tick<.52*HZ)
      drawShotMeter(c,s,id,released.points,released.vz,released.window,true)
    return
  }
  if(player.grounded || g.ref.mustBobble===id)return
  const points=g.ball.setupFoot?3:g.ref.clamp===id?2:1
  if(points===1 && !attempt(g) && s.status!=='live')return
  const vz=agent.meterVz??player.v.z
  const window=agent.meterWindow??shotWindow(points,player.p)
  drawShotMeter(c,s,id,points,vz,window,agent.fire>=0)
}
export function playerCues(c:Ctx,s:Snapshot,g:Game,names:boolean,timing:boolean,remoteSeat?:number){
  // The guided example uses an idle second seat to keep the lesson repeatable.
  if(g.practice!=null && s.controlled[1]!=null)s={...s,controlled:[s.controlled[0],null]}
  const stopped=['stoppage','period','final'].includes(s.phase)
  const four=s.seats?.length===4 && remoteSeat==null
  const top=g.practice!=null?379:(stopped?371:four?401:407)-(four?24:0)
  if(names)nameplates(c,s,top-2,remoteSeat)
  seatPlayers(s).forEach((id,i)=>{
    if(id!=null && (remoteSeat==null || i===remoteSeat))
      meter(c,s,g,id,i,top+(four?i%2*24:0),timing,remoteSeat!=null)
  })
  if(g.practice==null && !stopped && !g.stopped && (!teamHuman(g,0)||!teamHuman(g,1)))coachNotices(c,s,g)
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
    if(teamHuman(g,t))continue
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
