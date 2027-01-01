import type { CrowdState } from '../game/atmosphere.ts'
import { c, clamp, colors, point as p, random, tau, tint, type Color, Pixels } from './pixels.ts'
import { field } from './yard.ts'

const CX=278,CY=321,rx=193,ry=113

const midnight=c('080f28'),white=c('f5ffff')
const ice=colors('0b183f 122657 1b4080 1d63a1 238cc7 42c5ed 9aecff dafcff')
const gold=colors('522848 9d4335 d46e26 f7ab26 ffd74b fff5a2')
const floor=colors('0e2245 102f57 183b67 1a4976 1e5480 22618c 2e709c 3f82a6 5493b3 6aa5c1 83b4c7 97bfd0 aacee0 cbe7f2')

// Squared-off oval. The far and near rims meet at the two side gates.
const axis=303,edge=284,centre=320
const arcHeight=(x:number)=>clamp(1-Math.abs((x-axis)/edge)**2.4)**(1/2.4)
const wall=(x:number)=>Math.round(centre-139*arcHeight(x))
const lip=(x:number)=>Math.round(centre+132*arcHeight(x))
const tier=(x:number)=>Math.round(82+76*(Math.abs(x-axis)/328)**2.32)
const roof=(x:number)=>Math.round(26+40*((x-axis)/320)**2)

function glow(g:Pixels,x:number,y:number,r:number,h:number,col:Color,a:number){
  g.filterOval(x,y,r,h,(base,i,j)=>{
    const light=clamp(1-((i-x)/r)**2-((j-y)/h)**2)
    return tint(base,col,a*light**3)
  })
}

// The gold and white ring is paint under the frost. Cold reflections from
// the two lighting banks break up over the scratches on the near sideline.
function rink(g:Pixels){
  const noise=field(24125),rand=random(1271)
  for(let y=80;y<g.h;y++)for(let x=0;x<g.w;x++){
    const dx=(x-CX)/rx,dy=(y-CY)/ry,r=Math.hypot(dx,dy)
    const m=noise(x/55,y/22),n=noise(x/6,y/2),fuzz=noise(x/19,y/3)
    const shade=clamp((y-wall(x))/31)
    const bank=Math.max(0,1-Math.abs(x-88-y*.12)/62,1-Math.abs(x-375+y*.09)/54)
    const paint=clamp((r-1.06)*20)
    let value=7.1+(.8-dx*dx*.54)+m*1.6+n*1.1+(rand()-.5)*.8
    value+=shade*2.5-2.6-paint*3.2+bank*(2.2+fuzz*3.5)
    value-=r>1&&r<1.055?3:0
    value+=r<.75?-3:0
    const base=floor[clamp(Math.floor(value),0,floor.length-1)]
    g.a[y*g.w+x]=r>.984&&r<.996?tint(base,white,.76+n*.24):
      r>1.01&&r<1.023?tint(base,gold[4],.91+n*.18):
      r>1.051&&r<1.062?tint(base,ice[6],.63+n*.24):base
  }
  for(let i=0;i<64;i++){
    const a=tau*i/64,mark=(r:number)=>p(CX+rx*Math.cos(a)*r,CY+ry*Math.sin(a)*r)
    g.line(mark(1.037),mark(1.048),i%4?ice[5]:gold[4],i%4?1:3)
  }
  for(const [x,y,r] of [[45,389,35],[20,418,12],[88,419,14],[558,342,27],[546,292,15],[593,312,10],
    [424,411,11],[468,420,29],[386,435,7],[340,462,19],[267,451,7],[183,429,13],[134,462,29]]){
    flake(g,x,y,r,floor[8],.62,2)
    flake(g,x,y,r*.74,ice[6],.62)
    g.arc(x,y,r*.35,r*.21,ice[6])
  }
  for(let i=0;i<500;i++){
    const x=rand()*g.w,y=rand()*370+110,length=rand()*44
    const slope=(rand()-.5)*.48
    for(let j=0;j<length;j++){
      const t=Math.round(y+slope*j)*g.w+Math.floor(x+j)
      if(t>=g.a.length||x+j>639)break
      g.a[t]=tint(g.a[t],i%3?white:ice[0],rand()*.12)
    }
  }
  // Low piles of ploughed snow and broken ice at the edges of the floor.
  for(let i=0;i<140;i++){
    const x=rand()*g.w
    const y=i%3?wall(x)+rand()*2:lip(x)-rand()*7
    const w=3+rand()*9,h=w*(.13+rand()*.21)
    g.oval(x,y,w+3,h+1,floor[6])
    g.oval(x,y-1,w,h,floor[10])
    g.oval(x-1,y-2,w*.86,h*.7,ice[i%2?6:7])
    if(i%3)g.oval(x-2,y-2-h*.4,w*.58,h*.52,white)
  }
  for(let i=0;i<800;i++){
    const x=rand()*g.w,y=i%2?wall(x)+3+rand()**2*10:lip(x)-rand()**2*13
    g.span(x,x+rand()*2,y,rand()>.4?ice[7]:floor[8])
  }
}

