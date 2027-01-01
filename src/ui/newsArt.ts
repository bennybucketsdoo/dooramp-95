import { Pixels } from '../art/pixels.ts'
import { previewPixels } from '../art/scene.ts'
import { drawWinterShow } from '../art/winterShow.ts'
import { playerAt, teams } from '../fixture.ts'
import { shotWindow } from '../game/shooting.ts'
import { COURT } from '../preset.ts'
import { badge } from './badges.ts'
import { wordmark } from './brand.ts'
import { sportsPicture, type SportPicture } from './newsSports.ts'
import { jersey } from './onlineHome.ts'
import { portraitStage } from './opening.ts'
import { P, bevel, box, chevron, panel, print, shadow, stripe, type Ctx } from './pixel.ts'
import { drawMeterArc } from './shotMeter.ts'
import { celebrationFrame, showcase } from './showcase.ts'
import type { StoryTitle } from './updates.ts'

// Render a small original game graphic once per story. No room, player input,
// saved settings or current match is needed to browse these pictures offline.
const pictures=new Map<StoryTitle,HTMLCanvasElement>()
export function picture(title:StoryTitle,cover:HTMLImageElement){
  const cached=pictures.get(title)
  if(cached)return cached
  const canvas=document.createElement('canvas')
  canvas.width=160;canvas.height=90
  const c=canvas.getContext('2d')!
  c.imageSmoothingEnabled=false
  const paint=illustrations[title]
  if(typeof paint==='string')sportsPicture(c,paint)
  else{
    box(c,0,0,160,90,P.navy)
    for(let i=-2;i<6;i++)stripe(c,i*34,0,16,90,'#12305b',.62)
    paint(c,cover)
  }
  if(title!=="New Year's cover"||cover.naturalWidth)pictures.set(title,canvas)
  return canvas
}

function label(c:Ctx,text:string,x:number,y:number,w:number,color=P.yellow){
  stripe(c,x-w/2-3,y,w,21,color,.28)
  print(c,text,x,y+5,1.58,P.night,'center',w-8,true,true)
}
function keys(c:Ctx,x:number,y:number,key:string,w=29,selected=false){
  bevel(c,x,y,w,29,selected)
  print(c,key,x+(w>>1),y+7,1.8,selected?P.night:P.white,'center',w-7,true)
}
function choices(c:Ctx,a:string,b:string,active=0){
  for(const [i,text] of [a,b].entries()){
    const y=11+i*36,sel=i===active
    bevel(c,10,y,140,32,sel)
    if(sel)chevron(c,17,y+15,1,P.night,4)
    print(c,text,81,y+10,1.7,sel?P.night:P.white,'center',111,true,true)
  }
}

let portrait:ReturnType<typeof portraitStage>|undefined
function player(c:Ctx,id:number,x:number,top=10){
  portrait??=portraitStage(true)
  const p=playerAt(id,0,0),sign=x<80?-1:1
  const sprite=portrait(p,teams[p.team],330,sign,false)
  c.drawImage(sprite,30,18,68,90,x-34,top,68,90)
}
function signal(c:Ctx,x:number,y:number){
  for(let n=0;n<3;n++){
    const w=3+n*7
    for(let j=-w;j<=w;j++)box(c,x+j,y-n*7+Math.round(j*j/(3*w)),2,4,P.mint)
  }
}
function winterPicture(c:Ctx,show:boolean){
  const scene=document.createElement('canvas')
  scene.width=640;scene.height=480
  const ctx=scene.getContext('2d',{alpha:false})!,data=ctx.createImageData(640,480)
  const g=new Pixels(640,480,new Uint32Array(data.data.buffer))
  if(show)drawWinterShow(g,938)
  else previewPixels(g,'winterdome',120)
  ctx.putImageData(data,0,0)
  c.save()
  c.imageSmoothingEnabled=true
  c.drawImage(scene,0,show?44:0,640,360,0,0,160,90)
  c.restore()
}
function devices(c:Ctx){
  panel(c,6,13,96,62,P.black,P.ice)
  const scene=document.createElement('canvas')
  scene.width=160;scene.height=90
  sportsPicture(scene.getContext('2d')!,'switch')
  c.drawImage(scene,10,17,87,51)
  box(c,47,74,15,5,P.muted)
  box(c,29,79,51,4,P.ice)
  panel(c,113,31,36,55,P.black,P.ice)
  c.drawImage(scene,52,4,56,82,117,36,27,40)
  box(c,127,79,7,2,P.white)
  signal(c,129,20)
}

