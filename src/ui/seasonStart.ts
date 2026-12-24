import { courts, teamCourt } from '../courts.ts'
import { playerAt, teams } from '../fixture.ts'
import { bios, teamLabel } from '../game/roster.ts'
import { HZ } from '../preset.ts'
import { clubs, nextGame, playoffSize, standings } from '../season.ts'
import type { Season } from '../season.ts'
import { badge } from './badges.ts'
import { footer, mast } from './brand.ts'
import { portraitStage } from './opening.ts'
import { ratingLabel } from './ratings.ts'
import { P, bevel, box, chevron, clockText, panel, print, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

const cpu={rookie:'Easy',pro:'Normal',allstar:'Hard'}
const stages={regular:'Round',quarter:'Quarterfinal',semi:'Semifinal',final:'Finals'}

// Numbered save disks also identify the slots when no team has been picked.
function disk(c:Ctx,x:number,y:number,slot:number,active:boolean){
  const shell=active?P.yellow:P.edge
  box(c,x,y,52,54,P.black)
  box(c,x+2,y+2,48,49,shell)
  box(c,x+4,y+4,44,47,active?P.orange:P.steel)
  box(c,x+10,y+2,31,17,P.silver)
  box(c,x+31,y+4,7,13,P.night)
  box(c,x+8,y+24,36,27,P.night)
  box(c,x+10,y+26,32,4,active?P.red:P.bright)
  print(c,'0'+(slot+1),26+x,34+y,1.95,active?P.yellow:P.white,'center',26,true)
}

function stageLabel(s:Season){
  if(s.champion!=null)return s.team===s.champion?'NDL champions':'Season complete'
  const game=nextGame(s)
  if(!game)return 'Regular season'
  const home=game.home===s.team
  return stages[game.stage]+' '+game.round+(home?'  vs  ':'  @  ')+teams[home?game.away:game.home].short
}

export function drawSeasonSlots(v:View,slots:(Season|null)[],saved:boolean){
  const {ctx:c,layer:l,input:{device}}=v
  mast(c,'Season Mode')
  panel(c,16,83,608,56,P.night)
  const ids=clubs(),spacing=592/ids.length
  ids.forEach((id,i)=>{
    const team=teams[id],x=Math.round(24+(i+.5)*spacing)
    badge(c,team,x,108,Math.min(.8,(spacing-2)/48))
    box(c,x-15,128,30,3,team.color)
  })
  print(c,'Save slots',20,150,1.8,P.white,'left',136,true,true)
  print(c,saved?'Auto-save after each game':'Storage unavailable • Session only',617,151,1.6,
    saved?P.mint:P.yellow,'right',433)
  slots.forEach((s,i)=>{
    const y=174+i*90,active=l.row===i
    panel(c,16,y,608,82,active?P.steel:P.navy,active?P.yellow:P.edge)
    box(c,20,y+4,70,73,P.night)
    disk(c,29,y+14,i,active)
    area(v,i,16,y,608,82)
    if(s){
      const team=teams[s.team],record=standings(s).find(t=>t.team===s.team)!
      badge(c,team,125,y+40,1.19)
      print(c,teamLabel(team),161,y+13,2.05,P.white,'left',235,true,true)
      print(c,record.wins+' W  '+record.losses+' L   •   '+cpu[s.difficulty],161,y+35,1.5,P.ice)
      print(c,stageLabel(s),161,y+54,1.55,s.team===s.champion?P.yellow:P.mint)
      bevel(c,411,y+15,118,51,active)
      print(c,s.champion!=null?'View':'Resume',469,y+33,1.95,active?P.night:P.white,'center',92,true,true)
      bevel(c,535,y+15,76,51)
      print(c,'New',573,y+34,1.66,P.ice,'center',64,true)
      area(v,i,532,y+8,86,65,'extra')
    }else{
      print(c,'Empty slot',110,y+32,2.15,active?P.white:P.ice,'left',234,true,true)
      bevel(c,411,y+15,200,51,active)
      if(active)chevron(c,424,y+40,1,P.night,5)
      print(c,'New Season',511,y+33,2,active?P.night:P.white,'center',162,true,true)
    }
  })
  const replace=slots[l.row]?(device==='pad'?'     X  REPLACE':'     E  REPLACE'):''
  footer(v,device==='touch'?'Tap a slot to open it':'↑ ↓  SLOT    ENTER  SELECT'+replace)
}

let roster:ReturnType<typeof playerAt>[]=[]
let rosterTeam=-1
let stage:ReturnType<typeof portraitStage>|undefined

function teamCard(v:View,index:number){
  const {ctx:c}=v,team=teams[index]
  if(rosterTeam!==index){
    roster=bios(team).map((bio,id)=>playerAt(id,0,0,0,bio))
    rosterTeam=index
  }
  panel(c,16,84,311,353,P.night)
  box(c,20,88,302,53,team.color)
  // Keep single-color patches legible on a banner in their own team color.
  box(c,20,88,57,53,P.night)
  box(c,77,88,3,53,team.trim)
  badge(c,team,49,114,1.12)
  print(c,teamLabel(team),88,96,2.05,team.ink,'left',224,true,true)
  print(c,courts[teamCourt(team)].name,88,119,1.5,team.ink,'left',224)

  // Make room for up to eight players without clipping the lineup.
  stage??=portraitStage()
  const tick=Math.floor(v.now*HZ/1000)
  const scale=Math.min(1,300/(roster.length*56)),width=Math.round(128*scale)
  const height=Math.round(166*scale),floor=143+Math.round(114*scale)
  const table=floor+9
  c.save()
  c.beginPath();c.rect(20,141,302,table-141);c.clip()
  const sky=c.createLinearGradient(0,141,0,floor)
  sky.addColorStop(0,P.night);sky.addColorStop(1,team.color)
  c.fillStyle=sky;c.fillRect(20,141,302,125)
  c.globalAlpha=.085
  for(let x=-40;x<322;x+=56)stripe(c,x,141,24,125,P.white)
  c.globalAlpha=1
  box(c,20,floor-16,302,25,P.navy)
  box(c,20,floor-16,302,2,P.edge)
  for(const [i,p] of roster.entries()){
    const x=Math.round(21+(i+.5)*300/roster.length)
    c.fillStyle=P.night
    c.beginPath();c.ellipse(x,floor,24*scale,5*scale,0,0,Math.PI*2);c.fill()
    c.drawImage(stage(p,team,tick,1,false,0),x-Math.floor(width/2),floor-Math.round(142*scale),width,height)
  }
  c.restore()
  box(c,20,table,302,24,P.steel)
  print(c,'#',40,table+7,1.5,P.ice,'center')
  print(c,'Player',66,table+7,1.5,P.ice)
  print(c,'OVR',294,table+7,1.5,P.mint,'center')
  const step=Math.floor((406-table)/roster.length)
  for(const [i,p] of roster.entries()){
    const y=table+26+i*step,top=y+Math.floor(step/2)-7
    box(c,20,y,302,step-1,i%2?'#102956':P.navy)
    print(c,String(p.number).padStart(2,'0'),40,top,1.75,P.yellow,'center')
    print(c,p.name,66,top,1.8,P.white,'left',197)
    print(c,ratingLabel(p.name,p.ovr),294,top,1.87,P.mint,'center')
  }
}

export function drawSeasonSetup(v:View,team:number,quarter:number,difficulty:Season['difficulty']){
  const {ctx:c,layer:l}=v
  mast(c,'New Season')
  teamCard(v,team)
  const ids=clubs(),count=ids.length
  const settings=[['Your team   '+(ids.indexOf(team)+1)+' / '+count,teamLabel(teams[team])],
    ['Quarter length',clockText(quarter*HZ)],['CPU difficulty',cpu[difficulty]]]
  settings.forEach(([title,value],i)=>{
    const active=l.row===i,y=84+70*i
    bevel(c,337,y,287,64,active)
    print(c,title,479,y+11,1.53,active?P.navy:P.ice,'center')
    print(c,value,479,y+33,2.1,active?P.night:P.white,'center',218,true,true)
    for(const dir of [-1,1]){
      chevron(c,480+dir*120,y+32,dir,active?P.night:P.yellow,7)
      area(v,i,dir<0?337:480,y,dir<0?143:144,64,dir<0?'left':'right')
    }
  })
  panel(c,337,295,287,80,P.night)
  print(c,count+' teams   •   '+2*(count-1)+' games',480,306,1.8,P.white,'center')
  print(c,'Home and away'+(count%2?'   •   2 byes':''),480,329,1.56,P.ice,'center')
  print(c,'Top '+playoffSize+' make the playoffs',480,351,1.6,P.mint,'center')
  const active=l.row===3
  bevel(c,337,383,287,54,active)
  if(active)chevron(c,357,409,1,P.night,6)
  print(c,'Start Season',478,401,2.3,active?P.night:P.white,'center',222,true,true)
  area(v,3,337,383,287,54)
  footer(v,v.input.device==='touch'?'Tap arrows to change settings':'↑ ↓  MOVE    ← →  CHANGE    ENTER  SELECT')
}