const kits=colors('ef413c c62651 ef8724 efb827 aeefff fffbf1 3188e7 3041a8 12b7c8 2bd3ca b057c2')
const faces=colors('ffca92 d68c5d 984f43 f9ab78 d17955 fde2bd')
const hair=colors('231a30 47243b 773f2e d88e41 15152a')
const rand=random(19526)
function spectator(x:number,y:number,row:number){
  const warm=Math.floor(x/75)%2===0
  const shirt=kits[Math.floor(rand()*7)+(warm?0:4)]
  const haze=clamp(.04+row*.036+(x>378&&x<570?.35:0),.08,.71)
  const lit=(color:Color)=>tint(color,ice[1],haze)
  const face=faces[Math.floor(rand()*faces.length)]
  const cap=rand()<.44?shirt:hair[Math.floor(rand()*hair.length)]
  return {x,y,shirt:lit(shirt),trim:lit(tint(shirt,white,.42)),shade:lit(tint(shirt,midnight,.52)),
    face:lit(face),cap:lit(cap),variant:rand()*12|0,beat:rand()*tau,warm}
}
type Fan=ReturnType<typeof spectator>

// Rows nearest the boards show the complete seated upper body. Seat and
// shoulder widths taper together on the deck above the concourse.
function person(g:Pixels,f:Fan,jump=0,arms=0){
  const {x,variant,shirt,shade,trim,cap,face}=f,y=f.y-jump
  const skin=tint(face,midnight,.38),shadow=tint(cap,midnight,.45)
  g.oval(x,y+11,11,11,midnight)
  g.oval(x,y+8,10,10,shade)
  g.rect(x-8,y+3,17,13,shirt)
  g.span(x-7,x+6,y+3,trim)
  g.rect(x+4,y+5,4,11,shade)
  g.rect(x-9,y+16,18,4,midnight)
  g.rect(x-7,y+16,6,3,ice[2])
  g.rect(x+2,y+16,6,3,ice[1])
  if(variant%3===1){
    g.rect(x-2,y+6,2,7,trim)
    g.rect(x+1,y+6,2,7,trim)
  }else if(variant%2===0)g.rect(x-6,y+9,12,2,trim)
  for(const dir of [-1,1]){
    const elbow=p(x+dir*(9+arms*2),y+8-4*arms)
    const hand=p(x+dir*(arms?12:4),y+(arms? -arms*10:13))
    g.line(p(x+dir*7,y+4),elbow,midnight,6)
    g.line(elbow,hand,midnight,5)
    g.line(p(x+dir*7,y+4),elbow,shade,4)
    g.line(elbow,hand,shirt,3)
    g.oval(hand.x,hand.y,2,2,face)
  }
  if(arms && variant%3===0){
    g.rect(x-14,y-5-arms*10,29,5,midnight)
    g.rect(x-13,y-4-arms*10,27,3,trim)
    for(let j=-10;j<13;j+=5)g.rect(x+j,y-4-arms*10,3,3,shirt)
  }
  g.rect(x-2,y-1,5,4,skin)
  g.oval(x,y-6,6,8,midnight)
  g.oval(x,y-5,5,6,skin)
  g.rect(x-3,y-9,7,8,face)
  g.span(x-2,x+2,y-1,face)
  g.rect(x-2,y-7,1,2,midnight)
  g.rect(x+2,y-7,1,2,midnight)
  g.span(x-1,x+1,y-3,arms?midnight:skin)
  g.oval(x,y-11,5,3,shadow)
  g.rect(x-4,y-13,9,4,cap)
  if(variant%2){
    g.rect(x-5,y-11,11,2,trim)
    g.oval(x-1,y-15,2,2,trim)
  }else g.rect(x-5,y-10,2,4,cap)
  g.span(x-4,x+4,y+2,trim)
}