// Fit the on-court meter, including its point label, inside the picture.
function timing(c:Ctx,hold:boolean){
  c.save()
  c.translate(0,3)
  c.scale(1,.88)
  for(const points of [1,2,3] as const){
    const window=shotWindow(points,{x:0,y:COURT.goalY-5})
    drawMeterArc(c,{x:hold?29:20+(points-1)*53,y:6,side:1},points,hold?0:4,window,false)
    if(hold)break
  }
  c.restore()
}
function timer(c:Ctx,caption:string,value:string){
  panel(c,12,8,136,75,P.black,P.edge)
  label(c,caption,80,12,108)
  print(c,value,80,43,4.1,'#ff6947','center',119,true,false,2)
}
function bars(c:Ctx){
  for(let i=0;i<3;i++){
    const y=17+i*22
    box(c,13,y,134,11,P.black)
    box(c,16,y+3,128,5,P.steel)
    const length=[78,35,98][i],col=[P.mint,P.cyan,P.yellow][i]
    box(c,16,y+3,length,5,col)
    box(c,12+length,y-3,9,17,P.white)
  }
}
function gamepad(c:Ctx){
  for(const x of [21,105]){
    box(c,x,23,34,49,P.ice)
    box(c,x+6,18,22,58,P.ice)
    box(c,x-5,31,43,34,P.ice)
    box(c,x+1,14,27,6,P.muted)
  }
  box(c,35,23,90,36,P.ice)
  box(c,26,37,26,9,P.navy)
  box(c,35,28,9,27,P.navy)
  for(const x of [62,80])box(c,x,43,12,5,P.steel)
  const buttons=[P.yellow,P.red,P.mint,P.blue]
  buttons.forEach((color,i)=>{
    const x=116+[0,12,0,-12][i],y=34+[-12,0,12,0][i]+7
    box(c,x-2,y,15,11,P.navy)
    box(c,x,y-2,11,15,P.navy)
    print(c,'YBAX'[i],x+5,y+1,1.2,color,'center')
  })
}
function retired(c:Ctx){
  stripe(c,17,7,12,76,P.black,1.5)
  stripe(c,19,7,8,76,P.red,1.5)
}

