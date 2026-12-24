import { Pixels, c, colors, point as p, random, tau, tint } from './pixels.ts'
import type { Color } from './pixels.ts'
import { bush, canopy, turf } from './yard.ts'

const navy=colors('111a37 1c2854 283985 384da7 5975cb 93b9f0 d8e7fa')
const gold=colors('682932 9f4124 ce651c f79420 ffc733 ffe76c fff9b2')
const red=colors('441b30 762235 ac2734 e4432b fb6940 ffa452 ffd78c')
const tile=colors('573038 783738 9c4435 b45137 c66340 e7834a f1a969')
const stone=colors('3b3955 736072 a48579 c9a483 e9c99c ffe4b0 fff5cd')
const pane=colors('151e38 1d3153 225482 3f84ad 7ac2d7 aae4f2 e9fcfa')
const metal=colors('152139 334567 627991 97abb0 d3ddd3 fff8d9')
const ink=navy[0],paper=stone[6]

function skyline(g:Pixels){
  const sky=colors('2e81cc 53b5ef a1dfef fde8b9'),rnd=random(164)
  for(let y=0;y<100;y++){
    const level=y/34,i=Math.floor(level)
    g.span(0,404,y,tint(sky[i],sky[i+1],Math.floor((level-i)*9)/9))
  }
  for(const [x,y,r] of [[35,20,24],[181,33,30],[291,15,21],[352,46,31]]){
    for(let j=0;j<13;j++){
      const dx=(rnd()-.5)*r*3,size=r*(.2+rnd()*.45)
      const base=y+Math.abs(dx)*.24
      g.oval(x+dx,base+3,size*1.5,size*.7,pane[5])
      g.oval(x+dx-3,base,size*1.4,size*.68,pane[6])
    }
    g.span(x-47,x+38,y+15,pane[6])
  }
  // A distant tree line behind the buildings and playground.
  const trees=colors('294a59 396661 50896a 6ca573 a0c862 cfe182')
  for(let i=0;i<14;i++){
    const x=150+i*17,y=52+Math.sin(i*.72)*8+rnd()*13
    g.rect(x-3,y,4,50,trees[0])
    g.line(p(x-2,81),p(x-13,64),trees[0],2)
    g.line(p(x-2,81),p(x+10,63),trees[0],2)
    for(let j=0;j<28;j++){
      const dx=(rnd()-.5)*33,dy=9-j*.92+Math.abs(dx)*.65
      const level=Math.max(0,Math.min(4,Math.floor((34-dy-dx*.64)/12)))
      g.oval(x+dx,y+dy,7,7,trees[level])
      for(let t=0;t<8;t++)g.span(x+dx-4+t,x+dx-3+t,y+dy-3-rnd()*4,trees[level+1])
    }
  }
  g.rect(0,92,356,133,c('86aa47'))
  for(let i=0;i<13;i++)bush(g,141+i*16,97,14,8,651+i,0)
}

function bricks(g:Pixels,x:number,y:number,w:number,h:number){
  const rnd=random(x*71+y)
  g.rect(x,y,w,h,tile[2])
  for(let i=0;i<h-2;i+=4)for(let j=(i%8?5:0);j<w-8;j+=10){
    const tone=3+Math.floor(rnd()*3)
    g.rect(x+j,y+i,9,3,tile[tone])
    g.rect(x+j,y+i,6,1,tile[tone+1])
  }
}

function windowPane(g:Pixels,x:number,y:number,w:number,h:number){
  g.rect(x-2,y-2,w+4,h+5,tile[1])
  g.rect(x-2,y-3,w+4,3,stone[5])
  g.rect(x-1,y-1,w+2,h+2,ink)
  g.rect(x,y,w,h,pane[2])
  for(let j=0;j<h;j++){
    const t=Math.floor((h-j)*2.4/h)
    g.span(x,x+w-1,y+j,pane[2+t])
    for(let i=0;i<w;i++)if((i+j)%19<3)g.put(x+i,y+j,pane[3+t])
  }
  g.rect(x,y,w,4,pane[1])
  for(let i=7;i<w-2;i+=9){
    g.rect(x+i,y,2,h,ink);g.rect(x+i,y,1,h,metal[3])
  }
  g.rect(x,y+8,w,2,ink);g.rect(x,y+8,w,1,metal[4])
  g.rect(x-3,y+h+1,w+6,2,stone[4]);g.rect(x-3,y+h+1,w+6,1,paper)
}

