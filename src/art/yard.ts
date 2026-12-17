import { Pixels, c, colors, point, random, clamp, tint, tau, mix } from './pixels.ts'
import type { Color, Pt } from './pixels.ts'
import { CX, CY, SX, SY, fromScreen, world } from './projection.ts'
import { COURT } from '../preset.ts'

// The sunny and shaded parts of the lawn share a single palette. Small runs of
// adjacent pixels are preferred over single-pixel noise, like a painted DOS map.
const green=colors('213e43 285449 356748 4b7947 638e49 7aa04b 93af52 aabe5c c1cc67 d8d976 e6df89')
const clay=colors('644b3b 876441 a17b49 bc934c cfa754 dbba63 e3c970 e8d885')
const plank=colors('432e33 573831 744735 935635 ab6a3f c58450 d8995a eaae68 f4ca80')
const metal=colors('202338 41475e 718098 a6b4bd d6d7c6 fff5d2')
const leaves=colors('101f34 173649 1b4e4d 27624c 3b794d 589644 86ad49 b0c652 d4d96a')
const ink=c('192438'),shade=c('132442')

export function field(seed:number) {
  const rnd=random(seed),data=Float32Array.from({length:65536},()=>rnd()-.5)
  return (x:number,y:number)=>{
    const i=Math.floor(x),j=Math.floor(y)
    const a=i&255,b=(i+1)&255,v=(j&255)<<8,w=((j+1)&255)<<8
    const tx=x-i,ty=y-j
    return mix(mix(data[v+a],data[v+b],tx),mix(data[w+a],data[w+b],tx),ty)
  }
}

export function turf(g:Pixels) {
  const rnd=random(31791),noise=field(42091)
  for(let y=0;y<g.h;y++){
    let i=y*g.w
    for(let x=0;x<g.w;x++,i++) {
      const broad=noise(x/60,y/38),small=noise(x/13,y/8),tuft=noise(x/4,y/2)
      const p=fromScreen(x,y),r=Math.hypot(p.x,p.y)
      const shade=clamp((y-288+.5*(x-600))/140)*2.8+clamp((110-x-.32*y)/52)*2.2
      const stripe=Math.sin((p.x+.11*p.y)*1.58)>0?.15:-.16
      const value=6.5+broad*2.1+small*1.45+tuft*1.1+(rnd()-.5)*1.12+stripe-shade
      const wear=Math.max(.66-Math.abs(r-7.5),.92-Math.abs(p.x)/4-Math.abs(p.y-11)/4,
        .77-Math.hypot(p.x+.8,p.y+7.6)/2.1, .45-Math.abs(p.x+9)/2)
      const dust=wear+small*.85+tuft*.44+rnd()*.36
      g.a[i]=dust>.91?clay[clamp(Math.floor(value-1),0,7)]:green[clamp(Math.floor(value+(dust>.7?1.2:0)),0,10)]
    }
  }
  for(let i=0;i<14600;i++){
    const x=rnd()*g.w|0,y=rnd()*g.h|0
    const col=g.a[y*g.w+x],level=green.indexOf(col)
    if(level<0){g.span(x,x+1,y,clay[2+(rnd()*5|0)]);continue}
    const light=green[Math.min(10,level+1+(rnd()>.64?1:0))]
    const dark=green[Math.max(0,level-1-(rnd()>.65?1:0))]
    g.span(x-1,x+(rnd()*3|0),y,dark)
    if(i%3===1) {
      g.put(x-1,y-1,dark);g.put(x,y,light)
      g.span(x+1,x+2,y-1,light)
      if(i%4===1)g.put(x+3,y-2,light)
    }
    if(i%25===0) {
      g.put(x+2,y-1,green[9]);g.put(x-2,y-2,green[10])
      g.line(point(x-1,y+1),point(x-4,y-1),light)
    }
  }
}