// Curved rows on two decks. The aisle width increases towards the floor.
const red=colors('2b1436 5d1b4c 963068 d03963 f27874')
const upperAisles=[24,124,226,360,479,573]
const lowerAisles=[79,196,323,449,543]
const seats:{x:number;y:number;far:boolean;row:number;fan?:Fan;section:number}[]=[]
const slope=(x:number)=>x<18||x>588?390:wall(x)-11
const aisleX=(x:number,t:number)=>x+(x-axis)*t*.001
for(const far of [true,false]){
  const aisles=far?upperAisles:lowerAisles
  for(let row=0;row<11;row++){
    const spacing=far?15:24,h=far?13:21
    for(let x=-19;x<695;x+=spacing){
      const u=Math.round(aisleX(x,(far?1:.22)*h*row)),y=(far?tier(u)-21:slope(u)-17)-row*h
      if(u< -7||u>647||y<(far?roof(u)+10:tier(u)+15)||aisles.some(a=>Math.abs(x-a)<(far?14:22)))continue
      const section=aisles.filter(a=>a<x).length
      const occupied=rand()<(far?.69:.79)+.12*Math.sin(x*.078+row*.55)
      const fan=occupied?spectator(u,y,row*.4):undefined
      seats.push({x:u,y,far,row,section,fan})
    }
  }
}

function upperFan(g:Pixels,f:Fan,arms=false){
  const {x,y,shirt,trim,face,cap,variant}=f
  g.oval(x,y+4,6,6,midnight)
  g.oval(x,y+3,5,5,shirt)
  g.rect(x-4,y+1,2,6,trim)
  g.rect(x-1,y+2,1,4,trim)
  g.oval(x,y-4,4,5,midnight)
  g.rect(x-2,y-6,5,6,face)
  g.span(x-1,x+1,y,face)
  g.oval(x,y-7,3,2,cap)
  g.put(x-1,y-4,midnight)
  g.put(x+1,y-4,midnight)
  if(variant%3===1)g.span(x-3,x+3,y-7,trim)
  if(arms)for(const s of [-1,1]){
    g.line(p(x+s*4,y+3),p(x+s*6,y-5),trim,2)
    g.oval(x+s*6,y-6,1,1,face)
  }
}

function seating(g:Pixels,far:boolean){
  for(let i=seats.length-1;i>=0;i--){
    const {x,y,far:upper,section,row,fan}=seats[i]
    if(upper!==far)continue
    const w=far?7:12,h=far?9:17,top=far?5:8
    const shade=(section+(far?1:0))%3===1?red:ice
    const base=row%4===1?2:3
    g.rect(x-w,y-top,w*2+1,h+top+2,midnight)
    g.rect(x-w+1,y-top+1,w*2-1,h+top-2,shade[base-1])
    g.rect(x-w+2,y-top+2,w*2-3,h,shade[base])
    g.span(x-w+2,x+w-2,y-top+1,shade[4])
    g.rect(x-w+2,y+h-4,w*2-3,3,shade[base])
    g.span(x-w+2,x+w-2,y+h-4,shade[4])
    g.span(x-w,x+w,y+h-1,ice[1])
    if(fan && far)upperFan(g,fan)
    if(fan && !far && !active.includes(fan))person(g,fan,0,fan.variant%3===0?1:0)
  }
  for(const a of far?upperAisles:lowerAisles){
    const endY=far?tier(a):slope(a)
    const range=endY-(far?roof(a):tier(a))
    for(let j=0;j<range;j+=5){
      const x=aisleX(a,(far?1:.22)*j),y=endY-j,h=(far?9:14)-j*.03
      g.rect(x-h,y-2,h*2+1,5,ice[1])
      g.span(x-h,x+h,y-2,ice[3])
      if(j%10===0)g.put(x+h-1,y-1,gold[5])
      if(!far && j%15===0)g.rect(x-h,y-17,2,17,ice[4])
    }
    if(!far)g.line(p(a-14,endY-15),p(aisleX(a,range*.22)-12,endY-range-15),ice[6],2)
  }
}

