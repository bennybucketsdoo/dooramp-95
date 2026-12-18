import { Pixels, colors, point as p, tint, clamp, lerp } from './pixels.ts'
import type { Color, Pt } from './pixels.ts'
import { reaction } from './crowd.ts'
import type { CrowdState } from '../game/atmosphere.ts'

const navy=colors('10142b 102340 183763 264d76 497ba5 86a7be')
const coat=colors('0c2142 113c79 16519c 2074c8 469be4 91dcfa')
const white=colors('445779 739ab7 b5d3df d4eff5 fffce9')
const skin=colors('5c2825 994226 bf6736 e48b50 ffb774 ffd896')
const wool=colors('872331 b83d21 e6601e ff9025 ffcb4f')
const red=colors('551932 8d2030 b92c33 ed4139 ff7958')
const soda=colors('052920 086436 099d35 57c622 a7ed20 dffa62')
const ink=navy[0]
const fanX=611,fanY=293

export function sideline(g:Pixels){
  // Packed snow and contact shadows, shared by the tour and live court.
  g.oval(fanX+1,fanY,23,5,white[2])
  g.oval(570,255,23,5,white[2])
  g.oval(566,254,21,4,white[1])
  const left=544,at=(x:number,y:number)=>p(left+x,235+y)
  g.poly([at(0,3),at(8,-2),at(36,-2),at(36,16),at(29,21),at(1,21)],ink)
  g.rect(left+2,242,26,12,red[3])
  g.rect(left+3,242,2,11,red[4]);g.rect(left+26,242,2,12,red[2])
  g.poly([at(29,5),at(35,1),at(35,15),at(29,19)],red[1])
  g.poly([at(1,3),at(8,-1),at(35,-1),at(28,4)],white[4])
  g.rect(left+1,238,28,4,white[2]);g.rect(left+2,238,27,2,white[4])
  g.line(at(29,4),at(35,0),white[1],3)
  g.rect(left+12,240,6,5,ink);g.rect(left+13,240,4,4,white[1])
  g.rect(left+13,241,4,1,white[4]);g.rect(left+3,253,25,1,red[1])
  g.line(at(31,8),at(34,6),ink,4);g.line(at(31,7),at(34,5),white[2],2)
  g.oval(left+5,255,8,1,white[3])
}

function sleeve(g:Pixels,a:Pt,b:Pt,pal:Color[],w:number){
  g.line(a,b,ink,w+2)
  g.line(a,b,pal[2],w)
  g.line(p(a.x-1,a.y-1),p(b.x-1,b.y-1),pal[3],w-3)
}

// Draw in can-local coordinates. Its silver rim stays at the lower lip
// through the wrist rotation, with the foreground fingers wrapped around it.
function dew(g:Pixels,rim:Pt,tilt:number){
  const co=Math.cos(tilt),si=Math.sin(tilt)
  const at=(u:number,v:number)=>p(rim.x+co*u-si*v,rim.y+co*v+si*u)
  const stripe=(v:number,col:Color,w=5)=>g.line(at(-w,v),at(w,v),col,2)
  g.poly([at(-6,0),at(6,0),at(6,16),at(-6,16)],ink)
  for(let i=0;i<=15;i++)stripe(i,i===0||i===15?white[2]:soda[2])
  g.line(at(-4,1),at(-4,13),soda[4],2)
  g.line(at(4,1),at(4,14),soda[1],2)
  g.poly([at(-5,8),at(4,1),at(0,9),at(-4,14)],soda[5])
  // Short columns keep the red lettering legible as the can rotates.
  const word=[0b1100111010001,0b1010100010001,0b1010111010101,0b1010100010101,0b1100111001010]
  for(let x=0;x<13;x++){
    const y=6-Math.floor(x/5)
    g.line(at(x-6,y-1),at(x-6,y+5),white[4],1)
  }
  for(let x=0;x<13;x++)for(let y=0;y<5;y++)if(word[y]&(1<<(12-x))){
    const q=at(x-6,y+6-Math.floor(x/5))
    g.put(q.x,q.y,red[2])
  }
  g.line(at(-4,0),at(4,0),white[4]);g.line(at(-4,15),at(4,15),white[3])
  g.line(at(-3,0),at(-1,0),ink,1)
  g.line(at(4,10),at(4,13),skin[0],5)
  g.line(at(3,10),at(4,13),skin[4],4)
  g.line(at(1,12),at(4,12),skin[2])
}

function smooth(x:number){
  const v=clamp(x)
  return v*v*(3-2*v)
}

