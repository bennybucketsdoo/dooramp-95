import { projectWorld, renderScene } from '../art/scene.ts'
import { clamp } from '../art/pixels.ts'
import { hustlePlays, hustleReel } from '../game/hustleReels.ts'
import { teamLabel } from '../game/roster.ts'
import { badge } from './badges.ts'
import { footer } from './brand.ts'
import { P, box, chevron, panel, print, stripe } from './pixel.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

export function hustleGallery(v:View){
  const {row,elapsed=0,paused}=v.layer,c=v.ctx
  const {play,anchor,frame,progress}=hustleReel(row,elapsed)
  const p=anchor.players[play.player],team=anchor.teams[p.team]
  renderScene(c,frame,{training:false,replay:true,debug:false,showMarkers:false})
  // Lock the camera on the contact. Following a tipped ball at this
  // magnification would whip the camera away from the follow-through.
  const focus=projectWorld(p.p)
  const sliding=anchor.hustle?.[p.id]?.kind==='retrieve'
  const x=Math.round(clamp(focus.x-(play.source==='fake'?122:144),0,352))
  const y=Math.round(clamp(focus.y-(sliding?121:143),0,264))
  c.imageSmoothingEnabled=false
  c.drawImage(c.canvas,x,y,288,216,0,0,640,480)
  panel(c,17,15,331,30,P.night)
  stripe(c,21,19,211,22,P.red)
  print(c,'DEFENSE & HUSTLE',127,23,1.95,P.white,'center',193,true,true)
  print(c,paused?'PAUSED':'1/4 SPEED',291,24,1.72,P.yellow,'center',94,true)
  panel(c,522,15,100,30,P.night)
  print(c,'0'+(row+1)+' / 0'+hustlePlays.length,572,23,1.85,P.white,'center',82,true,true)
  for(const side of [-1,1]){
    const x=320+side*278
    stripe(c,x-21,208,30,43,P.night,.26)
    chevron(c,x-4*side,229,side,P.yellow,9)
    area(v,-2,x-23,180,46,100,side===1?'right':'left')
  }
  panel(c,18,382,604,60,P.night)
  box(c,20,383,600,4,P.steel)
  box(c,20,383,Math.round(600*progress),4,P.yellow)
  badge(c,team,53,414,1.05)
  print(c,play.title,90,404,2.65,P.yellow,'left',252,true,true)
  print(c,'#'+p.number+'  '+p.name,607,395,1.8,P.white,'right',251,true)
  print(c,teamLabel(team),607,417,1.55,P.ice,'right',251)
  area(v,-2,75,45,490,396)
  footer(v,'← →  CLIP     ↑ ↓  STEP     ENTER  '+(paused?'RESUME':'PAUSE'))
}
