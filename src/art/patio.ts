import { Pixels,c,colors,point as p,random,tint,clamp,tau } from './pixels.ts'

const navy=c('171832'),aqua=c('31ebcf'),rose=c('fa3172'),sun=c('ffdf64')
const wire=colors('161831 25203e 353552 516583 859299 c6beb3 f8dca7')
const paint=colors('82329e ff3478 f87435 ffe143 28e3bb 0d8e9f 303e94')
const street=colors('3b334b 4e3b53 634758 795866 986d6c b17b71 c78f78 e5a678 f3b48d')
const footing=(x:number)=>Math.round(204-x*.272)
const wallEnd=374

function skyline(g:Pixels){
  const rand=random(942)
  for(let y=0;y<169;y++){
    const sunset=tint(c('c45175'),c('ffc66c'),clamp(y/83))
    g.span(0,639,y,sunset)
  }
  g.oval(56,45,29,29,c('ffab55'))
  g.oval(56,45,25,25,c('ffed96'))
  for(let n=0;n<45;n++){
    const x=rand()*640,y=rand()*40
    g.rect(x,y,rand()*52,rand()*3,tint(c('ff965e'),sun,rand()*.58))
  }
  for(let layer=0;layer<2;layer++){
    for(let x=-2;x<640;){
      const h=layer*26+rand()*28+14,y=Math.round(h+24*Math.sin(x/93))
      const w=20+Math.floor(rand()*44),color=layer?c('563353'):c('984459')
      g.rect(x,y,w,159-y,color)
      g.rect(x,y-2,w,3,tint(color,navy,.38))
      g.rect(x,y+1,5,130-y,tint(color,rose,.35))
      for(let u=x+9;u<x+w-5;u+=10)for(let k=y+6;k<120;k+=13){
        g.rect(u,k,5,8,navy)
        g.rect(u,k,4,5,rand()<.38?c('ffba56'):tint(color,navy,.38))
      }
      if(rand()>.57){
        const a=x+w*.6
        g.line(p(a,y),p(a,y-28),navy,2)
        g.line(p(a-9,y-21),p(a+10,y-21),navy)
        g.line(p(a-7,y-17),p(a+7,y-17),navy)
      }else g.rect(x+6,y-6,w*.46,7,color)
      x+=w
    }
  }
  // Rooftop utility lines silhouetted against the sunset.
  for(const x of [16,228,465]){
    g.rect(x,5,5,85,navy)
    g.rect(x-12,15,29,3,navy)
    for(let i=0;i<3;i++)for(let j=0;j<240;j++)
      g.put(x+j,11+i*6+Math.sin(Math.PI*j/240)*(16+i*3),navy)
  }
}

function concrete(g:Pixels){
  const rand=random(3354)
  const grain=Float32Array.from({length:81*62},()=>rand()-.5)
  for(let y=0;y<480;y++)for(let x=0;x<640;x++){
    if(x<=wallEnd&&y<footing(x))continue
    const u=x/8,v=y/8,k=(u|0)+81*(v|0)
    const t=u%1,b=v%1
    const noise=(grain[k]*(1-t)+grain[k+1]*t)*(1-b)+(grain[k+81]*(1-t)+grain[k+82]*t)*b
    const shade=clamp((y-370+.31*(x-280))/50)+clamp((x-396)/110)
    const light=5.61+noise+rand()*.9+.43*Math.sin(y/26+x/54)-shade*1.68
    g.put(x,y,street[Math.floor(light)])
  }
  for(let i=0;i<7000;i++){
    const x=rand()*640,y=rand()*480
    if(x<=wallEnd&&y<footing(x))continue
    g.span(x,x+rand()*2,y,street[clamp(Math.floor(rand()*4+3-(x+y>810?2:0)),1,8)])
  }
  // Worn striping with long shadows cast by the wire fence.
  for(const [a,b] of [[p(-8,319),p(354,168)],[p(354,168),p(632,406)],[p(327,484),p(590,392)]]){
    g.line(a,b,c('edac82'),4)
    for(let n=0;n<90;n++){
      const t=rand()
      g.rect(a.x*(1-t)+b.x*t-1,a.y*(1-t)+b.y*t-1,rand()*6,2,street[5])
    }
  }
  for(let n=0;n<15;n++){
    let x=rand()*640,y=148+rand()*330
    for(let j=0;j<7;j++){
      const u=x+rand()*25-9,v=y+rand()*10
      g.line(p(x,y+1),p(u,v+1),street[6])
      g.line(p(x,y),p(u,v),street[2])
      x=u;y=v
    }
  }
  for(let j=0;j<49;j++){
    const x=j*6
    g.line(p(x,footing(x)+3),p(x+83,footing(x)+38),street[3])
    g.line(p(x,footing(x)+3),p(x+8,footing(x)+56),street[3])
  }
}

