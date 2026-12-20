import { courtIds, courtChoices, courts, previewCourt } from '../courts.ts'
import type { Court, CourtChoice } from '../courts.ts'
import { teams } from '../fixture.ts'
import { HZ } from '../preset.ts'
import { previewPixels } from '../art/scene.ts'
import { Pixels } from '../art/pixels.ts'
import { badge } from './badges.ts'
import { footer, mast } from './brand.ts'
import { bevel, box, chevron, panel, print, stripe, P } from './pixel.ts'
import type { View } from './view.ts'
import { area } from './view.ts'
import { updates, newsPages, releaseLabel } from './updates.ts'
import { photoTeams, teamPhoto } from './teamPhoto.ts'

function selected(v:View,choice:CourtChoice){
  const {home,away}=v.prefs
  return previewCourt(choice,teams[home],teams[away])
}

export function courtButton(v:View){
  const c=v.ctx, choice=v.prefs.court, court=selected(v,choice)
  const title=court==='random'?'Random':courts[court].name
  const pad=v.input.device==='pad'
  bevel(c,225,381,204,39)
  box(c,235,390,21,21,P.night)
  print(c,v.input.device==='touch'?'→':pad?'X':'C',245,394,1.75,P.yellow,'center',18,true)
  const label=choice==='home'?'HOME COURT':choice==='away'?'AWAY COURT':'COURT'
  print(c,label,267,386,1.28,P.ice,'left',125,true)
  print(c,title,267,399,1.65,P.white,'left',132,true)
  chevron(c,410,400,1,P.yellow,5)
  area(v,-1,225,381,204,39,'courts')
}

// Share one offscreen surface across the live previews at 24 fps.
function createPreview(){
  const surface=document.createElement('canvas')
  surface.width=640;surface.height=480
  const c=surface.getContext('2d',{alpha:false})!
  const image=c.createImageData(640,480)
  const g=new Pixels(640,480,new Uint32Array(image.data.buffer))
  let last='',frame=-1
  return (id:Court,now:number)=>{
    const tick=Math.floor(now*24/1000)
    if(last!==id || frame!==tick){
      previewPixels(g,id,Math.round(tick*HZ/24))
      c.putImageData(image,0,0)
      last=id;frame=tick
    }
    return surface
  }
}
let preview:ReturnType<typeof createPreview>|undefined

const titles={home:'Home court',away:'Away court',random:'Random'}
// The random option cycles through the real artwork without rolling a match.
export function previewId(v:View):Court{
  const id=selected(v,courtChoices[v.layer.row])
  return id==='random'?courtIds[Math.floor(v.now/1800)%courtIds.length]:id
}

export function courtTour(v:View){
  const {ctx:c}=v, id=previewId(v)
  preview??=createPreview()
  c.drawImage(preview(id,v.now),0,0)
  panel(c,12,425,616,45,P.night)
  const n=courtIds.indexOf(id)+1
  stripe(c,58,431,64,31,P.yellow)
  print(c,n+' / '+courtIds.length,96,440,1.9,P.night,'center',54,true,true)
  print(c,courts[id].name,145,439,2.12,P.white,'left',194,true,true)
  const pad=v.input.device==='pad'
  print(c,v.input.device==='touch'?'SELECT':pad?'A  SELECT':'ENTER  SELECT',357,441,1.5,P.mint,'left',115,true)
  print(c,v.input.device==='touch'?'BACK':pad?'B  BACK':'ESC  BACK',570,441,1.5,P.ice,'right',85)
  chevron(c,41,447,-1,P.yellow,8)
  chevron(c,596,447,1,P.yellow,8)
  area(v,-1,0,0,96,425,'left')
  area(v,-1,0,425,60,55,'left')
  area(v,-1,544,0,96,425,'right')
  area(v,-1,580,425,60,55,'right')
  area(v,-1,60,425,418,55,'ok')
  area(v,-1,478,425,102,55,'back')
}