type Illustration=SportPicture|((c:Ctx,cover:HTMLImageElement)=>void)
const illustrations:Record<StoryTitle,Illustration>={
  'Skip the intro':c=>{
    wordmark(c,24,4,111)
    label(c,'SKIP',77,61,90)
    chevron(c,99,71,1,P.night,5)
    chevron(c,107,71,1,P.night,5)
  },
  'Pick your inbound spot':c=>{
    // Keep the player's feet and the movement arrows outside the rim.
    box(c,0,0,160,90,'#286347')
    for(const x of [36,60,100,124])box(c,x,33,3,22,P.muted)
    for(const [rx,ry,cy,col] of [[55,22,32,P.black],[56,22,27,P.ice],
      [54,21,27,P.blue],[49,18,27,P.night]] as const){
      for(let y=-ry;y<=ry;y++){
        const half=Math.round(rx*Math.sqrt(1-(y/ry)**2))
        box(c,80-half,cy+y,2*half+1,1,col)
      }
    }
    for(const dir of [-1,1]){
      for(let step=0;step<5;step++){
        box(c,78+dir*(19+step*9),73-step*step,5,3,P.yellow)
      }
      chevron(c,80+dir*62,51,dir,P.yellow,6)
      keys(c,68+dir*52,60,dir<0?'A':'D',24)
    }
    const sprite=portraitStage()(playerAt(0,0,0),teams[0],330,1,false)
    c.drawImage(sprite,40,0,80,104)
  },
  'Move your forwarding line':c=>{
    sportsPicture(c,'pop')
    for(const [x,arrow] of [[6,'↓'],[125,'↑']] as const){
      keys(c,x,20,'E',29,true)
      shadow(c,arrow,x+14,52,2.5,P.white,'center')
    }
  },
  'A stadium for the Finals':c=>winterPicture(c,false),
  'Halftime show':c=>winterPicture(c,true),
  'Franchise settings':c=>{
    panel(c,4,4,152,82,P.night,P.edge)
    for(const [i,[title,value]] of [['CPU','PRO'],['QTR','2:00'],['OT','1:00']].entries()){
      const y=8+i*25,focus=i===1
      if(focus)bevel(c,8,y,144,24,true)
      print(c,title,16,y+6,1.6,focus?P.night:P.white)
      print(c,value,106,y+6,1.6,focus?P.night:P.ice,'center',61,true)
      for(const d of [-1,1])chevron(c,106+d*36,y+11,d,focus?P.night:P.yellow,4)
    }
  },
  'Play on separate devices':devices,
  'Versus and Co-op':c=>{
    box(c,0,0,160,90,teams[1].color)
    stripe(c,-37,0,100,90,teams[0].color)
    stripe(c,58,0,12,90,P.white)
    stripe(c,61,0,6,90,P.red)
    player(c,0,36,7);player(c,2,124,7)
    stripe(c,49,28,49,34,P.night)
    shadow(c,'VS',79,36,2.65,P.white,'center',42,true,true)
  },
  '2 vs 2':c=>{
    for(let i=0;i<4;i++)jersey(c,20+i*40,35,i)
    box(c,79,31,2,52,P.edge)
    label(c,'HOME',40,6,61)
    label(c,'AWAY',120,6,61,P.cyan)
  },
  'Host Game':c=>{
    sportsPicture(c,'bounce')
    label(c,'+ HOST GAME',80,65,129)
  },
  'Invite a friend':c=>{
    panel(c,9,12,142,66,P.night,P.edge)
    label(c,'ROOM CODE',80,7,104)
    print(c,'A2BK7F',80,41,2.9,P.yellow,'center',131,true,false,3)
  },
  'Join Room':c=>{
    panel(c,9,15,142,30,P.night,P.cyan)
    print(c,'A2B',78,22,2,P.white,'right',72,true,false,3)
    box(c,83,20,2,18,P.white)
    for(let n=0;n<3;n++)box(c,89+15*n,35,10,2,P.muted)
    label(c,'JOIN ROOM',80,55,114)
  },
  'Pick your position':c=>{
    jersey(c,32,23,0);jersey(c,128,23,1)
    print(c,'← →',80,35,2.3,P.white,'center')
    box(c,111,74,34,3,P.mint)
  },
  'Match Settings':c=>{
    for(const [i,title] of ['QTR','OT'].entries()){
      panel(c,9,10+i*36,142,32,P.night)
      print(c,title,19,19+36*i,1.8,P.ice)
      print(c,i?'1:00':'2:00',137,19+36*i,1.9,P.yellow,'right')
    }
  },
  'Ready Up':c=>{
    for(let i=0;i<4;i++)box(c,11+i*35,57,32,12,P.mint)
    label(c,'4/4 READY',80,18,113,P.mint)
  },
  'Game Plan':c=>{
    panel(c,8,6,144,78,'#154c48','#62b9a1')
    for(let n=0;n<14;n++){
      box(c,41+5*n,50+n,3,2,P.white)
      box(c,41+5*n,46-n*2,3,2,P.white)
    }
    print(c,'O',25,40,2.3,P.yellow)
    print(c,'O',114,59,2.3,P.yellow)
    print(c,'X',67,58,1.8,P.mint)
    print(c,'X',45,16,1.8,P.mint)
    chevron(c,107,20,1,P.white,6)
  },
  'One timeout per team':c=>timer(c,'TIMEOUT','0:30'),
  'Send in a sub':c=>{
    player(c,0,37);player(c,1,126)
    print(c,'→',80,31,3,P.mint,'center')
    print(c,'←',80,53,3,'#ff665e','center')
  },
  'My Settings':bars,
  'Ping bars':c=>{
    for(let i=0;i<3;i++)box(c,18+i*15,56-i*17,11,14+i*17,P.mint)
    print(c,'32',108,22,3.1,P.white,'center',66,true)
    print(c,'MS',108,53,1.8,P.mint,'center')
  },
  'Fewer name tags':c=>{
    player(c,0,45,31);player(c,1,118,28)
    panel(c,7,5,76,24,P.night)
    print(c,'P1 ADAM',45,10,1.45,P.yellow,'center')
    box(c,10,22,59,3,P.mint)
  },
  'Host changes':c=>{
    jersey(c,29,33,0);jersey(c,132,33,1)
    print(c,'→',81,34,3.2,P.mint,'center')
    label(c,'HOST',128,5,53,P.mint)
  },
  'Rejoin Game':c=>{
    jersey(c,29,22,-1);jersey(c,131,22,0)
    print(c,'→',81,32,3.2,P.mint,'center')
  },
  'Automatic connections':c=>{
    badge(c,teams[0],32,50,1.1);badge(c,teams[1],128,50,1.1)
    signal(c,80,38)
    for(let j=0;j<5;j++)box(c,61+j*9,52,5,4,P.mint)
  },
  'Your online menu':c=>choices(c,'RESUME','MY SETTINGS',1),
  '12 seconds':c=>timer(c,'OPENING','0:12'),
  'Play again':c=>{
    badge(c,teams[0],39,28,1.15);badge(c,teams[1],121,28,1.15)
    print(c,'VS',80,22,1.65,P.white,'center',26,true,true)
    label(c,'REMATCH',80,60,104,P.mint)
  },
  'Solo or CPU vs CPU':c=>choices(c,'SOLO','CPU VS CPU'),
  'Keyboard and mouse':c=>{
    for(const [i,key] of [...'ASD'].entries())keys(c,7+30*i,46,key)
    keys(c,37,15,'W',29,true)
    panel(c,110,16,35,58,P.muted)
    box(c,114,21,11,17,P.yellow)
    box(c,128,21,11,17,P.steel)
    box(c,114,42,25,3,P.navy)
  },
  'Gamepad and touch':gamepad,
  'Always bouncing':'bounce',
  'Hands ready':'catch',
  'No switch button':'switch',
  'Knee pop':'pop',
  'Make it live':'live',
  'Steal or block':'defense',
  'Hold and release':'meter',
  'Distance matters':c=>timing(c,false),
  'Opening and free throws':'free',
  'Hand shot':'hand',
  'Rack the net':'rack',
  'Alley-oop rack':'alley',
  'Self header':'header',
  'Spens':'spens',
  'Ground kick for three':'kick',
  'Old pass finishes':c=>{
    jersey(c,27,23,0);jersey(c,133,23,1)
    print(c,'PASS',80,14,1.65,P.ice,'center')
    print(c,'+',80,34,1.8,P.white,'center')
    print(c,'HEADER',80,54,1.65,P.yellow,'center')
    retired(c)
  },
  'Extra moves':c=>{
    keys(c,14,32,'SHIFT',73)
    print(c,'+',101,39,1.8,P.ice,'center')
    keys(c,116,32,'Q')
    retired(c)
  },
  'Control options':c=>{bars(c);retired(c)},
  '14 lessons':c=>{
    for(let j=0;j<14;j++){
      const x=12+(j%7)*20,y=39+Math.floor(j/7)*21
      box(c,x,y,15,15,j<7?P.mint:j===7?P.yellow:P.edge)
    }
    label(c,'PRACTICE',80,6,109)
  },
  'Timing Help':c=>{
    timing(c,true)
    for(const x of [85,107])box(c,x,16,12,33,P.mint)
    print(c,'RELEASE',102,62,1.75,P.white,'center')
  },
  'Full Possession':'combo',
  '12 team celebrations':c=>{
    const sharks=showcase.findIndex(s=>s.kind==='chomp')
    c.drawImage(celebrationFrame(sharks,74),128,167,272,153,0,0,160,90)
  },
  'Dome and trampoline':'dome',
  "New Year's cover":(c,cover)=>{
    if(cover.naturalWidth){
      c.imageSmoothingEnabled=true
      c.drawImage(cover,0,0,160,120)
    }
    wordmark(c,5,4,74)
  },
}