function tunnel(g:Pixels,x:number,y:number){
  const corner=[p(x-38,y),p(x-38,y-40),p(x-25,y-54),p(x+25,y-54),p(x+38,y-40),p(x+38,y)]
  for(const [w,col] of [[16,midnight],[12,ice[3]],[8,ice[1]],[3,ice[5]]]){
    for(let k=1;k<corner.length;k++)g.line(corner[k-1],corner[k],col,w)
  }
  g.poly(corner,midnight)
  for(const s of [-1,1]){
    g.poly([p(x+37*s,y),p(x+37*s,y-40),p(x+21*s,y-29),p(x+21*s,y)],ice[s<0?2:1])
    g.line(p(x+36*s,y-30),p(x+21*s,y-23),gold[3],4)
  }
  for(let j=0;j<5;j++){
    const w=21+3*j
    g.span(x-w,x+w,y-18+j*4,ice[3])
  }
  // Section numbers above the tunnel.
  const digits=[[2,6,2,2,7],[7,1,7,4,7],[7,5,5,5,7]]
  g.rect(x-20,y-55,41,14,gold[3])
  g.rect(x-19,y-54,39,12,midnight)
  for(const [i,n] of [0,2,x>axis?1:0].entries()){
    for(let j=0;j<5;j++)for(let k=0;k<3;k++)if(digits[n][j]&(4>>k))g.rect(x-13+i*10+2*k,y-53+2*j,2,2,gold[5])
  }
  g.rect(x-15,y-39,31,6,ice[2])
  g.rect(x-11,y-37,23,3,white)
  glow(g,x,y-36,31,15,ice[5],.66)
}

function ribbon(g:Pixels){
  for(let x=0;x<640;x++){
    const y=tier(x),offset=11
    g.rect(x,y-offset,1,offset*2+3,midnight)
    g.put(x,y-offset+1,ice[7])
    g.put(x,y-offset+2,ice[4])
    g.put(x,y+offset-1,ice[4])
    g.put(x,y+offset-2,gold[3])
    const alt=x%136
    for(let j=-offset+4;j<offset-3;j++){
      const repeats=(x-Math.abs(j)+644)%18
      const accent=alt<80 && repeats<6
      const col=accent?ice[4]:ice[2]
      g.put(x,y+j,j%2?col:tint(col,midnight,.26))
    }
    if(x%136===0)g.rect(x,y-offset+3,1,offset*2-6,midnight)
  }
  for(let x=109;x<640;x+=136){
    flake(g,x,tier(x),7,ice[6])
    for(const dir of [-1,1])g.line(p(x+dir*10,tier(x+dir*10)),p(x+dir*19,tier(x+dir*19)),ice[5])
  }
}

function canopy(g:Pixels){
  // Radial ribs meet the floodlight gantries.
  for(let x=0;x<640;x++){
    const y=roof(x)
    for(let j=0;j<y;j++)g.put(x,j,tint(midnight,ice[3],j/y*.75))
    if(3*x%17===0)g.put(x,(x*113)%Math.max(1,y-6),ice[6])
    g.rect(x,y-9,1,19,midnight)
    for(const dy of [-8,6])g.rect(x,y+dy,1,2,ice[3])
    g.put(x,y-7,ice[5])
    g.put(x,y+8,ice[2])
  }
  for(let x=-10;x<640;x+=22){
    g.line(p(x,roof(x)-6),p(x+11,roof(x+11)+5),ice[3],2)
    g.line(p(x+11,roof(x+11)+5),p(x+22,roof(x+22)-6),ice[4],2)
    g.oval(x+11,roof(x+11)+5,2,1,ice[6])
    if((x+10)%44===0){
      const top=p(320+(x-320)*1.32,-7),foot=p(x,roof(x)-8)
      g.line(foot,top,midnight,7)
      g.line(foot,top,ice[3],2)
    }
  }
  for(const x of [12,111,202,325,433,548]){
    const y0=roof(x)
    for(let j=0;j<73;j++){
      const y=y0+Math.round((roof(x+72)-y0)*j/72)
      g.rect(x+j,y-8,1,21,midnight)
      g.put(x+j,y-8,ice[6])
      g.put(x+j,y+12,ice[4])
    }
    for(let i=0;i<10;i++){
      const u=x+4+i*7,y=y0+Math.round((roof(x+72)-y0)*(u-x)/72)
      for(let j=-1;j<=1;j++){
        g.rect(u-1,y-5*j,6,5,ice[4])
        g.rect(u,y+1-5*j,4,3,white)
      }
    }
    glow(g,x+36,roof(x+36),68,36,ice[6],.5)
    for(const dx of [13,51]){
      glow(g,x+dx,roof(x+dx),13,39,ice[7],.55)
      glow(g,x+dx,roof(x+dx),33,8,white,.9)
    }
  }
}