// Notes and court selection are independent, including after a fullscreen tour.
// Neither changes the venue for the next match.
export function news(v:View){
  const {ctx:c,layer:{row,tab,newsPage=0}}=v
  const id=courtIds[row],venue=courts[id]
  const host=teams.find(t=>t.logo===venue.club)?.name??'Neutral court'
  const count=(i:number,n:number)=>String(i+1).padStart(2,'0')+'/'+n
  c.imageSmoothingEnabled=false
  if(tab===1){
    preview??=createPreview()
    c.drawImage(preview(id,v.now),0,0)
    panel(c,15,410,610,34,P.night)
    stripe(c,57,415,78,24,P.red)
    print(c,count(row,courtIds.length),101,420,1.83,P.white,'center',69,true,true)
    print(c,venue.name,159,419,2.13,P.yellow,'left',217,true,true)
    print(c,host,579,421,1.65,P.ice,'right',195,true)
    chevron(c,41,427,-1,P.yellow,7)
    chevron(c,599,427,1,P.yellow,7)
    area(v,-2,0,0,64,447,'left')
    area(v,-2,64,0,512,447)
    area(v,-2,576,0,64,447,'right')
    footer(v,'← → COURT     ENTER BACK TO NEWS')
    return
  }

  const team=tab===2?photoTeams[newsPage]:undefined,note=updates[newsPage]
  mast(c,team?'TEAM PHOTOS':"WHAT'S NEW")
  print(c,team?releaseLabel:'SINCE V1.7',211,31,1.75,P.ice,'left',155,true,true)
  const y=team?96:102
  panel(c,15,y-19,610,39,P.night)
  stripe(c,19,y-15,94,30,team?.color??P.red)
  if(team){
    badge(c,team,44,y,.72)
    print(c,team.year??team.short,88,y-7,1.9,team.ink,'center',48,true,true)
  }else print(c,'V1.8',71,y-8,2.1,P.white,'center',80,true,true)
  print(c,team?.name??note[0],138,y-9,2.45,P.white,'left',319,true,true)
  print(c,count(newsPage,team?photoTeams.length:newsPages),545,y-7,2,P.yellow,'center',62,true)
  for(const side of [-1,1]){
    const x=545+side*55
    bevel(c,x-18,y-15,36,31)
    chevron(c,x+side*3,y,side,P.yellow,6)
    area(v,-2,x-22,y-20,44,40,side<0?'prev':'next')
  }

  if(team)return teamPhoto(v,newsPage)
  const [,...stories]=note
  preview??=createPreview()
  const shot=preview(id,v.now)
  panel(c,15,130,255,307,P.night)
  box(c,18,133,248,32,P.steel)
  print(c,'DOME CAM',142,142,2,P.white,'center',156,true,true)
  chevron(c,40,149,-1,P.yellow,6)
  chevron(c,244,149,1,P.yellow,6)
  area(v,-2,15,130,52,36,'left')
  area(v,-2,218,130,52,36,'right')
  c.drawImage(shot,303,0,337,222,18,166,248,163)
  box(c,18,329,248,2,P.yellow)
  print(c,venue.name,142,339,2.04,P.white,'center',229,true,true)
  print(c,count(row,courtIds.length),32,367,1.55,P.ice,'left',78,true)
  print(c,'FULL COURT',226,365,1.78,P.mint,'right',119,true,true)
  chevron(c,242,371,1,P.mint,5)
  area(v,-2,15,166,255,224)
  bevel(c,22,392,241,38)
  box(c,31,400,25,22,P.night)
  print(c,v.input.device==='touch'?'→':v.input.device==='pad'?'X':'E',44,405,1.75,P.yellow,'center',18,true)
  print(c,'TEAM PHOTOS',152,404,2.06,P.white,'center',182,true,true)
  area(v,-2,15,390,255,47,'extra')

  stories.forEach(([title,...lines],i)=>{
    const y=130+104*i
    panel(c,278,y,347,99,P.night)
    box(c,281,y+3,340,25,P.steel)
    stripe(c,283,y+3,5,25,P.red,.24)
    print(c,title,300,y+9,2,P.yellow,'left',310,true,true)
    lines.forEach((line,j)=>print(c,line,290,y+37+j*19,1.58,P.white,'left',321))
  })
  footer(v,'↑ ↓ NOTES     ← → COURT     ENTER FULL COURT')
}

export function courtPicker(v:View) {
  const {ctx:c,prefs:p,layer:l}=v
  const choice=courtChoices[l.row],resolved=selected(v,choice)
  const shuffle=resolved==='random'
  const id=previewId(v)
  const venue=courts[id]
  const owner=teams.find(t=>t.logo===venue.club)
  const host=choice==='home'?teams[p.home]:choice==='away'?teams[p.away]:owner
  mast(c,'SELECT COURT')
  panel(c,16,84,208,351,P.night)
  // Keep the three selection modes in a separate band above the venue list.
  const row=Math.floor(270/courtIds.length)
  courtChoices.forEach((key,i)=>{
    const height=i<3?23:row
    const y=i<3?88+i*height:162+(i-3)*height
    const center=y+Math.floor(height/2)
    const focus=l.row===i
    const name=key==='home'||key==='away'||key==='random'?titles[key]:courts[key].name
    if(focus){
      bevel(c,21,y,198,height-1,true)
      chevron(c,30,center,1,P.navy,4)
    }else box(c,21,y,197,height-1,i%2?P.navy:'#102951')
    print(c,name,44,center-6,1.6,focus?P.night:P.white,'left',146,focus,focus)
    if(key===p.court){
      const color=focus?P.night:P.mint
      for(let a=0;a<4;a++)box(c,197+a,center-1+a,2,3,color)
      for(let a=0;a<9;a++)box(c,201+a,center+2-a,2,3,color)
    }
    area(v,i,21,y,198,height-1)
  })
  box(c,24,158,191,2,P.steel)
  panel(c,232,84,392,351,P.night)
  preview??=createPreview()
  c.imageSmoothingEnabled=true
  c.drawImage(preview(id,v.now),236,89,384,288)
  c.imageSmoothingEnabled=false
  box(c,236,376,384,2,P.edge)
  box(c,236,378,384,51,P.navy)
  const x=owner?302:250
  if(owner){
    stripe(c,236,378,50,51,owner.color,.24)
    badge(c,owner,265,403,1.04)
  }
  print(c,shuffle?'Random court':venue.name,x,384,2.55,P.white,'left',604-x,true,true)
  const label=shuffle?'Picked at start':id==='original'?'Neutral court':host?.name
  print(c,label+'   /   '+venue.light,x,409,1.45,P.ice,'left',606-x)
  area(v,-1,232,84,392,351,'view')
  footer(v,'↑ ↓  PREVIEW    ENTER  SELECT    '+(v.input.device==='pad'?'Y':'R')+'  FULL VIEW')
}