// Condensed varsity capitals. Keep the whole sign below the score strip.
const letters:Record<string,number[]>={
  M:[65,99,119,107,99,99,99],I:[31,14,14,14,14,14,31],D:[62,51,51,51,51,51,62],
  V:[99,99,99,99,54,54,28],L:[48,48,48,48,48,48,63],E:[63,48,48,62,48,48,63],
  N:[51,59,59,63,55,55,51],T:[63,12,12,12,12,12,12],A:[12,30,51,51,63,51,51],
  R:[62,51,51,62,60,54,51],Y:[51,51,51,30,12,12,12],
}
function schoolSign(g:Pixels){
  g.rect(7,51,179,26,tile[0])
  g.rect(5,49,179,25,stone[4]);g.rect(5,49,179,2,paper)
  g.rect(7,51,175,21,navy[1])
  g.rect(8,52,173,19,navy[2]);g.rect(8,52,173,1,navy[4])
  g.rect(8,69,173,2,gold[4])
  for(const x of [14,174])g.oval(x,61,2,2,gold[4])
  let x=19
  for(const ch of 'MIDVILLE ELEMENTARY'){
    if(ch===' '){x+=6;continue}
    const w=ch==='M'||ch==='V'?7:ch==='I'?5:6
    for(let i=0;i<w;i++)for(let j=0;j<12;j++){
      if(letters[ch][Math.floor(j*7/12)]&(1<<(w-1-i))){
        g.put(x+i+1,56+j,ink);g.put(x+i,55+j,paper)
      }
    }
    x+=w+2
  }
}

function school(g:Pixels){
  // Lower classroom wing and a raised central clock over the doors.
  bricks(g,0,43,183,91)
  g.rect(0,128,183,8,stone[2]);g.rect(0,128,183,2,stone[5])
  g.rect(0,37,185,8,stone[1]);g.rect(0,38,185,4,stone[5])
  g.rect(0,35,185,3,navy[1]);g.rect(0,35,185,1,navy[4])
  for(let x=5;x<181;x+=9)g.rect(x,42,4,3,stone[3])
  g.poly([p(183,37),p(197,46),p(197,125),p(183,136)],tile[1])
  bricks(g,59,22,69,105)
  g.poly([p(54,25),p(92,5),p(132,25)],tile[4])
  for(const x of [52,133]){
    g.line(p(x,24),p(92,4),navy[0],6)
    g.line(p(x,23),p(92,3),navy[3],3)
    g.line(p(x,26),p(92,6),stone[5],2)
  }
  for(const x of [59,121]){
    g.rect(x,25,6,24,stone[3]);g.rect(x,25,3,24,stone[5])
    g.rect(x-1,23,8,3,paper)
  }
  g.oval(94,33,15,15,tile[1]);g.oval(92,31,14,14,navy[0])
  g.oval(92,31,13,13,gold[4]);g.oval(92,31,11,11,navy[1]);g.oval(92,31,10,10,paper)
  for(let i=0;i<12;i++)g.put(92+9*Math.cos(i*tau/12),31+9*Math.sin(i*tau/12),ink)
  g.line(p(88,28),p(92,31),ink,2);g.line(p(92,31),p(98,27),ink)
  g.oval(92,31,1,1,red[2])
  for(const x of [1,30,131,158]){
    windowPane(g,x,87,25,30)
    for(let i=0;i<3;i++){
      const col=[gold[5],red[4],paper][i],u=x+9*i+2,v=109+((x+i)%4)
      g.rect(u,v,4,4,col);g.rect(u,v+2,3,1,tint(col,ink,.35))
    }
  }
  g.rect(62,76,62,56,tile[0]);g.rect(67,83,52,48,navy[0])
  windowPane(g,70,87,46,9)
  for(const x of [70,94]){
    g.rect(x,98,22,32,navy[3])
    g.rect(x+2,100,18,16,ink);g.rect(x+3,101,16,14,pane[2])
    g.poly([p(x+3,101),p(x+17,101),p(x+3,114)],pane[3])
    g.rect(x+4,102,8,2,pane[4])
    g.rect(x+1,117,20,2,navy[1]);g.rect(x+2,117,18,1,metal[4])
    g.rect(x+2,126,18,3,metal[2])
    g.rect(x>90?x+2:x+18,114,2,7,gold[4])
  }
  for(const x of [56,121]){
    g.rect(x,77,9,55,tile[0]);g.rect(x,77,7,55,stone[3]);g.rect(x,77,4,55,stone[5])
    g.rect(x-1,123,10,9,stone[1]);g.rect(x-2,123,10,7,stone[4])
  }
  g.rect(51,76,85,8,navy[0]);g.rect(51,76,85,4,navy[3]);g.rect(51,80,85,2,gold[3])
  schoolSign(g)
  for(const x of [65,119]){
    g.rect(x-1,90,4,9,ink)
    g.rect(x,91,2,6,gold[5])
    g.rect(x,92,1,4,paper)
  }
  for(let i=0;i<4;i++){
    const x=54-i*4,y=130+i*4,w=78+i*8
    g.rect(x,y,w,5,stone[1]);g.rect(x,y,w,3,stone[4]);g.rect(x,y,w,1,stone[6])
  }
  for(const side of [-1,1]){
    const a=93+side*34,b=93+side*47
    g.rect(a,119,2,12,metal[1]);g.rect(b,131,2,14,metal[1])
    g.line(p(a,119),p(b,131),metal[0],3);g.line(p(a,118),p(b,130),metal[4])
  }
}