function stands(g:Pixels){
  const bowl=new Pixels()
  bowl.a.fill(midnight)
  seating(bowl,true)
  seating(bowl,false)
  canopy(bowl)
  ribbon(bowl)
  for(const x of [85,528])tunnel(bowl,x,wall(x)-16)
  // Match the brighter rink to the arena edge in one pass, with enough
  // width for the advertising boards at the steep ends of the bowl.
  for(let y=0;y<480;y++)for(let x=0;x<640;x++){
    const i=y*g.w+x
    const dy=(y-centre)/(y<centre?139:132)
    const dx=(x-axis)/edge
    const d=(Math.abs(dx)**2.4+Math.abs(dy)**2.4)**(1/2.4)
    if(d<1)continue
    const width=16+9*clamp((centre-y)/60)
    const space=(d-1)*(141+128*Math.min(1,dx*dx))
    if(space>=width){
      g.a[i]=bowl.a[i]
      continue
    }
    const u=Math.round(Math.atan2(dy,dx)*188+608)
    const alt=(u+66)%111
    const accent=alt<72 && (u-Math.abs(Math.round(space-width/2))+1800)%15<6
    let col=midnight
    if(space>3 && space<width-3){
      col=accent?(y<centre?gold[3]:ice[4]):ice[1]
      if(Math.floor(space)%2)col=tint(col,midnight,.24)
    }
    if(y>centre && space>2 && space<width-4 && u%19<=1)col=ice[6]
    if(space<1.5)col=gold[4]
    if(space>width-3&&space<width-1)col=ice[6]
    g.a[i]=col
  }
  for(let x=102;x<=540;x+=104){
    g.oval(x,wall(x)-12,13,9,ice[1])
    flake(g,x,wall(x)-12,8,ice[7])
  }
  // Suppress glare behind the goal so the ball and tunnel remain legible.
  for(let y=110;y<240;y++)for(let x=348;x<560;x++){
    const i=y*g.w+x
    g.a[i]=tint(g.a[i],ice[1],clamp((x-348)/54)*clamp((560-x)/51)*clamp((y-110)/52)*.47)
  }
}


function flake(g:Pixels,x:number,y:number,r:number,col:Color,flat=1,width=1){
  for(let i=0;i<6;i++){
    const a=(i+.5)*tau/6,at=(k:number,d=0)=>p(x+r*(k*Math.cos(a)-d*Math.sin(a)),y+flat*r*(k*Math.sin(a)+d*Math.cos(a)))
    g.line(p(x,y),at(1),col,width)
    for(const side of [-1,1])g.line(at(.57),at(.79,.2*side),col,width)
  }
}