// A slanted, hand-painted sign. Draw all the outlines before the highlights
// so the letters overlap like a single mural rather than a HUD caption.
function mural(g:Pixels){
  const rand=random(9402)
  const paths={
    L:[[7,2,3,36,21,35]],
    O:[[5,4,21,2,24,9,20,33,5,37,2,32,5,4]],
    S:[[24,3,8,3,3,14,22,22,19,34,1,36]],
    V:[[3,2,7,37,15,34,26,1]],
    A:[[1,37,11,3,20,2,23,36],[7,23,22,22]],
    T:[[0,5,26,1],[14,4,10,36]],
  }
  const word='LOSVATOS'
  const at=(x:number,y:number)=>p(11+x,116-.248*x+y)
  for(let j=0;j<119;j++){
    const x=rand()*235,y=rand()*80-16,q=at(x,y)
    const col=paint[Math.floor(rand()*paint.length)]
    g.oval(q.x,q.y,9,8,navy)
    g.oval(q.x,q.y,7,6,col)
    for(let i=0;i<6;i++)g.put(q.x+rand()*28-14,q.y+rand()*24-12,col)
    if(j%4===0)g.rect(q.x,q.y,2,rand()*20,col)
  }
  for(let i=0;i<4;i++){
    const from=at(i*62-14,55),to=at(55+i*62,67)
    g.line(from,to,navy,5);g.line(from,to,i%2?rose:sun,2)
  }
  for(const [width,dx,dy,col] of [[20,1,4,navy],[17,0,4,c('077273')],[14,0,0,navy],[8,0,0,sun],[5,-1,-1,c('fff6c6')]]){
    for(let k=0;k<word.length;k++){
      const offset=k*29+(k>=3?10:0)
      for(const path of paths[word[k] as keyof typeof paths]){
        const pt=(j:number)=>at(offset+path[j]+dx,path[j+1]+dy+Math.cos(k*2)*1.6)
        for(let i=0;i<path.length;i+=2){
          const q=pt(i)
          if(i)g.line(pt(i-2),q,col,width)
          g.oval(q.x,q.y,width*.46,width*.46,col)
        }
      }
    }
  }
  for(const [y,col] of [[55,navy],[53,aqua]]){
    g.poly([at(-4,y+3),at(42,y-4),at(225,y-6),at(78,y)],col)
  }
}

function flag(g:Pixels){
  const rand=random(973)
  const at=(x:number,y:number)=>p(266+x,69-.245*x+y)
  const palette=colors('00855a fff4cf d82c40')
  for(let i=-4;i<100;i++){
    const top=at(i,-3)
    g.rect(top.x,top.y,1,61,navy)
    if(i<0||i>=96)continue
    const col=palette[Math.floor(i/32)]
    for(let y=0;y<54;y++){
      const a=at(i,y)
      g.put(a.x,a.y,tint(col,navy,rand()*.09+(y%9===1?.10:0)))
    }
    if(i%6===0)g.rect(top.x,top.y+56,1,rand()*7,col)
  }
  // Wreath, prickly pear, eagle in profile and curved green serpent.
  const wing=c('74361c'),gold=c('d68c23'),leaf=c('247051')
  for(let j=0;j<17;j++){
    const t=j*Math.PI/16,q=at(48+Math.cos(t)*13,27+Math.sin(t)*12)
    g.oval(q.x,q.y,1,2,j%3?leaf:gold)
  }
  for(let j=0;j<5;j++)g.line(at(47,24),at(51+j*2,14+j*3),wing,3)
  g.poly([at(40,19),at(50,22),at(55,32),at(47,30)],wing)
  g.line(at(45,29),at(53,30),gold,2)
  g.line(at(40,21),at(43,19),gold,2)
  g.line(at(40,21),at(37,24),leaf,2)
  g.line(at(37,24),at(43,28),leaf,2)
  g.line(at(42,32),at(53,33),leaf,3)
  const eye=at(43,20);g.put(eye.x,eye.y,navy)
}

function backWall(g:Pixels){
  const rand=random(1105)
  for(let x=0;x<=wallEnd;x++){
    const base=footing(x),h=106
    g.rect(x,base-h,1,h,street[1])
    for(let j=0;j<h;j++){
      const seam=j%9===0||(x+(j%18<9?9:0))%18===0
      g.put(x,base-j,seam?street[1]:street[rand()>.35?3:4])
    }
    g.rect(x,base-h,1,5,navy)
    g.rect(x,base-h-2,1,3,street[7])
    g.rect(x,base-5,1,6,navy)
  }
  mural(g)
  flag(g)
  // Perforated paper banners strung between the rooftops.
  const at=(x:number)=>p(x,60-.24*x+Math.sin(x/94)*12)
  for(let x=0;x<304;x++)g.line(at(x),at(x+1),navy,2)
  for(let i=0;i<12;i++){
    const x=i*26+3,a=at(x),b=at(x+19)
    const col=paint[i%5]
    g.poly([a,b,p(b.x,b.y+13),p(x+11,a.y+16),p(x,a.y+13)],navy)
    g.poly([a,b,p(b.x,b.y+11),p(x+11,a.y+14),p(x,a.y+12)],col)
    for(let j=0;j<5;j++){
      const phase=j*tau/5
      g.oval(x+9+4*Math.cos(phase),a.y+6+3*Math.sin(phase),1,1,c('feaf74'))
    }
  }
}

