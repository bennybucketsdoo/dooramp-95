import { afterPlay } from '../art/afterPlay.ts'
import { markerIndex, seatPlayers } from '../art/seats.ts'
import { landingSpot } from '../art/play.ts'
import { courtProject, courtScale } from '../art/projection.ts'
import { clamp } from '../art/pixels.ts'
import { broadcastCall } from '../game/calls.ts'
import { frame } from '../game/model.ts'
import type { Game } from '../game/model.ts'
import { HZ } from '../preset.ts'
import type { Snapshot } from '../shared.ts'
import { badge } from './badges.ts'
import { namePositions } from './onCourt.ts'
import { network } from './opening.ts'
import { P, box, chevron, print, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import type { View } from './view.ts'

const x=404,y=344,w=226,h=51
const ease=(n:number)=>clamp(n)**2*(3-2*clamp(n))

// Reserve the sideline above the meter and the two restart instructions.
// Yield to a runner, their ground marker and the next landing cue. This
// uses the actual name layout, including labels shifted sideways in traffic.
export function callVisibility(s:Snapshot,names:boolean,landing:boolean){
  let space=10
  const avoid=(right:number,bottom:number,top=0)=>{
    space=Math.min(space,Math.max(x-right,y-bottom,top-y-h))
  }
  const actors=afterPlay(s),scale=courtScale(s)
  for(const p of s.players)if(p.active){
    const a=courtProject(s,actors?.get(p.id)?.player.p??p.p)
    const feet=courtProject(s,{...p.p,z:Math.min(0,p.p.z)})
    const diving=p.pose==='dive'||s.hustle?.[p.id]?.kind==='retrieve'
    avoid(a.x+59*scale,a.y+(diving?16:-24)*scale)
    avoid(a.x+34*scale,a.y+11*scale)
    avoid(feet.x+24*scale,feet.y+(markerIndex(s,p.id)>=0?22:9)*scale)
  }
  const ball=courtProject(s,s.ball.p),base=courtProject(s,{...s.ball.p,z:0})
  avoid(ball.x+20*scale,ball.y+19*scale,ball.y-19*scale)
  avoid(base.x+15*scale,base.y+12*scale,base.y-12*scale)
  if(landing){
    const spot=landingSpot(s)
    if(spot){
      const target=courtProject(s,spot.p)
      avoid(Math.max(base.x,target.x)+23*scale,Math.max(base.y,target.y)+14*scale,Math.min(base.y,target.y)-14*scale)
    }
  }
  if(names)for(const name of namePositions(s,s.seats?.length===4?(s.phase==='stoppage'?345:375):s.phase==='stoppage'?369:405))
    avoid(name.x+name.w+2,name.y+name.h+2,name.y-2)
  return ease(space/10)
}

// Crop both the high-speed replay wipe and the small sideline graphic on
// pixel boundaries. Nothing changes the input clock or the replay cursor.
function band(c:Ctx,left:number,right:number,top:number,height:number,slant:number){
  c.beginPath()
  c.moveTo(left+slant,top);c.lineTo(right+slant,top)
  c.lineTo(right,top+height);c.lineTo(left,top+height)
  c.closePath();c.clip()
}

// The shot meter moves up into the sideline row during a stoppage.
// Keep it clear until the timing result expires for both local seats.
function timingActive(g:Game){
  return (g.ref.phase==='stoppage'||g.seats?.length===4)&&seatPlayers(g).some(id=>id!=null&&(
    g.pass?.low&&g.pass.from===id||
    g.ball.holder===id&&!g.players[id].grounded||
    g.recent.some(c=>c.player===id&&c.kind==='release'&&g.tick-c.tick<.62*HZ&&
      (c.action==='shot'||c.action==='spens'||c.action==='kick'))))
}

export function onAir(v:View):string|undefined {
  if(v.debug||v.now<v.tipUntil)return
  const g=v.game,call=broadcastCall(g)
  if(!call||v.prefs.meter&&timingActive(g))return
  const visible=callVisibility(v.tape.present(frame(g)),v.prefs.nameplates,v.prefs.landing)
  if(!visible)return
  const age=g.tick-call.tick,enter=ease(age/18),out=ease((call.duration-age)/14)
  if(!enter||!out)return
  const c=v.ctx,team=g.teams[g.players[call.player].team]
  const left=x-17+Math.round((1-out)*(w+17)),right=x-17+Math.round(enter*(w+17))
  c.save()
  c.globalAlpha=visible
  band(c,left,right,y,h,17)
  stripe(c,x,y,w-16,h,P.black,.32)
  stripe(c,x+1,y+1,w-18,h-4,P.ice,.32)
  stripe(c,x+3,y+2,w-21,h-6,P.night,.32)
  stripe(c,x+53,y+3,w-72,20,P.steel,.32)
  stripe(c,x+53,y+3,4,42,P.red,.32)
  stripe(c,x+53,y+45,w-73,2,P.bright,.32)
  badge(c,team,x+33,y+19,.8)
  stripe(c,x+11,y+34,37,12,team.color,.32)
  print(c,team.short,x+31,y+35,1.4,team.ink,'center',32,true)
  print(c,call.title,x+69,y+6,2,P.yellow,'left',141,true,true)
  print(c,call.detail,x+62,y+28,1.9,P.white,'left',144,true)
  if(enter<1)stripe(c,right-7,y,7,h,P.yellow,.32)
  c.restore()
  return call.title
}

// Leave the release and the full scoring touch unobstructed, even when
// the replay starts unusually close to contact on a late deflection.
export function wipeLength(start:number,shot:number){
  const length=Math.min(28,shot-start-4)
  return length>=16?length:0
}

export function replayWipe(v:View){
  const clip=v.clip,shot=v.game.ref.review?.shot
  if(!clip?.highlight||!shot)return
  const start=clip.frames[0].tick,length=wipeLength(start,shot.tick)
  const age=clip.tick-start
  if(age<=0||age>=length)return
  const c=v.ctx,t=age/length
  const lead=-216+Math.round(890*ease(t/.49))
  const tail=-216+Math.round(890*ease((t-.49)/.51))
  c.save()
  band(c,tail,lead,0,480,192)
  box(c,0,0,640,480,P.night)
  const drift=Math.round(t*127)
  for(let i=-310;i<650;i+=64)stripe(c,i+drift,0,23,480,'#0b2045')
  for(const offset of [-1,1]){
    const y=offset===1?310:148
    box(c,0,y,640,19,P.steel)
    box(c,0,y+(offset===1?4:11),640,3,P.bright)
    for(let i=-30;i<720;i+=36)stripe(c,i+drift%36,y,5,19,P.blue)
  }
  const center=Math.round(320+(t-.5)*124)
  c.save()
  c.translate(center-165,175)
  c.scale(3,3)
  network(c,0,0)
  c.restore()
  stripe(c,center-119,267,210,36,P.red)
  print(c,'REPLAY',center-24,273,3.5,P.white,'center',144,true,true,1)
  for(const offset of [0,1])chevron(c,center+54+offset*15,284,1,P.yellow,9)
  stripe(c,tail,0,8,480,P.yellow)
  stripe(c,tail+10,0,18,480,P.red)
  stripe(c,lead-51,0,15,480,P.bright)
  stripe(c,lead-30,0,22,480,P.red)
  stripe(c,lead-6,0,6,480,P.white)
  c.restore()
}