// Hand-set ice lettering on a two-colour, bevelled championship crest.
const logo=[
  [99,99,99,99,107,107,127,119,99], // W
  [63,63,12,12,12,12,12,63,63],
  [99,99,115,115,123,111,103,103,99],
  [63,63,12,12,12,12,12,12,12],
  [63,63,48,48,62,48,48,63,63],
  [62,63,51,51,62,60,54,51,51],
  [124,126,103,99,99,99,103,126,124],
  [30,63,51,51,51,51,51,63,30],
  [99,119,127,107,107,99,99,99,99],
  [63,63,48,48,62,48,48,63,63],
]
const subtitle=[
  [15,16,16,23,17,17,14],[30,17,17,30,20,18,17],[14,17,17,31,17,17,17],
  [17,25,25,21,19,19,17],[30,17,17,17,17,17,30],[],
  [31,16,16,30,16,16,16],[31,4,4,4,4,4,31],[17,25,25,21,19,19,17],
  [14,17,17,31,17,17,17],[16,16,16,16,16,16,31],[15,16,16,14,1,1,30],
]
function championship(g:Pixels){
  const x=295,y=88
  // Suspended four-sided screen with side panels receding into the roof.
  for(const s of [-1,1]){
    const a=x+71*s
    g.line(p(a,y-8),p(a+21*s,roof(a)-2),midnight,6)
    g.line(p(a,y-8),p(a+21*s,roof(a)-2),ice[4],2)
    g.line(p(x+27*s,y-16),p(a+21*s,roof(a)-2),midnight,4)
    g.line(p(x+27*s,y-16),p(a+21*s,roof(a)-2),ice[3],2)
    const b=x+91*s
    g.poly([p(b,y-19),p(b+14*s,y-28),p(b+14*s,y+32),p(b,y+46)],midnight)
    for(let j=0;j<9;j++){
      const u=b+(4+j)*s
      g.rect(u,y-15-j,1,53,ice[1])
      for(let k=0;k<4;k++)g.rect(u,y-12-j+12*k,1,5,ice[j%3?3:4])
    }
  }
  g.rect(x-93,y-21,187,68,midnight)
  g.rect(x-91,y-19,183,64,ice[4])
  g.rect(x-89,y-17,179,60,midnight)
  g.rect(x-91,y+47,183,2,ice[2])
  g.rect(x-80,y+49,161,2,midnight)
  for(const [inset,col] of [[-1,midnight],[1,ice[4]],[2,white],[3,midnight],[5,gold[4]],[6,gold[2]],[7,midnight]]){
    const u=99-inset,v=23-inset
    g.poly([p(x-u,y-v+3),p(x,y-v-3),p(x+u,y-v+3),p(x+u-10,y+v-4),p(x+52,y+v-3),
      p(x+44,y+v+4),p(x-44,y+v+4),p(x-52,y+v-3),p(x-u+10,y+v-4)],col)
  }
  for(let j=-10;j<10;j++)g.span(x-88+Math.floor(j*.2),x+88-Math.floor(j*.2),y+j,ice[j<-1?2:1])
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const low=y-20-i*3,near=12+i*2,w=48-i*9
      g.line(p(x+side*near,low),p(x+side*w,low),midnight,4)
      g.line(p(x+side*near,low),p(x+side*w,low),i===1?ice[6]:gold[4],2)
    }
    flake(g,x+side*82,y,6,ice[6])
    g.line(p(x+side*43,y+15),p(x+side*70,y+15),ice[5])
    g.line(p(x+side*43,y+17),p(x+side*54,y+17),gold[3])
  }
  const shine=[white,white,ice[7],ice[6],ice[5],ice[4],ice[5],ice[6],white]
  for(const [ox,oy,col] of [[-1,3,midnight],[1,3,midnight],[0,2,ice[3]],[0,0,0]]){
    let pen=x-74
    for(const glyph of logo){
      const width=glyph.some(row=>row>=64)?7:6
      for(let j=0;j<9;j++)for(let k=0;k<width;k++){
        if(glyph[j]&(1<<(width-1-k)))g.rect(pen+ox+k*2+Math.floor((8-j)*.38),y-10+oy+j*2,2,2,col||shine[j])
      }
      pen+=width*2+2
    }
  }
  g.rect(x-87,y+16,175,27,midnight)
  g.rect(x-81,y+19,163,23,c('070f25'))
  for(const s of [-1,1]){
    for(let i=0;i<6;i++)g.rect(x+83*s,y+19+i*4,2,2,gold[i%2?4:3])
    flake(g,x+s*62,y+30,7,ice[5])
  }
  subtitle.forEach((glyph,i)=>glyph.forEach((row,j)=>{
    for(let k=0;k<5;k++)if(row&(16>>k))g.put(x-38+i*6+(i>5?1:0)+k,y+27+j,j<4?gold[5]:gold[4])
  }))
  // Gold cup, rolled lip, engraved snowflake and a two-step plinth.
  g.oval(x,y-28,20,16,midnight)
  for(const side of [-1,1]){
    g.arc(x+side*11,y-30,6,7,gold[2],3)
    g.arc(x+side*11,y-31,6,7,gold[5])
  }
  g.rect(x-3,y-25,7,10,gold[3])
  g.rect(x-2,y-25,2,10,gold[5])
  for(let j=0;j<15;j++){
    const w=Math.round(11*Math.sqrt(1-(j/15)**2))
    g.span(x-w,x+w,y-37+j,gold[2])
    g.span(x-w+1,x+w-2,y-37+j,gold[4])
    g.span(x-w+3,x-w+5,y-37+j,gold[5])
    g.put(x+w-1,y-37+j,gold[3])
  }
  g.rect(x-12,y-39,25,2,gold[5])
  g.rect(x-7,y-17,15,3,gold[2])
  g.rect(x-6,y-17,13,1,gold[5])
  g.rect(x-9,y-14,19,3,gold[3])
  g.span(x-9,x+9,y-14,gold[5])
  flake(g,x+1,y-31,4,gold[2])
}



