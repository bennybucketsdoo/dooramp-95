import { clamp, Pixels } from '../art/pixels.ts'
import { appearance } from '../art/appearance.ts'
import { fromScreen } from '../art/projection.ts'
import { winterExterior } from '../art/winterExterior.ts'
import { renderScene } from '../art/scene.ts'
import { drawPlayer } from '../art/players.ts'
import { courts } from '../courts.ts'
import { ballAt } from '../fixture.ts'
import { frame } from '../game/model.ts'
import { teamLabel } from '../game/roster.ts'
import { COURT, HZ, PRESET } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Player, Team } from '../shared.ts'
import { badge, rosterName } from './badges.ts'
import { ratingLabel } from './ratings.ts'
import { P, box, clockText, print, shadow, stripe, width } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import type { View } from './view.ts'

export const openingLength=600

// The same corner mark follows the broadcast through the breaks.
export function network(c:Ctx,x:number,y:number,onAir=false){
  const length=onAir?172:98
  stripe(c,x,y+2,length,27,P.black)
  stripe(c,x+1,y,length-2,26,P.ice)
  stripe(c,x+2,y+1,length-4,24,P.night)
  stripe(c,x+3,y+1,4,24,P.red)
  stripe(c,x+10,y+21,45,2,P.red)
  stripe(c,x+12,y+1,83,10,'#163568')
  shadow(c,'NDL',x+15,y+4,2.9,P.white,'left',46,true,true)
  shadow(c,"'95",x+64,y+5,2.65,P.yellow,'left',33,true,true)
  if(onAir){
    stripe(c,x+99,y+1,69,24,P.red)
    print(c,'ON AIR',x+138,y+8,1.65,P.white,'center',57,true,true)
  }
}

export function skipPrompt(v:View){
  const c=v.ctx
  stripe(c,513,17,103,26,P.black)
  stripe(c,513,15,103,25,P.night)
  print(c,v.input.device==='touch'?'TAP SKIP':v.input.device==='pad'?'A  SKIP':'ENTER SKIP',567,22,1.55,P.yellow,'center',90,true)
}

const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))

function liveCourt(v:View,tick:number){
  const {ctx:c,game:g}=v
  if(g.setup.court==='winterdome'&&tick<205)winterExterior(c,tick)
  else{
    const snapshot=frame(g)
    // Animate spectators, players and scenery on a presentation-only clock.
    if(tick<205)snapshot.tick=tick
    renderScene(c,snapshot,{training:false,debug:false,replay:false,showMarkers:false})
    const zoom=1-ease(tick/198)
    if(zoom>0){
      const w=640-203*zoom
      c.drawImage(c.canvas,zoom*200,zoom*21,w,w*.75,0,0,640,480)
    }
  }
  const slide=1-ease((tick-9)/32)
  if(slide>=1||tick>=220)return
  const venue=courts[g.setup.court??'mice']
  const w=clamp(width(venue.name,3.95)+68,333,486)
  c.save()
  c.translate(Math.round(-575*slide),24)
  stripe(c,-50,361,w+50,61,P.black)
  stripe(c,-51,359,w+50,60,P.night)
  stripe(c,-51,359,w+50,25,'#102a57')
  stripe(c,-51,359,w+50,2,P.ice)
  stripe(c,-51,415,w+50,3,P.red)
  for(let j=0;j<3;j++)stripe(c,w+5+j*11,359,7,59,[P.yellow,P.orange,P.red][j])
  shadow(c,venue.name,26,375,4,P.white,'left',w-28,true,true)
  const sub=width(venue.light,1.8)+58
  stripe(c,-15,420,sub+22,28,P.black)
  stripe(c,-15,419,sub+20,26,P.yellow)
  print(c,venue.light,27,426,1.8,P.night,'left',sub-17,true,true)
  c.restore()
}

// Reuse the match rig and uniforms on a transparent portrait stage. Keep
// the same belt line when a reserve takes a starting spot.
const empty=ballAt(0,0,0)
export function portraitStage(centerHead=false){
  const canvas=document.createElement('canvas')
  canvas.width=128;canvas.height=166
  const painter=canvas.getContext('2d')!
  const image=painter.createImageData(128,166)
  const art=new Pixels(128,166,new Uint32Array(image.data.buffer))
  const pos=fromScreen(64,138)
  return (p:Player,team:Team,tick:number,direction:number,inside:boolean,angle=direction*(inside?.11:.43))=>{
    const face={x:COURT.sin*Math.cos(angle)+COURT.cos*Math.sin(angle),
      y:-COURT.cos*Math.cos(angle)+COURT.sin*Math.sin(angle)}
    const model:Player={...p,p:vec(pos.x,pos.y),face,v:vec(),pose:'idle',poseTicks:0,poseAge:0,
      grounded:true,compress:0,active:true,launchTick:-120,landTick:0}
    art.a.fill(0)
    const t=clamp((tick-209-p.team*49)/335,0,.86)
    const head=drawPlayer(art,model,team,tick,empty,undefined,false,undefined,
      inside?{act:{kind:'cool',t}}:undefined)
    // Keep the rotating close-up centered even when the player's stance leans.
    if(centerHead)painter.putImageData(image,64-Math.round(head.x),50-Math.round(head.y))
    else painter.putImageData(image,0,0)
    return canvas
  }
}
let portrait:ReturnType<typeof portraitStage>|undefined