function path(g:Pixels){
  const rnd=random(2112)
  for(let y=141;y<218;y++){
    const end=Math.min(218,123+(y-141)*3)
    g.span(0,end,y,metal[2])
    for(let j=0;j<38;j++){
      const x=rnd()*(end-2)
      g.span(x,x+rnd()*2,y,rnd()<.5?metal[3]:metal[1])
    }
  }
  g.poly([p(43,146),p(144,146),p(203,184),p(7,212)],stone[3])
  for(let i=0;i<4;i++){
    const y=147+i*14
    g.span(42-i*8,144+i*16,y,stone[2]);g.span(42-i*8,144+i*16,y+1,stone[4])
  }
  for(const x of [42,85,142])g.line(p(x,145),p(x+(x-87)*.8,210),stone[2])
  // Chalk hopscotch squares recede up the entrance walk.
  for(const [i,num] of [1,2,1,2,1].entries()){
    const x=47+i*9,y=184-i*8
    for(let j=0;j<num;j++){
      const u=x+j*12-(num-1)*6
      const col=i%2?pane[5]:paper
      g.span(u,u+12,y,col);g.span(u+8,u+20,y-8,col)
      for(const dx of [0,12])g.line(p(u+dx,y),p(u+dx+8,y-8),col)
      g.rect(u+10,y-5,2,3,i%2?gold[5]:pane[5])
    }
  }
}

function beam(g:Pixels,x:number,y:number,u:number,v:number,paint:Color[]){
  g.line(p(x,y),p(u,v),ink,5)
  g.line(p(x,y),p(u,v),paint[2],3)
  g.line(p(x-1,y-1),p(u-1,v-1),paint[5])
}

function playset(g:Pixels){
  const rnd=random(80)
  // Mulch bed with a broad shadow below the tower and the slide.
  for(let y=103;y<=182;y++){
    const x=Math.max(117,200-(y-103)*1.3)
    g.span(x,336,y,c('b77b4d'));g.span(x-2,x+1,y,stone[6])
    for(let i=0;i<38;i++){
      const u=x+3+rnd()*(330-x)
      g.span(u,u+1+rnd()*3,y,tile[3+(rnd()*4|0)])
    }
  }
  g.filterOval(212,136,50,9,v=>tint(v,ink,.5))
  g.filterOval(175,145,30,6,v=>tint(v,ink,.4))
  // A-frame supports. The two empty swings are painted each tick.
  for(const x of [251,308]){
    const y=x===251?76:71
    beam(g,x,y,x+10,y+39,red)
    beam(g,x,y,x-8,y+55,navy)
    beam(g,x-5,y+31,x+6,y+27,gold)
  }
  beam(g,248,76,311,70,gold)
  for(const x of [251,308])g.oval(x,x===251?76:71,2,2,metal[5])

  // Ladder, four support poles, slatted guard rail, and hipped canopy.
  for(let j=0;j<6;j++){
    const x=226+j*2,y=101+j*6
    g.line(p(x,y),p(x+9,y-2),ink,3)
    g.line(p(x,y),p(x+9,y-2),gold[5])
  }
  for(const dx of [0,10])beam(g,226+dx,96,239+dx,138,red)
  for(const [x,y] of [[195,137],[206,130],[234,130],[220,142]])beam(g,x,y,x,61,navy)
  g.poly([p(192,97),p(204,91),p(237,91),p(222,100),p(192,100)],navy[1])
  g.rect(192,97,31,5,navy[0]);g.rect(192,97,31,2,gold[4])
  for(let i=0;i<6;i++){
    const x=195+i*5
    g.rect(x,76,3,21,red[1]);g.rect(x,76,1,21,red[5])
  }
  beam(g,194,76,220,76,gold)
  g.poly([p(183,66),p(210,45),p(245,59),p(225,69)],red[0])
  g.poly([p(183,63),p(210,44),p(226,63)],red[4])
  g.poly([p(210,44),p(245,59),p(226,63)],red[2])
  for(let i=0;i<5;i++)g.line(p(210,45),p(187+i*9,62),red[3])
  g.line(p(184,64),p(226,64),red[1],4);g.line(p(184,63),p(226,63),red[5])
  g.oval(210,44,2,2,gold[4])
  g.line(p(210,44),p(210,21),ink,2);g.oval(210,20,2,2,gold[4])
  // The curved slide has raised lips along both edges and a wide flat exit.
  for(const dx of [0,14]){
    beam(g,194+dx,85,194+dx,101,gold)
  }
  let last=p(195,97)
  for(let i=0;i<=44;i++){
    const t=i/44,x=195-44*t,y=97+44*t*t*(3-2*t)
    g.span(x,x+16,y,gold[4]);g.span(x,x+16,y+1,gold[3])
    g.span(x+4,x+8,y,gold[5]);g.span(x+4,x+8,y+1,gold[5])
    for(const dx of [0,16]){
      g.line(p(last.x+dx,last.y),p(x+dx,y),gold[0],5)
      g.line(p(last.x+dx,last.y-1),p(x+dx,y-1),gold[3],3)
      g.line(p(last.x+dx,last.y-2),p(x+dx,y-2),gold[6])
    }
    last=p(x,y)
  }
  g.rect(149,141,20,5,gold[1]);g.rect(149,140,20,3,gold[4]);g.rect(149,139,20,1,gold[5])
}