// Nearest rows wrap around the two corners.
function lowerBowl(g:Pixels){
  for(let x=0;x<640;x+=38){
    const y=Math.max(387,lip(x)+26)
    for(let j=y;j<480;j+=28){
      g.rect(x-17,j,35,28,midnight)
      g.rect(x-15,j+2,31,25,ice[2])
      g.rect(x-13,j+1,27,6,ice[4])
      g.span(x-13,x+13,j+6,ice[3])
    }
  }
}

function supporter(g:Pixels,x:number,tick:number,cheer:number,index:number){
  const y=Math.max(x>axis?400:372,lip(x)+24)-Math.round(cheer*(3+3*Math.sin(tick*.13+x)))
  const club=index%3===1?gold:index%3===2?red:ice
  const lean=Math.round(Math.sin(tick*.05+x)*1.5),skin=faces[index%faces.length]
  const cap=x+lean
  for(const side of [-1,1]){
    const rise=clamp(cheer*.72+(index%3===1?.76:.39)+.35*Math.cos(tick*.069+side+x))
    const shoulder=p(x+side*14,y+9)
    const elbow=p(x+side*(18+rise*5),y+19-rise*22)
    const hand=p(elbow.x+side*(6-rise*9),elbow.y-18*rise)
    g.line(shoulder,elbow,midnight,12)
    g.line(elbow,hand,midnight,10)
    g.line(elbow,hand,skin,7)
    g.line(shoulder,elbow,club[3],9)
    g.line(p(shoulder.x,shoulder.y-3),p(elbow.x,elbow.y-3),club[4],2)
    g.oval(hand.x,hand.y,4,4,midnight)
    g.oval(hand.x,hand.y,3,3,skin)
    g.span(hand.x-2,hand.x+1,hand.y-2,tint(skin,white,.5))
  }
  g.rect(x-18,y+8,37,36,midnight)
  g.rect(x-16,y+8,33,34,club[1])
  g.rect(x-13,y+8,27,31,club[2])
  g.oval(x,y+13,17,10,club[3])
  g.oval(x,y+8,15,5,club[4])
  g.rect(x-9,y+8,19,4,club[2])
  g.rect(x-15,y+33,31,2,club[4])
  g.rect(x-15,y+35,31,2,white)
  for(const s of [-1,1])g.oval(cap+9*s,y-2,2,3,skin)
  const shade=hair[index%hair.length]
  g.oval(cap,y-5,11,12,midnight)
  g.oval(cap,y-5,10,11,shade)
  g.oval(cap-2,y-10,7,5,tint(shade,ice[6],.18))
  if(index%3){
    g.oval(cap,y-12,11,8,club[3])
    g.oval(cap-4,y-15,5,3,club[4])
    g.rect(cap-10,y-11,21,4,white)
    g.rect(cap-10,y-7,21,2,club[2])
    g.oval(cap,y-20,4,4,white)
  }
  g.rect(cap-10,y+3,21,6,midnight)
  g.rect(cap-8,y+4,17,3,white)
  const n=[[7,1,7,4,7],[5,5,7,1,1],[7,4,7,1,7],[7,1,2,2,2]]
  for(const [k,digit] of [n[index%4],n[(index+1)%4]].entries()){
    for(let j=0;j<5;j++)for(let i=0;i<3;i++)if(digit[j]&(4>>i)){
      g.rect(x-10+k*12+i*3,y+14+j*3,3,3,white)
    }
  }
}

