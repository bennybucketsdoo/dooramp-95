import { c, clamp, Pixels, point, tint } from '../art/pixels.ts'
import { drawPlayer } from '../art/players.ts'
import { fromScreen, SX } from '../art/projection.ts'
import { ballAt, playerAt, teams } from '../fixture.ts'
import { clubRoster, pickTeam, playerBio } from '../franchise.ts'
import type { Franchise } from '../franchise.ts'
import { teamLabel } from '../game/roster.ts'
import { COURT, HZ } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Team } from '../shared.ts'
import { badge } from './badges.ts'
import { network, skipPrompt } from './opening.ts'
import { box, P, print, shadow, stripe } from './pixel.ts'
import { ratingLabel } from './ratings.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

export const draftStageMs=3400

// CPU picks can fill several rows between confirmation and the walk-on.
// Save the index, then resolve its actual owner and assigned jersey.
export function draftSelection(f:Franchise,pick:number){
  const name=f.picks[pick]
  if(!name)return
  const club=pickTeam(f,pick)
  const bio=clubRoster(f,club).find(b=>b[0]===name)??playerBio(name,f)
  return {club,bio,round:Math.floor(pick/f.order.length)+1}
}

function surface(w:number,h:number){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')!
  const frame=ctx.createImageData(w,h)
  const art=new Pixels(w,h,new Uint32Array(frame.data.buffer))
  return {canvas,ctx,art,paint:()=>ctx.putImageData(frame,0,0)}
}