export function bush(g:Pixels,x:number,y:number,w:number,h:number,seed:number,brightness:number) {
  const rnd=random(seed)
  const leaf=(v:number)=>leaves[clamp(Math.floor(brightness+v),0,leaves.length-1)]
  g.oval(x,y,w*.88,h*.89,leaf(0))
  for(let i=0;i<47;i++){
    const t=i/47*tau
    const u=x+w*Math.cos(t)*.81,v=y+h*Math.sin(t)*.78,r=.15+rnd()*.14
    g.oval(u,v,w*r,h*r,leaf(.5+rnd()*.7))
  }
  for(let k=0;k<5;k++){
    for(let j=0;j<20;j++){
      const t=rnd()*tau,r=rnd()*.7+.12
      const u=x+w*r*Math.cos(t)-w*k*.034,v=y+h*r*Math.sin(t)-h*k*.056
      const l=leaf(k+rnd()*.8)
      for(let m=0;m<20;m++){
        const a=u+(rnd()-.5)*w*.35,b=v+(rnd()-.5)*h*.34
        g.span(a,a+1+rnd()*4,b,l)
        g.span(a+1,a+2+rnd()*3,b-1,l)
        if(m%4===0)g.span(a-2,a,b-2,leaf(k+1))
      }
    }
  }
  for(let i=0;i<w*h*.17;i++) {
    const a=rnd()*tau,t=Math.sqrt(rnd())
    const u=x+w*Math.cos(a)*t,v=y+h*Math.sin(a)*t
    const k=3.5-(u-x)/w-2*(v-y)/h+rnd()*2.3
    const col=leaf(k)
    g.span(u,u+2,v,col); g.span(u+2,u+3,v-1,col)
    if(i%4===0)g.put(u+3,v-2,leaf(k+1))
  }
}

/** Scattered light through the tree at the edge of the yard. */
export function canopy(g:Pixels) {
  const noise=field(95)
  for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++){
    const edge=Math.min(Math.hypot(x*.72,y-267)-52,Math.hypot((x-632)*.72,y-436)-124,
      Math.hypot((x-690)*.72,y-145)-121,Math.hypot((x-12)*.61,y-455)-79)
    if(edge>70)continue
    const scatter=noise(x/27,y/18)*80+noise(x/7,y/4)*42+noise(x/3,y/2)*15
    const t=edge+scatter
    if(t<5){
      const i=y*g.w+x
      g.a[i]=tint(g.a[i],shade,t<-49?.54:t<-25?.4:t<-9?.32:.16)
    }
  }
}

function fence(g:Pixels,x0:number,x1:number,slope:number,base:number,seed:number) {
  const rnd=random(seed),height=83
  const foot=(x:number)=>base+slope*x
  // Board feet recede along the wall, with a cool line of ambient shadow.
  for(let x=x0;x<x1;x++){
    for(let j=0;j<24;j++) {
      const y=Math.round(foot(x)+j)
      if(x<0||x>=g.w||y<0||y>=g.h)continue
      const i=y*g.w+x
      g.a[i]=tint(g.a[i],shade,j<9?.57:j<16?.42:.18)
    }
  }
  for(let i=x0;i<x1;i+=13){
    const col=3+(rnd()*2.9|0),offset=rnd()*5|0,top=foot(i)-height+offset
    for(let u=0;u<13;u++){
      const x=i+u,bevel=u<2?2-u:u>9?u-9:0
      const t=top+u*slope+bevel,h=foot(x)-t+1
      const color=plank[u===0?0:u===1?col+2:u===12?col-1:col+(rnd()>.73?1:0)]
      g.rect(x,t,1,h,color);g.put(x,t,plank[7])
      if(u===0)continue
      for(let j=1;j<4;j++){
        const y=t+2+rnd()*55
        g.rect(x,y,1,rnd()*15+1,plank[Math.max(1,col+(rnd()>.47?-1:1))])
      }
      g.rect(x,foot(x)-12,1,13,plank[col-2])
    }
    if(rnd()>.56){
      const y=foot(i)-30-rnd()*23
      g.oval(i+6,y,2,3,plank[col-1]);g.oval(i+6,y-1,1,2,plank[col-2])
    }
  }
  for(const level of [15,63]){
    const rail=(d:number)=>point(x0,foot(x0)-level+d),end=(d:number)=>point(x1,foot(x1)-level+d)
    g.line(rail(4),end(4),plank[1],5)
    g.line(rail(0),end(0),plank[3],7)
    g.line(rail(-4),end(-4),plank[6],2)
    for(let i=x0;i<x1;i+=13){
      const x=i+6,y=foot(x)-level
      g.put(x,y,plank[0]);g.put(x+1,y-1,plank[7])
    }
  }
  for(let x=x0+26;x<x1;x+=104){
    const y=foot(x)-height-3
    g.rect(x-4,y+1,11,height+5,plank[0]);g.rect(x-4,y,8,height+4,plank[4])
    g.rect(x-4,y,2,height+4,plank[6]);g.rect(x+4,y,2,height+5,plank[2])
    g.rect(x-6,y-3,14,5,plank[2]);g.rect(x-6,y-4,13,3,plank[7])
    g.rect(x-5,y-5,11,2,plank[6])
    for(const t of [21,69]){g.rect(x-1,y+t,2,2,plank[1]);g.put(x-1,y+t,metal[4])}
  }
  for(let x=x0;x<x1;x++){
    const y=foot(x)+rnd()*6
    const b=green[rnd()*4|0]
    g.line(point(x,y),point(x+rnd()*4-2,y-1-rnd()*7),b)
    if(rnd()>.6)g.put(x,y-4,green[4])
  }
}