// Foreground rails and chain links are drawn after the fans, so that the
// arms reach through the mesh as the crowd rocks it on a score.
function fence(g:Pixels,x0:number,x1:number,base:number,slope:number,h:number,shake:number,bright:boolean){
  const pos=(x:number,y:number)=>p(x,base+(x-x0)*slope-y)
  const y0=(x:number)=>Math.round(base+(x-x0)*slope)
  for(let x=x0;x<x1;x++){
    const dx=Math.round(shake*Math.sin((x-x0)*.039))
    for(let y=0;y<h;y++){
      if((x+dx+y)%12!==0&&(x+dx-y)%12!==0)continue
      const row=y0(x)-y
      if(row<0||row>=g.h)continue
      const col=bright?wire[y%3===0?3:1]:wire[1]
      g.put(x,row,tint(g.a[row*g.w+x],col,.73))
    }
  }
  for(let x=x0;x<=x1;x+=66){
    const a=pos(x,0),b=pos(x,h+7)
    g.line(a,b,navy,6);g.line(a,b,wire[3],4)
    g.line(pos(x-1,3),pos(x-1,h+6),wire[5],1)
    g.oval(b.x,b.y,3,2,wire[2])
  }
  for(const y of [1,h]){
    g.line(pos(x0,y),pos(x1,y),navy,5)
    g.line(pos(x0,y+1),pos(x1,y+1),wire[bright?4:3],2)
    g.line(pos(x0,y+2),pos(x1,y+2),bright?wire[6]:wire[4])
  }
}

// Loose spray strokes and tags across the lower metal panels.
function tags(g:Pixels,start:number,end:number,base:number,slope:number){
  const rand=random(start+113)
  const at=(x:number,y:number)=>p(x,base+slope*(x-start)-y)
  for(let k=start+4;k<end-10;k+=24){
    const ink=paint[Math.floor(rand()*paint.length)]
    const y=rand()*12+12
    const v=[at(k,y+6),at(k+17,y+12),at(k+1,y-5),at(k+19,y+2)]
    for(const [w,col] of [[7,navy],[4,ink],[1,sun]])
      for(let i=0;i<3;i++)g.line(v[i],v[i+1],col,w)
    for(let j=0;j<6;j++){
      const a=at(k+rand()*17,6+rand()*14)
      g.rect(a.x,a.y,1,rand()*4,ink)
    }
  }
}

export function paintPatio(g:Pixels){
  skyline(g)
  concrete(g)
  backWall(g)
  // A steel post closes the mural wall at the gate to the goal court.
  g.rect(wallEnd-5,0,6,103,navy)
  g.rect(wallEnd-4,0,4,102,wire[2])
  g.rect(wallEnd-3,0,1,101,wire[4])
  for(const y of [17,88])g.rect(wallEnd-4,y,4,3,wire[1])
  fence(g,0,82,318,-.48,88,0,true)
  tags(g,0,82,318,-.48)
  // An agave and a few discarded spray cans beside the entrance.
  for(let i=0;i<18;i++){
    const a=tau*i/18, x=26+Math.cos(a)*32, y=304-Math.abs(Math.sin(a))*36
    g.poly([p(22,310),p(x,y),p(32,310)],i%2?c('1a8273'):c('004850'))
    g.line(p(27,308),p(x,y),c('67bd7d'))
  }
  for(const [x,y,col] of [[43,324,rose],[56,318,aqua],[53,327,sun]]){
    g.oval(x+4,y,10,3,street[1])
    g.rect(x-4,y-14,8,15,navy);g.rect(x-3,y-12,5,11,col)
    g.rect(x-3,y-15,5,2,wire[4]);g.rect(x-1,y-17,2,2,wire[2])
    g.rect(x-3,y-9,5,4,wire[6])
  }
}

export const patioRail=(x:number,tick:number,cheer:number)=>
  290+(x-497)*1.05-49-Math.round(3*Math.sin(tick*.6)*cheer)
export function patioFence(g:Pixels,tick:number,cheer:number){
  const rattle=Math.sin(tick*.6)*cheer
  fence(g,497,640,290,1.05,290-patioRail(497,tick,cheer),1.9*rattle,true)
  tags(g,497,640,290,1.05)
  // Paper streamers fly up from behind the rail in the flag's colours.
  const strips=[c('18c789'),wire[6],rose]
  for(let i=0;i<36*cheer;i++){
    const u=(tick*(.01+.001*(i%5))+.618*i)%1
    const x=502+i*31%119+Math.sin(13*u+i)*7
    const rail=patioRail(x,tick,cheer)
    const y=rail-4*u*(1-u)*Math.min(rail-227,45+29*(i%3))*cheer
    const tip=p(x+3*Math.sin(u*14+i),y+5*Math.cos(u*9+i))
    g.line(p(x,y),tip,navy,3)
    g.line(p(x,y),tip,strips[i%3],2)
  }
}