export function paintWinterdome(g:Pixels){
  rink(g)
  stands(g)
  championship(g)
  lowerBowl(g)
}

function pennant(g:Pixels,x:number,y:number,dir:number,t:number,main:Color,lit:Color){
  const angle=Math.sin(t*.034+x)
  const u=Math.round(x+dir*6+angle*5)
  g.line(p(x,y),p(u,y-30),midnight,3)
  g.line(p(x,y),p(u,y-30),ice[6])
  g.oval(u,y-31,1,1,gold[5])
  for(let j=0;j<24;j++){
    const wave=Math.sin(t*.087+x-j*.34)
    const x0=u+j*dir,y0=y-29+j*.15+wave*2
    g.rect(x0,y0,1,14,midnight)
    g.rect(x0,y0+1,1,11,wave<0?main:lit)
    g.put(x0,y0+2,white)
    g.put(x0,y0+10,gold[4])
    if(j>5 && j<16)g.rect(x0,y0+4+Math.abs(j-11)*.5,1,2,white)
  }
}

const balcony=seats.filter(s=>s.far&&s.fan && s.y>roof(s.x)+20 && s.x<180).reverse()
const active=seats.filter(s=>!s.far && s.fan).map(s=>s.fan!).reverse()
  .filter(f=>(f.x>139 && f.x<170 && f.y<wall(f.x)-48) || (f.x>=619 && f.y>228 && f.y<347))
const glints=(()=>{
  const r=random(12095)
  return Array.from({length:52},()=>{
    const x=8+r()*157,y=roof(x)+20+r()*(tier(x)-roof(x)+11)
    return {x,y,beat:r()*400|0}
  })
})()

export function animateWinterdome(g:Pixels,tick:number,cheer=0,state?:CrowdState){
  // Rise in anticipation of a shot or a save, then react to the result.
  const response=Math.max(cheer,.36*(state?.action?.amount??0))
  const side=state?.action?.team??state?.team
  for(const {fan} of balcony)if(fan){
    upperFan(g,fan,Math.sin(tick*.07+fan.beat+fan.x*.1)>.84-response*.84)
  }
  for(const f of active){
    const support=side==null||(side===0)===f.warm?1:.52
    const pulse=Math.sin(tick*.13+f.beat)
    const wave=Math.max(0,Math.cos(tick*.018-f.x*.021+f.beat*.18))**7
    const jump=clamp(wave*.59+response*support+.25*pulse+(state?.tension??0)*.13)
    person(g,f,Math.round(jump*5),jump>.23?1+(jump>.56?1:0):0)
  }
  const t=tick+cheer*25
  pennant(g,12,230,1,t,ice[3],ice[4])
  pennant(g,138,wall(138)-30,1,t,gold[1],gold[2])
  pennant(g,611,267,1,t,ice[3],ice[5])
  for(const [i,x] of [8,53,98,530,574,618].entries())supporter(g,x,tick,response,i)
  for(const {x,y,beat} of glints){
    const phase=(tick+beat)%400
    if(phase>14 && !(cheer>.3&&Math.abs(phase-117)<8))continue
    const power=1-Math.min(Math.abs(7-phase),Math.abs(117-phase))/8
    glow(g,x,y,11,9,ice[6],.87*power)
    g.rect(x,y-5*power,1,10*power,white)
    g.span(x-power*5,x+power*5,y,white)
  }
  if(cheer>.1){
    for(let x=0;x<353;x++){
      if(x<20)continue
      const beam=clamp(Math.sin(x*.048-tick*.17))
      g.put(x,wall(x)-4,tint(gold[3],white,beam*cheer))
    }
  }
}