function pennants(g:Pixels) {
  const palette=colors('ec6842 f9d576 40b8bc e7dbac 425f9d')
  const knot=(x:number)=>point(x,148-x*.697+Math.sin((x-8)*Math.PI/104)*11)
  for(let x=-16;x<258;x+=2){
    const a=knot(x),b=knot(x+2)
    g.line(point(a.x,a.y+2),point(b.x,b.y+2),plank[0],2)
    g.line(a,b,metal[4])
  }
  for(let j=0;j<12;j++){
    const x=j*21-9,a=knot(x),b=knot(x+16)
    const tip=point(a.x+11,a.y+14+(j%3)*2)
    const color=palette[j%palette.length]
    g.poly([a,b,point(tip.x+2,tip.y+4)],plank[1])
    g.poly([a,b,tip],color)
    g.poly([b,point(a.x+10,a.y-7),tip],tint(color,ink,.25))
    g.line(a,b,tint(color,c('fff8dc'),.35))
  }
}

function flowers(g:Pixels,x:number,y:number,w:number,seed:number) {
  const rnd=random(seed),p=colors('ef7c3f fbe877 e76554 fff0ca')
  for(let j=0;j<w*2;j++){
    const u=x+rnd()*w,v=y+rnd()*10,height=2+rnd()*13
    g.line(point(u,v),point(u-2,v-height),leaves[3+(rnd()*4|0)])
    if(j%3===0){
      g.oval(u-2,v-height,1.5,1.2,p[(j/3|0)%4])
      g.put(u-2,v-height,p[1])
    }
  }
}

function box(g:Pixels,p:Pt,w:number,h:number,d:number,main:Color,dark:Color,lit:Color) {
  const a=point(p.x-w/2,p.y),b=point(p.x+w/2,p.y+2)
  const u=point(a.x,a.y-h),v=point(b.x,b.y-h)
  const f=point(v.x+d,v.y-d*.62),e=point(u.x+d,u.y-d*.62)
  g.poly([a,b,v,u],main)
  g.poly([b,v,f,point(b.x+d,b.y-d*.62)],dark)
  g.poly([u,v,f,e],lit)
  g.line(a,b,ink);g.line(b,point(b.x+d,b.y-d*.62),ink)
  g.line(u,v,tint(lit,main,.4))
}

function cooler(g:Pixels,p:Pt) {
  const {x,y}=p
  g.filterOval(x+8,y+1,23,7,v=>tint(v,shade,.53))
  box(g,p,32,15,10,c('d83d3e'),c('94253a'),c('ef6651'))
  box(g,point(x,y-15),34,5,11,metal[4],metal[2],metal[5])
  g.line(point(x-14,y-11),point(x-14,y-2),c('ef6c50'),2)
  g.rect(x-4,y-13,8,3,metal[2]);g.rect(x-3,y-13,6,2,metal[4])
  g.line(point(x+18,y-13),point(x+19,y-6),metal[1],2)
  g.line(point(x+19,y-6),point(x+24,y-9),metal[3],2)
  for(let i=0;i<2;i++){
    const u=x-6+i*8
    g.rect(u-2,y-31,5,9,ink)
    g.rect(u-1,y-32,3,9,i?c('e88727'):c('36a4ab'))
    g.rect(u-1,y-31,1,6,metal[5]);g.rect(u-1,y-34,3,2,metal[4])
  }
}

function stereo(g:Pixels,p:Pt) {
  const {x,y}=p
  g.filterOval(x+6,y+1,24,6,v=>tint(v,shade,.5))
  g.line(point(x-12,y-15),point(x-22,y-40),metal[3])
  g.rect(x-9,y-28,23,3,metal[0]);g.rect(x-9,y-26,3,7,metal[0]);g.rect(x+11,y-26,3,7,metal[0])
  box(g,p,40,19,6,metal[1],metal[0],metal[3])
  g.rect(x-18,y-17,37,3,metal[0]);g.rect(x-15,y-16,23,1,metal[2])
  g.rect(x-10,y-16,3,1,c('ff914d'))
  g.rect(x-5,y-11,10,10,metal[0]);g.rect(x-4,y-9,8,5,metal[3])
  g.rect(x-3,y-8,6,3,metal[1])
  for(const i of [-1,1]){
    const u=x+i*13,v=y-7+i
    g.oval(u,v,6,6,metal[2]);g.oval(u,v,5,5,ink);g.oval(u,v,3,3,metal[0]);g.oval(u-1,v-1,1,1,metal[3])
    g.rect(u,y-20,3,2,metal[0])
  }
}