export function summitFan(g:Pixels,tick:number,cheer=0,state?:CrowdState){
  const response=state&&reaction(state,0,4)
  const watch=response?.watch??0
  const gasp=Math.max(response?.gasp??0,response?.shock??0)
  const fist=Math.max(response?.wave??0,response?.applause??0)
  if(response)cheer=Math.max(cheer*(1-gasp),response.power)
  // Take a sip every six seconds. First lift the can, then tip it back.
  const phase=(tick+92)%720
  const pause=1-Math.max(watch,gasp,fist)
  const lift=smooth(phase/76)*smooth((300-phase)/75)*pause
  const sipTip=smooth((phase-67)/41)*smooth((227-phase)/45)*pause
  // A home score interrupts even a mid-sip. On a three he pumps the
  // can above his hat. Keep the rim below the dome and its shadow.
  const toast=smooth(cheer/.65)
  const pump=smooth((cheer-.55)/.45)*(.5+.5*Math.sin(tick*.098))
  const tip=sipTip*(1-toast)
  const swallow=tip*Math.sin(tick*.15)
  const tilt=(lift*.57+sipTip*(1.22+.08*swallow))*(1-smooth(toast/.9))
  const breath=Math.sin(tick*.033)
  const at=(x:number,y:number)=>p(fanX+x,fanY+y)
  g.filterOval(fanX+5,fanY,20,4,col=>tint(col,navy[3],.49))
  for(const dir of [-1,1]){
    const ankle=dir*8
    sleeve(g,at(dir*5,-34),at(ankle,-5),navy,8)
    g.line(at(ankle-3,-6),at(ankle+3,-6),white[1],2)
    g.line(at(ankle-6,-2),at(ankle+4,-2),ink,5)
    g.line(at(ankle-5,-3),at(ankle+3,-3),skin[1],3)
    g.line(at(ankle-4,-4),at(ankle-2,-4),wool[3])
  }
  // Down jacket, contrast yoke, zip and a hand tucked in the far pocket.
  const shoulderY=-54+breath*.6
  // Break the sip for a shot. The free hand goes to the hat for a
  // near miss, or punches the air on a save or go-ahead score.
  const raise=Math.max(fist,gasp)
  const farElbow=at(14+6*raise,-40-14*raise)
  const glove=at(4+15*fist+3*gasp,-35-35*fist-32*gasp)
  sleeve(g,at(6,shoulderY+3),farElbow,coat,7)
  g.oval(farElbow.x,farElbow.y,4,5,ink)
  g.oval(farElbow.x,farElbow.y,3,4,coat[2])
  sleeve(g,farElbow,glove,coat,7)
  if(raise>.2){
    g.oval(glove.x,glove.y,5,5,ink)
    g.oval(glove.x,glove.y,4,4,wool[2])
    g.oval(glove.x-1,glove.y-2,2,1,wool[4])
  }
  g.poly([at(-11,-56),at(4,-59),at(12,-53),at(10,-31),at(-12,-31)],ink)
  g.poly([at(-10,-55),at(3,-57),at(10,-52),at(9,-33),at(-11,-33)],coat[2])
  for(let i=0;i<3;i++){
    const y=-46+i*5
    g.oval(fanX-1,fanY+y,10,3,coat[3])
    g.line(at(-10,y+2),at(7,y+2),coat[1])
    g.line(at(-8,y-1),at(1,y-1),coat[4])
  }
  g.line(at(-7,-51),at(-7,-33),navy[0])
  g.line(at(-9,-52),at(8,-51),white[3],3)
  g.line(at(6,-38),at(3,-35),navy[1],2)
  // A warm knit cap and beard, in profile toward the trampoline.
  const head=at(-4+tip*1.6+toast*2-watch*4+gasp*3,shoulderY-9-tip*2+toast-watch)
  const face=(x:number,y:number)=>p(head.x+x,head.y+y+tip*x*.19)
  g.oval(head.x,head.y,8,9,ink)
  g.oval(head.x-1,head.y,7,8,skin[3])
  g.line(face(-5,-2),face(-8,1),skin[4],3)
  g.line(face(-8,2),face(-6,2),skin[1])
  g.line(face(-6,-2),face(-4,-2),ink)
  g.line(face(-5,-1),face(-4,-1),ink)
  g.line(face(4,-2),face(4,4),skin[0],5)
  g.oval(head.x+3,head.y,2,2,skin[4])
  g.line(face(3,4),face(-4,7),ink,5)
  g.line(face(3,4),face(-4,6),skin[0],3)
  g.line(face(-7,4),face(-4,4),skin[0],2)
  g.line(face(-6,5),face(-4,5),skin[5])
  if(toast>.7){
    g.line(face(-6,4),face(-3,3),ink,3)
    g.line(face(-7,3),face(-3,2),white[4])
  }
  const crown=face(1,-8)
  g.oval(crown.x,crown.y,9,7,ink);g.oval(crown.x,crown.y,8,6,wool[2])
  g.line(face(-7,-7),face(7,-7),wool[4],2)
  g.line(face(-8,-5),face(8,-5),ink,4)
  g.line(face(-8,-5),face(8,-5),wool[3],2)
  g.line(face(-7,-8),face(-3,-11),wool[4],2)
  const lips=face(-7,4)
  const sip=lerp(at(-19-5*watch,-51+.7*breath+9*watch+6*gasp),lips,lift)
  const rim=lerp(sip,at(-26+2*pump,-81-3*pump),toast)
  // Swing clear of the face as the can rotates upright.
  rim.x-=5*Math.sin(toast*Math.PI)
  const wrist=p(rim.x+4*Math.cos(tilt)-11*Math.sin(tilt),rim.y+11*Math.cos(tilt)+4*Math.sin(tilt))
  const elbow=lerp(at(4-16*lift,-38-6*lift-7*tip+swallow),at(-17,-54-2*pump),toast)
  const shoulder=at(6-4*toast,shoulderY+2)
  sleeve(g,shoulder,elbow,coat,9)
  g.line(lerp(shoulder,elbow,.22),lerp(shoulder,elbow,.37),white[2],9)
  sleeve(g,elbow,wrist,coat,8)
  g.oval(wrist.x,wrist.y,4,4,navy[1])
  dew(g,rim,tilt)
  if(pump>.24){
    const x=rim.x-9,y=rim.y+4
    const r=1+Math.round(pump*3)
    g.oval(x,y,2,2,wool[1])
    g.rect(x-r,y,2*r+1,1,wool[3])
    g.rect(x,y-r,1,2*r+1,wool[3])
    g.oval(x,y,1,1,white[4])
  }
}