const navy=c(P.night),black=c(P.black),ice=c(P.ice),gold=c(P.yellow),steel=c(P.steel)
const lights=[50,127,214,426,513,590]
const audienceY=(i:number)=>359+Math.round(9*Math.sin(i*4.63)+3*Math.cos(i*2))
// The curtains, mirrored trusses, video walls and steps are static between picks.
function theater(team:Team){
  const {canvas,ctx,art:g,paint}=surface(640,480)
  const color=c(team.color),trim=c(team.trim)
  g.a.fill(black)
  for(let x=0;x<640;x++){
    const fold=.16+.41*(.5+.5*Math.sin(x*.26))**2
    g.rect(x,60,1,226,tint(black,c('6f2149'),fold))
  }
  for(let i=0;i<3;i++){
    const x=[25,166,496][i],w=i===1?308:119,y=i===1?75:100,b=i===1?276:252
    g.rect(x-6,y-6,w+12,b-y+12,black)
    g.rect(x-3,y-3,w+6,b-y+6,tint(steel,ice,.35))
    g.rect(x,y,w,b-y,navy)
    g.rect(x+3,y+3,w-6,b-y-6,color)
    g.rect(x+3,b-8,w-6,5,trim)
    for(let j=y+9;j<b-14;j++){
      const fade=(j-y)/(b-y)
      g.rect(x+7,j,w-14,1,tint(navy,color,.65*fade))
      if(j%4===0)for(let k=x+8;k<x+w-8;k+=4)g.put(k,j,tint(steel,ice,fade*.45))
    }
  }
  for(const x of [7,149,477,619]){
    for(let y=58;y<278;y+=12){
      g.line(point(x,y),point(x+13,y+12),steel,3)
      g.line(point(x+13,y),point(x,y+12),c(P.edge))
    }
    for(const j of [0,11]){
      g.rect(x+j,58,3,225,steel)
      g.rect(x+j,58,1,225,ice)
    }
  }
  for(let i=0;i<640;i+=32){
    g.line(point(i,42),point(i+16,59),steel,3)
    g.line(point(i+16,59),point(i+32,42),c(P.edge),3)
  }
  for(const y of [41,59]){
    g.rect(0,y,640,4,steel);g.rect(0,y,640,1,ice)
  }
  for(const x of lights){
    g.rect(x-13,47,26,16,black);g.rect(x-9,48,18,13,steel)
    g.oval(x,63,11,5,black);g.oval(x,64,9,3,gold);g.oval(x,65,7,2,c(P.white))
  }
  // Glossy stage boards and the curved front steps.
  for(let y=283;y<350;y++)g.rect(0,y,640,1,tint(steel,navy,(y-283)/66))
  for(let x=-6;x<=6;x++)g.line(point(320+x*50,283),point(320+x*75,350),navy)
  for(let i=0;i<3;i++){
    const y=366-i*16
    g.oval(320,y,377,28,black)
    g.oval(320,y-2,377,28,tint(steel,navy,.3))
    g.oval(320,y-8,377,28,gold)
    g.oval(320,y-11,377,28,navy)
  }
  g.oval(320,315,280,25,tint(steel,ice,.28))
  g.oval(320,315,274,23,tint(navy,color,.54))
  for(let x=19;x<640;x+=32){
    g.oval(x,345,6,3,black)
    g.oval(x,345,4,2,gold)
  }
  // A lectern beside the spotlight, with a gooseneck microphone.
  g.rect(404,314,88,7,black)
  g.rect(410,251,76,64,black);g.rect(413,252,70,59,steel)
  g.rect(419,252,58,59,navy);g.rect(420,278,56,3,trim)
  g.rect(400,245,96,12,black);g.rect(401,246,94,4,gold)
  g.line(point(440,245),point(450,228),black,4)
  g.line(point(440,245),point(450,228),ice)
  g.line(point(450,228),point(464,225),black,5)
  g.oval(464,225,4,4,black);g.oval(464,224,3,2,ice)
  for(let i=0;i<36;i++){
    const x=6+i*18,y=audienceY(i)
    const back=i%2?tint(steel,black,.48):black
    g.oval(x,y+20,18,19,back)
    g.oval(x,y,9,10,back)
    g.arc(x,y,9,10,steel,2,3.3,5.1)
    if(i%4===1)g.rect(x-10,y-6,23,4,tint(steel,color,.4))
    if(i%5===0){
      g.line(point(x+7,y+14),point(x+13,y-11),back,6)
      g.rect(x+8,y-14,13,8,back);g.rect(x+11,y-12,7,4,c(P.edge))
    }else if(i%6===2){
      g.line(point(x+7,y+16),point(x+14,y-15),back,5)
      g.oval(x+14,y-15,4,5,back)
    }
  }
  paint()
  shadow(ctx,'NDL',448,261,1.95,P.white,'center',46,true,true)
  badge(ctx,team,84,169,2)
  shadow(ctx,team.short,84,213,2.8,P.white,'center',88,true,true)
  shadow(ctx,'NDL',259,93,4.6,P.yellow,'center',104,true,true)
  shadow(ctx,'DRAFT',374,93,4.6,P.white,'center',151,true,true)
  box(ctx,203,134,234,2,P.ice)
  shadow(ctx,'Pick',555,133,2.4,P.white,'center',91,true,true)
  return canvas
}

const scale=1.5,walkMs=1760,brakeMs=320
// Integrating the slowing stride keeps the planted foot on its stage mark.
export function stageMotion(ms:number){
  const time=clamp(ms,0,walkMs),brake=clamp((time-walkMs+brakeMs)/brakeMs)
  const rate=300/(walkMs-brakeMs/2)
  const x=20+rate*(time-brake*brake*brakeMs/2)
  const turn=clamp((ms-walkMs+brakeMs)/(brakeMs+60))
  const angle=1.39*(1-turn*turn*(3-2*turn))
  const speed=rate*(1-brake)*1000/(SX*scale)
  const face={x:COURT.sin*Math.cos(angle)+COURT.cos*Math.sin(angle),
    y:-COURT.cos*Math.cos(angle)+COURT.sin*Math.sin(angle)}
  return {x,face,v:vec(speed*COURT.cos,speed*COURT.sin),salute:clamp((ms-walkMs)/(draftStageMs-walkMs))}
}