/** A parked bike with crossed spokes, raised saddle and drop handlebars. */
function bike(g:Pixels,x:number,y:number) {
  const wheel=(u:number,v:number)=> {
    g.arc(u,v,16,16,ink,3);g.arc(u,v,14,14,metal[2])
    for(let j=0;j<6;j++) {
      const a=j*tau/12,dx=Math.cos(a)*14,dy=Math.sin(a)*14
      g.line(point(u-dx,v-dy),point(u+dx,v+dy),metal[2])
    }
    g.oval(u,v,2,2,ink);g.put(u,v,metal[4])
  }
  g.filterOval(x+8,y+21,49,7,v=>tint(v,shade,.35))
  const a=point(x-25,y+8),b=point(x+24,y-8),crank=point(x,y+8)
  const top=point(x+16,y-30),saddle=point(x-9,y-18)
  wheel(a.x,a.y);wheel(b.x,b.y)
  for(const [u,v] of [[a,saddle],[saddle,crank],[a,crank],[saddle,top],[crank,top],[top,b]]){
    g.line(u,v,ink,3);g.line(u,v,c('be4937'),2)
    g.line(point(u.x-1,u.y-1),point(v.x-1,v.y-1),c('fc8e53'))
  }
  g.oval(crank.x,crank.y,5,5,metal[1]);g.oval(crank.x,crank.y,3,3,metal[3])
  g.line(crank,point(x+5,y+15),metal[2],2);g.rect(x+2,y+14,8,3,ink)
  g.line(saddle,point(x-12,y-27),metal[4],2)
  g.line(point(x-17,y-26),point(x-6,y-28),ink,4)
  g.line(top,point(x+13,y-40),metal[3],2)
  g.line(point(x+13,y-40),point(x+25,y-44),metal[4],2)
  g.rect(x+21,y-45,8,3,ink);g.line(point(x+28,y-44),point(x+26,y-39),ink,2)
}

/** Full yard plate, cached once per renderer. Court and people are separate. */
export function paintYard(g:Pixels) {
  turf(g);canopy(g)
  // Neighbor's clapboard siding and kitchen window beyond the left fence.
  for(let y=-4;y<158;y+=8){
    g.line(point(0,y),point(245,y-171),metal[1],8)
    g.line(point(0,y-1),point(245,y-172),metal[2],5)
    g.line(point(0,y+2),point(245,y-169),metal[3])
  }
  g.poly([point(30,-6),point(102,-6),point(102,42),point(30,92)],metal[4])
  g.poly([point(35,-5),point(97,-5),point(97,38),point(35,81)],ink)
  g.line(point(36,53),point(96,11),metal[2],3)
  g.rect(63,-1,3,65,metal[3])
  bush(g,8,80,82,40,521,-1);bush(g,106,11,49,40,163,-1)
  for(let i=0;i<4;i++)bush(g,524+55*i,8,44,36,900+i,-1)
  fence(g,-18,392,-.697,248,716)
  fence(g,373,657,.455,-181,399)
  pennants(g)
  bush(g,-9,223,44,25,394,-1);bush(g,34,217,28,14,684,0)
  flowers(g,0,233,58,50)
  bush(g,284,39,58,29,751,0);bush(g,334,12,58,39,550,0)
  bush(g,411,0,48,26,255,0);bush(g,631,121,44,32,440,0)
  bush(g,642,171,35,35,707,1);flowers(g,617,167,38,121)
  bike(g,73,187)
  cooler(g,world(11.8,7.1));stereo(g,point(28,300))
  for(let i=0;i<4;i++){
    const a=1.12+i*.36
    const p=point(CX+Math.cos(a)*(COURT.ring+1)*SX,CY+Math.sin(a)*(COURT.ring+1)*SY)
    const col=i%2?green[8]:clay[2]
    g.span(p.x-2,p.x+3,p.y,col);g.span(p.x+1,p.x+4,p.y-1,col)
  }
  bush(g,-27,420,46,32,410,0);bush(g,3,474,77,38,325,1)
  bush(g,527,501,71,40,715,0);bush(g,639,461,59,50,940,0)
}