function recessGear(g:Pixels){
  // P.E. cones, a schoolbag and a water bottle just outside the save lane.
  const shade=(x:number,y:number,w:number)=>g.filterOval(x+7,y,w,w*.3,v=>tint(v,ink,.5))
  for(const [x,y] of [[18,255],[56,241],[114,400]]){
    shade(x,y,15)
    g.rect(x-11,y-4,23,6,ink);g.rect(x-10,y-4,21,4,red[2])
    g.rect(x-10,y-5,21,3,red[4])
    g.poly([p(x-9,y-4),p(x-2,y-23),p(x+2,y-23),p(x+9,y-4)],red[0])
    for(let j=0;j<19;j++){
      const half=1+Math.floor(j*.36),white=j>=7&&j<=10
      g.span(x-half,x+half,y-22+j,white?metal[3]:red[3])
      g.span(x-half,x,y-22+j,white?paper:red[4])
      g.put(x-half+1,y-22+j,white?metal[5]:gold[5])
    }
  }
  const x=21,y=367
  shade(x,y,34)
  g.arc(x,y-38,10,11,ink,5);g.arc(x,y-38,10,11,navy[4],2)
  g.arc(x+10,y-20,16,19,ink,6);g.arc(x+11,y-20,16,19,navy[2],3)
  for(let i=0;i<3;i++){
    g.oval(x,y-27,18-i,15-i,[ink,navy[1],navy[3]][i])
    g.rect(x-18+i,y-27,37-i*2,29-i,[ink,navy[1],navy[3]][i])
  }
  g.rect(x+10,y-28,7,28,navy[2])
  g.arc(x-3,y-27,14,12,navy[5],2,Math.PI,tau)
  g.arc(x-3,y-27,12,10,navy[0],2,Math.PI,tau)
  g.rect(x-18,y-19,31,17,ink);g.rect(x-17,y-18,29,15,navy[2])
  g.rect(x-16,y-17,25,13,navy[4]);g.rect(x-15,y-14,25,2,ink)
  g.rect(x+3,y-14,3,6,gold[4]);g.rect(x-16,y-18,26,1,gold[4])
  for(const d of [-1,1]){
    g.rect(x-3+d*4-1,y-32,3,9,gold[4])
    g.line(p(x-3+d*4,y-31),p(x-3,y-27),gold[5],2)
  }
  shade(47,y+1,12)
  g.rect(40,y-20,14,24,ink);g.rect(42,y-23,10,6,ink)
  g.rect(41,y-19,11,21,gold[2]);g.rect(42,y-19,8,20,gold[4])
  g.rect(43,y-18,2,13,gold[6]);g.rect(41,y-10,11,4,paper)
  g.rect(43,y-23,8,4,metal[2]);g.rect(46,y-26,3,3,navy[0])
}