let backdrop:{club:number;canvas:HTMLCanvasElement}|undefined
let actor:ReturnType<typeof surface>|undefined
const empty=ballAt(0,0,0),origin=fromScreen(80,144)
export function drawDraftStage(v:View){
  const {ctx,layer}=v,f=v.seasons.current!.franchise!,pick=Number(layer.note)
  const {club,bio,round}=draftSelection(f,pick)!
  const team={...teams[club],draftedNames:[bio[0]]}
  const ms=v.now-(layer.entered??v.now),tick=Math.round(ms*HZ/1000)
  const {x,face,v:velocity,salute}=stageMotion(ms)
  if(backdrop?.club!==club)backdrop={club,canvas:theater(team)}
  ctx.drawImage(backdrop.canvas,0,0)
  shadow(ctx,pick+1,555,166,6.4,P.yellow,'center',91,true,true)
  network(ctx,15,8,true)
  print(ctx,'Year '+f.year+'   /   Round '+round,320,17,1.95,P.white,'center',224,true)
  skipPrompt(v)
  area(v,-1,0,0,640,480)

  ctx.save()
  ctx.globalAlpha=.1
  for(const source of [127,513]){
    for(let j=0;j<252;j+=2){
      const t=j/252
      box(ctx,source+(x-source)*t-6-66*t,66+j,12+132*t,2,P.white)
    }
  }
  for(let j=-14;j<=14;j++){
    const r=72*Math.sqrt(1-j*j/196)
    box(ctx,x-r,315+j,r*2,1,P.white)
  }
  ctx.globalAlpha=.66
  for(let j=-6;j<=6;j++){
    const r=41*Math.sqrt(1-j*j/36)
    box(ctx,x-r,316+j,r*2,1,P.black)
  }
  ctx.restore()
  // Animate the match rig, including generated hair, builds and accessories.
  const p=playerAt(0,origin.x,origin.y,0,bio)
  p.face=face;p.v=velocity;p.pose=salute?'idle':'run'
  actor??=surface(160,180)
  actor.art.a.fill(0)
  drawPlayer(actor.art,p,team,tick,empty,undefined,false,undefined,
    salute?{act:{kind:'pump',t:salute}}:undefined)
  actor.paint()
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(actor.canvas,Math.round(x-80*scale),315-144*scale,160*scale,180*scale)
  // The front row raises cameras as the player turns to the crowd.
  for(let i=0;i<7;i++){
    const j=(i*3%7)*5,y=audienceY(j)-10,cx=20+j*18
    const flare=1-Math.abs(ms-1660-i*205)/112
    if(flare>0){
      const r=Math.ceil(13*flare)
      box(ctx,cx-r,y-1,r*2,2,P.white);box(ctx,cx-1,y-r,2,r*2,P.white)
      box(ctx,cx-r/3,y-r/3,r*.67,r*.67,P.white)
    }
  }
  const offset=Math.round(660*Math.pow(1-clamp((ms-95)/350),3))
  ctx.save()
  ctx.translate(-offset,0)
  stripe(ctx,13,380,586,89,P.black)
  stripe(ctx,16,379,579,86,P.ice)
  stripe(ctx,18,381,575,82,P.night)
  stripe(ctx,20,382,103,80,team.color)
  stripe(ctx,27,382,96,80,P.navy)
  stripe(ctx,123,382,6,80,team.trim)
  badge(ctx,team,87,422,1.8)
  shadow(ctx,p.name,163,393,3.4,P.white,'left',318,true,true)
  print(ctx,teamLabel(team),161,432,1.94,P.ice,'left',261,true)
  print(ctx,'#'+p.number,478,431,2.1,P.yellow,'right',52,true)
  stripe(ctx,487,382,4,80,P.steel)
  print(ctx,ratingLabel(p.name,p.ovr),554,394,4.1,P.mint,'center',80,true,true)
  print(ctx,'OVR',553,433,1.72,P.white,'center',53,true)
  ctx.restore()
}