function club(c:Ctx,team:Team,players:Player[],away:boolean,tick:number,road=false){
  const sign=away?-1:1
  const offset=away?320:0
  const slide=(t:number)=>Math.round(-sign*342*(1-ease((tick-t)/36)))
  const x=offset+slide(195)
  c.save()
  c.beginPath();c.rect(offset,57,320,214);c.clip()
  const sky=c.createLinearGradient(0,58,0,270)
  sky.addColorStop(0,P.night)
  sky.addColorStop(1,team.color)
  c.fillStyle=sky;c.fillRect(offset,57,320,214)
  c.globalAlpha=.22
  const drift=(tick*.29)%76
  for(let j=-2;j<6;j++)stripe(c,offset+j*76+drift,58,30,213,team.color,.42)
  c.globalAlpha=.15
  for(let y=60;y<270;y+=3)box(c,offset,y,320,1,P.black)
  c.globalAlpha=1
  for(const [i,p] of players.entries()){
    portrait??=portraitStage()
    const inside=i===1
    const img=portrait(p,team,tick,sign,inside)
    const scale=inside?3:2.65
    const left=x+160+sign*(inside?57:-66)
    const top=appearance(p,team)?.build==='small'?33:26
    c.drawImage(img,24,top,80,80,Math.round(left-40*scale),inside?54:80,80*scale,80*scale)
  }
  c.restore()
  badge(c,team,x+160,232,2)
  const title=teamLabel(team)
  box(c,x,273,320,36,team.color)
  box(c,x,273,320,2,P.white)
  print(c,title,x+157,282,2.6,team.ink,'center',292,true,true)
  const tag=offset+slide(218)
  print(c,away!==road?'AWAY':'HOME',tag+23,324,1.65,P.ice,'left',85,true,true)
  print(c,'OVR',tag+291,324,1.65,P.ice,'right',45,true,true)
  for(const [i,p] of players.entries()){
    const xx=offset+slide(221+i*9),y=350+i*35
    print(c,'#'+p.number,xx+57,y+2,1.84,P.ice,'right',36,true)
    rosterName(c,team,p.number,p.name,xx+68,y,2.05,185)
    print(c,ratingLabel(p.name,p.ovr),xx+291,y-2,2.45,P.yellow,'right',36,true,true)
  }
}

function matchup(v:View,tick:number){
  const {ctx:c,game:g}=v
  box(c,0,0,640,480,P.night)
  box(c,0,343,640,35,'#102750')
  box(c,0,430,640,50,P.black)
  box(c,0,428,640,2,P.edge)
  shadow(c,'STARTING LINEUPS',320,22,2.76,P.white,'center',282,true,true)
  box(c,0,55,640,2,P.edge)
  for(const [i,team] of g.teams.entries()){
    const active=g.players.filter(p=>p.active&&p.team===i)
    club(c,team,active,i===1,tick,g.setup.road)
  }
  stripe(c,297,57,12,216,P.black,.16)
  stripe(c,300,57,3,216,P.yellow,.16)
  stripe(c,305,57,2,216,P.red,.16)
  const vs=1-ease((tick-213)/24)
  c.save()
  c.beginPath();c.rect(0,57,640,214);c.clip()
  c.translate(320,Math.round(158-160*vs))
  stripe(c,-56,-21,94,50,P.black)
  stripe(c,-55,-23,92,48,P.ice)
  stripe(c,-53,-21,88,44,P.night)
  shadow(c,'VS',-5,-16,4.9,P.yellow,'center',67,true,true)
  c.restore()
  box(c,318,273,4,153,P.black)
  const config=g.ref.config
  const mode=config.mode==='classic'?'CLASSIC   /   FIRST TO '+PRESET.classicTarget:
    'LEAGUE   /   '+clockText(config.quarter*HZ)+' QUARTERS'
  print(c,courts[g.setup.court??'mice'].name,23,448,1.9,P.white,'left',277,true,true)
  print(c,mode,612,448,1.9,P.ice,'right',277,true)
}

// A bank of angled stripes wipes across the cut. The middle stripe
// covers the whole field when the camera changes.
function wipe(c:Ctx,t:number){
  const x=Math.round(-1150+1840*clamp(t))
  stripe(c,x,0,900,480,P.navy)
  for(const d of [0,1]){
    const start=x+d*900,s=d?1:-1
    stripe(c,start+s*41,0,6*s,480,P.yellow)
    stripe(c,start+s*27,0,9*s,480,P.red)
    stripe(c,start,0,19*s,480,P.bright)
  }
  for(let j=0;j<6;j++)stripe(c,x+150*j,0,64,480,P.steel)
}

export function openingShow(v:View,elapsed:number){
  const c=v.ctx,tick=Math.floor(elapsed)
  c.save()
  c.imageSmoothingEnabled=false
  if(tick<205||tick>=566)liveCourt(v,tick)
  else matchup(v,tick)
  if(tick<586){
    if(tick>=190&&tick<220)wipe(c,(tick-190)/30)
    if(tick>=550&&tick<582)wipe(c,(tick-550)/32)
    network(c,16,15,tick<205)
    skipPrompt(v)
  }
  c.restore()
}