function lawn(g:Pixels){
  turf(g)
  const chalk=c('f4f1c1'),rnd=random(112)
  // Broad, alternating stripes from the groundskeeper's mower.
  for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++){
    const i=y*g.w+x
    if((x*.54+y+145)%107<53)g.a[i]=tint(g.a[i],c('207f43'),.13)
    if(Math.abs(x*.54+y-361)<1.6||Math.abs(y-x*.49-221)<1.7){
      if(rnd()>.18)g.a[i]=tint(g.a[i],chalk,.48+rnd()*.3)
    }
  }
  canopy(g)
}

// Metallic mesh separates the play area from the lawn. The base and
// corner align with the two runs of collision panels in physics/walls.
const foot=(x:number)=>216-71*x/318
function fenceBack(g:Pixels){
  const shadow=c('182d45')
  for(let x=0;x<=318;x++){
    const y=Math.round(foot(x))
    for(let j=1;j<14;j++){
      const i=(y+j)*g.w+x
      g.a[i]=tint(g.a[i],shadow,j<6?.4:.13)
    }
  }
  for(const h of [0,23]){
    g.line(p(318,145-h),p(390,-2-h),metal[1],3)
    g.line(p(318,144-h),p(390,-3-h),metal[3])
  }
  for(const x of [335,352,369,386])post(g,x,145-(x-318)*145/71)
}

function post(g:Pixels,x:number,y:number){
  g.rect(x-2,y-25,5,27,metal[0]);g.rect(x-1,y-25,3,26,metal[2]);g.rect(x-1,y-25,1,26,metal[4])
  g.oval(x,y-25,3,2,metal[0]);g.oval(x,y-26,2,1,metal[4])
  g.put(x-1,y-26,metal[5])
}

// The front rail goes over the students and behind the players.
export function schoolFence(g:Pixels){
  for(let x=0;x<=318;x++){
    const y=Math.round(foot(x))
    for(let j=0;j<24;j++){
      if(!((j+x)%9)||!((j-x)%9)){
        const i=(y-j)*g.w+x
        g.a[i]=tint(g.a[i],metal[0],.45)
      }
    }
  }
  for(const h of [0,23]){
    g.line(p(0,216-h),p(318,145-h),metal[0],3)
    g.line(p(0,215-h),p(318,144-h),metal[4])
  }
  for(const x of [10,54,98,142,186,230,274,318])post(g,x,foot(x))
}

export function paintSchool(g:Pixels){
  lawn(g)
  const base=g.a.slice(0,226*g.w)
  skyline(g);school(g);path(g)
  for(const x of [2,24,42,146,163])bush(g,x,134,14,8,310+x,0)
  for(const x of [5,15,23,32,42,139,148]){
    const y=127+(x%5)
    g.oval(x,y,2,2,red[3]);g.put(x,y-1,gold[5])
  }
  playset(g)
  for(let y=0;y<226;y++){
    const edge=y<145?318+(145-y)*71/145:Math.max(0,(216-y)*318/71)
    const first=y*g.w+Math.round(edge)
    g.a.set(base.subarray(first,(y+1)*g.w),first)
  }
  fenceBack(g)
  for(let i=0;i<11;i++)bush(g,378-5*i,i*11-3,17+i%3,15,84+i,-1+(i%4===0?1:0))
  recessGear(g)
  for(const [x,y,w,h] of [[-12,392,41,23],[44,414,39,19],[4,444,56,43],[73,468,67,43],[156,479,58,35],[638,447,54,26],[601,478,78,31]]){
    bush(g,x,y,w,h,410+x,-1)
  }
}

export function animateSchool(g:Pixels,tick:number,cheer:number){
  for(let i=0;i<26;i++){
    const y=23+Math.sin(tick*.07-i*.2)*(i*.09+.5)+i*.21
    g.rect(211+i,y,1,1+(25-i)*.42,navy[2])
    g.put(211+i,y,gold[5]);g.put(211+i,y+1+(25-i)*.42,gold[3])
  }
  for(const [x,y,phase] of [[265,76,0],[290,74,2]]){
    const angle=Math.sin(tick*.025+phase)*(.32+cheer*.54)
    const dx=Math.sin(angle)*15,dy=Math.cos(angle)*33-3*Math.sin(angle)
    for(const side of [-1,1]){
      const u=x+side*7
      g.line(p(u,y),p(u+dx,y+dy),ink,2)
      g.line(p(u,y),p(u+dx,y+dy),metal[4])
      g.oval(u,y-1,1,2,ink)
    }
    const a=x+dx,b=y+dy
    g.rect(a-8,b-1,17,4,ink);g.rect(a-7,b,15,2,red[4]);g.rect(a-6,b,13,1,gold[5])
  }
}
