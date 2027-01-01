import { courtIds, courtChoices, courts, previewCourt, quickCourts } from '../courts.ts'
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
  const pool=quickCourts(v.seasons.winterdomeUnlocked)
  return id==='random'?pool[Math.floor(v.now/1800)%pool.length]:id
}

function padlock(c:View['ctx'],x:number,y:number,color:string,k=1){
  box(c,x+3*k,y,6*k,2*k,color)
  for(const dx of [2,8])box(c,x+dx*k,y+2*k,2*k,4*k,color)
  box(c,x,y+5*k,12*k,7*k,color)
  box(c,x+5*k,y+7*k,2*k,3*k,color===P.night?P.yellow:P.night)
}

function lockedBanner(c:View['ctx'],x:number,y:number){
  panel(c,x,y,358,60,P.night,P.yellow)
  padlock(c,x+15,y+18,P.yellow,2)
  print(c,'Winterdome locked',x+54,y+10,2.2,P.yellow,'left',284,true,true)
  print(c,'Win the Grand Finals in Franchise',x+54,y+36,1.52,P.white,'left',291)
}

export function courtTour(v:View){
  const {ctx:c}=v, id=previewId(v)
  preview??=createPreview()
  c.drawImage(preview(id,v.now),0,0)
  const locked=id==='winterdome'&&!v.seasons.winterdomeUnlocked
  if(locked)lockedBanner(c,141,307)
  panel(c,12,425,616,45,P.night)
  const n=courtIds.indexOf(id)+1
  stripe(c,58,431,64,31,P.yellow)
  print(c,n+' / '+courtIds.length,96,440,1.9,P.night,'center',54,true,true)
  print(c,courts[id].name,145,439,2.12,P.white,'left',194,true,true)
  const pad=v.input.device==='pad'
  if(locked)print(c,'LOCKED',357,441,1.5,P.yellow,'left',115,true)
  else print(c,v.input.device==='touch'?'SELECT':pad?'A  SELECT':'ENTER  SELECT',357,441,1.5,P.mint,'left',115,true)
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
  // Round the boundaries once so the last hit target ends at the panel edge.
  const edge=(i:number)=>162+Math.round((i-3)*270/courtIds.length)
  courtChoices.forEach((key,i)=>{
    const y=i<3?88+i*23:edge(i)
    const height=i<3?23:edge(i+1)-y
    const center=y+Math.floor(height/2)
    const focus=l.row===i
    const name=key==='home'||key==='away'||key==='random'?titles[key]:courts[key].name
    if(focus){
      bevel(c,21,y,198,height-1,true)
      chevron(c,30,center,1,P.navy,4)
    }else box(c,21,y,197,height-1,i%2?P.navy:'#102951')
    print(c,name,44,center-6,1.6,focus?P.night:P.white,'left',146,focus,focus)
    if(key==='winterdome'&&!v.seasons.winterdomeUnlocked){
      padlock(c,197,center-6,focus?P.night:P.yellow)
    }else if(key===p.court){
      const color=focus?P.night:P.mint
      for(let a=0;a<4;a++)box(c,197+a,center-1+a,2,3,color)
      for(let a=0;a<9;a++)box(c,201+a,center+2-a,2,3,color)
    }
    area(v,i,21,y,198,height)
  })
  box(c,24,158,191,2,P.steel)
  panel(c,232,84,392,351,P.night)
  preview??=createPreview()
  c.imageSmoothingEnabled=true
  c.drawImage(preview(id,v.now),236,89,384,288)
  c.imageSmoothingEnabled=false
  const locked=id==='winterdome'&&!v.seasons.winterdomeUnlocked
  if(locked)lockedBanner(c,249,301)
  box(c,236,376,384,2,P.edge)
  box(c,236,378,384,51,P.navy)
  const x=302
  stripe(c,236,378,50,51,owner?.color??P.red,.24)
  if(owner)badge(c,owner,265,403,1.04)
  else print(c,'NDL',264,395,2.15,P.white,'center',40,true,true)
  print(c,shuffle?'Random court':venue.name,x,384,2.55,P.white,'left',604-x,true,true)
  const label=shuffle?'Picked at start':host?.name??'Neutral venue'
  print(c,label+'   /   '+venue.light,x,409,1.45,P.ice,'left',606-x)
  area(v,-1,232,84,392,351,'view')
  footer(v,'↑ ↓  PREVIEW    '+(locked?'':'ENTER  SELECT    ')+(v.input.device==='pad'?'Y':'R')+'  FULL VIEW')
}
