import { previewPixels } from '../art/scene.ts'
import { drawPlayer } from '../art/players.ts'
import { chairCast, chairLength, drawChairToss } from '../art/chair.ts'
import { Pixels, c as color, clamp, tint } from '../art/pixels.ts'
import { fromScreen, SIDE } from '../art/projection.ts'
import { boothLength, celebrationFace, danceLength, lineupWidth, shadowVictory, victoryDelay, victoryLength, victoryPoses } from '../art/afterPlay.ts'
import { teamCelebrations, groupMove } from '../art/teamCelebrations.ts'
import type { Celebration } from '../art/celebrations.ts'
import { teamCourt } from '../courts.ts'
import { ballAt, playerAt, teams } from '../fixture.ts'
import { playerBio } from '../franchise.ts'
import { draftUniform } from './draft.ts'
import { bios, teamLabel } from '../game/roster.ts'
import { MYSTERY_PLAYER } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Player, Team } from '../shared.ts'
import { badge } from './badges.ts'
import { footer, mast } from './brand.ts'
import { P, box, chevron, panel, print, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

const moves=[
  ['doublePump','THE DOUBLE PUMP','mice',1],
  ['ears','MOUSE EARS','mice25',0],
  ['boulder','BOULDER ROLL','bobblers',0],
  ['five','HIGH FIVE','kings',0],
  ['pump','FIST PUMP','titans',0],
  ['point','TO THE CROWD','vatos',1],
  ['spread','WINGS OUT','sharks',0],
  ['cool','ICE COLD','scooters',1],
  ['vatos','LOS VATOS','vatos',0],
  ['fnphtw','FNPHTW','mice',4],
  ['chairToss','CHAIR TOSS','kings',2],
  ['doublePoint','DOUBLE POINT','scooters',7],
  ['babyOil','BABY OIL','extras','Daniel McCullough'],
  ...teamCelebrations.map(([kind,title,logo])=>[kind,title,logo,0] as const),
] as const

export const showcase=moves.map(([kind,title,logo,index])=>{
  if(logo==='extras'){
    const team={...draftUniform,draftedNames:[index]}
    return {kind,title,team,players:[playerAt(0,0,0,0,playerBio(index))],court:'mice' as const}
  }
  const team=teams.find(t=>t.logo===logo)!
  const members=bios(team)
  const players=(kind==='five'||kind==='vatos'||groupMove(kind)?[0,1]:[index]).map(i=>playerAt(i,0,0,0,members[i]))
  return {kind,title,team,players,court:teamCourt(team)}
})

// A shared pixel stage for the replay booth and the full roster on a win.
// No match objects are advanced, even when opening it from a paused replay.
const empty=ballAt(0,0,0)
function performer(g:Pixels,p:Player,team:Team,tick:number,kind:Celebration,x:number,y:number,side:number){
  const pos=fromScreen(x,y)
  const model:Player={...p,p:vec(pos.x,pos.y),face:celebrationFace(kind,side),
    v:vec(),grounded:true,compress:0,pose:'idle',poseAge:0,poseTicks:0,active:true}
  const t=clamp(tick/danceLength)
  g.filterOval(x,y+3,26,6,v=>tint(v,color('020716'),.51))
  g.filterOval(x,y,15,4,v=>tint(v,color('020716'),.70))
  drawPlayer(g,model,team,tick,empty,undefined,false,undefined,{act:{kind,side,t}})
}

let screen:HTMLCanvasElement,paint:Ctx,art:Pixels,image:ImageData
function stage(){
  if(!screen){
    screen=document.createElement('canvas')
    screen.width=640;screen.height=480
    paint=screen.getContext('2d')!
    image=paint.createImageData(640,480)
    art=new Pixels(640,480,new Uint32Array(image.data.buffer))
  }
  return art
}

const guest=playerAt(1,0,0,1,bios(teams[0])[0])

export function celebrationFrame(i:number,tick:number){
  const {kind,team,players,court}=showcase[i]
  const toss=kind==='chairToss'
  const g=stage()
  previewPixels(g,court,tick)
  if(toss)drawChairToss(g,players[0],team,guest,teams[0],tick)
  else for(const [j,p] of players.entries()){
    const side=players.length===1?1:j===0?-1:1
    const offset=kind==='vatos'?2.32:groupMove(kind)?2.2:1.87
    performer(g,p,team,tick,kind,264+(players.length===1?0:side*offset*SIDE),300,kind==='vatos'?-side:side)
  }
  paint.putImageData(image,0,0)
  return screen
}

export function gallery(v:View) {
  const c=v.ctx,i=v.layer.row,{kind,title,team,players}=showcase[i]
  const toss=kind==='chairToss'
  const tick=Math.floor(v.layer.elapsed??0)%(toss?chairLength:boothLength)
  mast(c,'CELEBRATIONS')
  const screen=celebrationFrame(i,tick)
  panel(c,16,83,608,351,P.night)
  c.imageSmoothingEnabled=false
  if(toss)c.drawImage(screen,89,150,352,174,18,85,604,298)
  else c.drawImage(screen,113,169,302,149,18,85,604,298)
  stripe(c,23,91,96,25,P.night)
  stripe(c,119,91,5,25,P.red)
  print(c,String(i+1).padStart(2,'0')+' / '+showcase.length,74,97,1.75,P.white,'center',77,true,true)
  for(const side of [-1,1]){
    const x=320+side*278
    stripe(c,x-21,208,30,43,P.night,.26)
    chevron(c,x-4*side,229,side,P.yellow,9)
    area(v,-2,x-23,180,46,100,side===1?'right':'left')
  }
  box(c,18,379,604,4,P.steel)
  box(c,18,379,Math.round(604*clamp(tick/(toss?chairLength:danceLength))),4,P.yellow)
  if(kind==='babyOil')print(c,'NDL',52,400,2,P.ice,'center',54,true,true)
  else badge(c,team,54,408,1.05)
  print(c,title,89,397,2.6,P.yellow,'left',244,true,true)
  print(c,players.map(p=>p.name).join(' + '),606,391,1.75,P.white,'right',258,true)
  print(c,teamLabel(team),606,412,1.55,P.ice,'right',258)
  area(v,-2,75,85,490,345)
  footer(v,'← →  MOVE     ENTER  '+(v.layer.paused?'PLAY':'PAUSE'))
}

/** The postgame cutaway occupies only the roster strip. Result actions
 * are available throughout, even before the winner's lineup appears. */
export function chairCutaway(v:View,tick:number){
  const cast=chairCast(v.game)
  if(!cast)return
  const {jack,target}=cast,{teams,setup}=v.game,c=v.ctx
  const g=stage()
  previewPixels(g,setup.court??'mice',tick)
  drawChairToss(g,jack,teams[jack.team],target,teams[target.team],tick)
  paint.putImageData(image,0,0,0,159,lineupWidth,151)
  c.drawImage(screen,0,159,lineupWidth,151,26,92,lineupWidth,151)
  box(c,26,245,588,30,P.steel)
  box(c,26,245,167,30,P.yellow)
  stripe(c,179,245,20,30,P.yellow)
  print(c,'CHAIR TOSS',49,253,1.83,P.night,'left',134,true,true)
  print(c,jack.name,218,253,1.95,P.white,'left',160,true)
  print(c,teamLabel(teams[jack.team]),601,254,1.74,P.yellow,'right',205,true)
}

const stripHeight=151
// A single still, even if Mickey finished on the bench. Use only the
// sprite's coverage so the mask, uniform, number and face all stay black.
function shadowLine(g:Pixels,team:Team){
  const x=lineupWidth/2,amber=color('ffb74b'),light=color('fff2b6'),ink=color('030413')
  for(let j=0;j<122;j++){
    const glow=1-((j-106)/151)**2
    const span=Math.floor(219*Math.sqrt(glow))
    for(let i=-span;i<=span;i++){
      const t=glow-(i/219)**2,k=j*g.w+x+i
      g.a[k]=tint(g.a[k],tint(amber,light,t),t*t*t)
    }
  }
  g.span(x-88,x+88,122,light)
  g.filterOval(x,130,151,16,(v,i,j)=>{
    const d=((i-x)/151)**2+((j-130)/16)**2
    return j<123?v:tint(v,amber,.85*(1-d)**2)
  })
  g.oval(x,134,32,4,ink)
  const shape=new Pixels(80,stripHeight)
  const pos=fromScreen(shape.w/2,130)
  const model=playerAt(0,pos.x,pos.y,0,bios(team).find(b=>b[0]===MYSTERY_PLAYER))
  model.face=celebrationFace('cool')
  drawPlayer(shape,model,team,0,empty,undefined,false,undefined,{act:{kind:'cool',t:.12}})
  for(let j=0;j<shape.h;j++)for(let i=0;i<shape.w;i++)
    if(shape.a[j*shape.w+i])g.put(x+i-shape.w/2,j,ink)
}

export function victoryPixels(g:Pixels,roster:Player[],team:Team,elapsed:number){
  const width=lineupWidth,h=stripHeight
  const base=cTeam(team)
  // Backlit team stripes with a dark court floor to anchor the feet.
  for(let y=0;y<h;y++){
    const row=tint(base,color('07132d'),y<122?.19+.75*(1-y/122):.67+.24*(y-122)/29)
    g.a.fill(row,y*g.w,y*g.w+width)
    if(y<122)for(let x=48-y%96;x<width;x+=96){
      g.span(Math.max(0,x),Math.min(width-1,x+14),y,tint(row,color('081632'),.19))
    }
  }
  g.span(0,width-1,122,tint(base,color('fff8df'),.42))
  if(shadowVictory(team))return shadowLine(g,team)
  const places=victoryPoses(roster,team)
  const tick=Math.floor(elapsed)
  for(const [i,p] of roster.entries()){
    const {kind:move,x}=places[i]
    const delay=victoryDelay(move,i)
    const t=Math.max(0,tick-delay)%victoryLength
    performer(g,p,team,t,move,x,134,1)
  }
}

export function victoryLine(c:Ctx,roster:Player[],team:Team,elapsed:number){
  const g=stage(),width=lineupWidth,h=stripHeight
  victoryPixels(g,roster,team,elapsed)
  paint.putImageData(image,0,0,0,0,width,h)
  c.drawImage(screen,0,0,width,h,26,92,width,h)
}

function cTeam(team:Team){
  return tint(color(team.color),color('142950'),.52)
}
