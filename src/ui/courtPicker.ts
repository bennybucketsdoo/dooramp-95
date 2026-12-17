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
  print(c,pad?'X':'C',245,394,1.75,P.yellow,'center',18,true)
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
  print(c,pad?'A  SELECT':'ENTER  SELECT',357,441,1.5,P.mint,'left',115,true)
  print(c,pad?'B  BACK':'ESC  BACK',570,441,1.5,P.ice,'right',85)
  chevron(c,41,447,-1,P.yellow,8)
  chevron(c,596,447,1,P.yellow,8)
  area(v,-1,0,0,96,425,'left')
  area(v,-1,0,425,60,55,'left')
  area(v,-1,544,0,96,425,'right')
  area(v,-1,580,425,60,55,'right')
  area(v,-1,60,425,418,55,'ok')
  area(v,-1,478,425,102,55,'back')
}
const stories=[
  ['CLEAR COURTS','The entire dome sits','on one surface at','all 15 venues.'],
  ['QUICK RECOVERY','Players chase loose','passes and rebounds','off the wall sooner.'],
  ['LATE DECISIONS','Down two, the CPU can','try a tying kick when','the lob is covered.'],
] as const

// This is a read-only tour. Toggling the view never changes the selected
// match court or moves the cursor in the normal court picker.
export function news(v:View){
  const {ctx:c,layer:{row,tab}}=v
  const id=courtIds[row],venue=courts[id]
  const host=teams.find(t=>t.logo===venue.club)
  preview??=createPreview()
  const shot=preview(id,v.now)
  c.imageSmoothingEnabled=false
  if(tab){
    c.drawImage(shot,0,0)
    panel(c,15,410,610,34,P.night)
    stripe(c,57,415,78,24,P.red)
    print(c,'BETA 1',101,420,1.83,P.white,'center',69,true,true)
    print(c,venue.name,159,419,2.13,P.yellow,'left',217,true,true)
    print(c,host?.name??'Neutral court',579,421,1.65,P.ice,'right',195,true)
  }else{
    mast(c,"WHAT'S NEW")
    panel(c,15,87,383,349,P.night)
    box(c,18,89,377,32,P.steel)
    stripe(c,20,89,100,32,P.red)
    print(c,'BETA 1',76,97,2.2,P.white,'center',77,true,true)
    print(c,'DOME CAM',149,98,1.9,P.white,'left',140,true,true)
    print(c,String(row+1).padStart(2,'0')+' / '+courtIds.length,333,98,1.75,P.yellow,'center',72,true)
    c.drawImage(shot,340,0,300,202,18,122,377,254)
    box(c,18,376,377,2,P.yellow)
    if(host)badge(c,host,51,406,1.02)
    else print(c,'NDL',51,398,2,P.white,'center',44,true,true)
    print(c,venue.name,88,386,2.2,P.white,'left',292,true,true)
    print(c,host?.name??'Neutral court',88,411,1.62,P.ice,'left',293,true)
    for(const [i,[title,...lines]] of stories.entries()){
      const y=87+118*i
      panel(c,409,y,216,113,P.night)
      box(c,412,y+3,210,29,P.steel)
      stripe(c,414,y+3,5,29,P.red,.24)
      print(c,title,431,y+10,1.95,P.yellow,'left',179,true,true)
      lines.forEach((line,j)=>print(c,line,422,y+42+j*21,1.62,P.white,'left',191))
    }
  }
  area(v,-2,64,tab?0:122,tab?512:280,tab?447:310)
  for(const side of [-1,1]){
    const x=tab?320+side*282:333+side*49
    const y=tab?427:105
    chevron(c,x,y,side,P.yellow,6)
    area(v,-2,x-21,y-16,42,32,side<0?'left':'right')
    area(v,-2,side<0?0:tab?576:344,tab?0:122,64,tab?410:254,side<0?'left':'right')
  }
  footer(v,'← → COURT     ENTER '+(tab?'BACK TO NEWS':'FULL COURT'))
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
