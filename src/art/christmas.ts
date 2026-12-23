import { Pixels, c, colors, point as p, random, clamp, tint, tau } from './pixels.ts'
import type { Color } from './pixels.ts'
import { field } from './yard.ts'

const ink=c('101831'), ivory=c('fffde2'), amber=c('ffc56b')
const snow=colors('212445 313969 3d5086 5068a0 6284b4 739ac7 88b1d8 9fc5e1 b9ddf1 d8f1f8 fffbf1')
const fir=colors('0a192b 102c35 154340 1b5750 226c54 38845a 5aa55f 93c66f')
const wood=colors('26172f 482039 663033 914338 b55d38 d6793e ee9e52 ffc668')
const red=colors('471934 771832 b32238 e83839 ff5640 ff9263 ffd4a1')
const gold=colors('6e3835 9f4924 c87921 f4a42e ffd451 fff298 fffbce')
const light=colors('ff4051 f9ba31 59ef81 57c9ff ff5589 ffde60')
function glow(g:Pixels,x:number,y:number,w:number,h:number,col:Color,power:number) {
  g.filterOval(x,y,w,h,(a,u,v)=>tint(a,col,power*(1-((u-x)/w)**2-((v-y)/h)**2)**2))
}
function drift(g:Pixels,x:number,y:number,w:number,h:number) {
  g.oval(x,y+1,w+1,h+1,snow[3])
  g.oval(x,y,w,h,snow[6])
  g.oval(x-1,y-1,w*.94,h*.86,snow[8])
  g.oval(x-3,y-h*.43,w*.63,h*.45,snow[9])
}

function clearing(g:Pixels){
  const rnd=random(958),noise=field(4812)
  for(let y=0;y<100;y++)g.span(0,639,y,tint(ink,snow[4],y*.01))
  for(let j=0;j<2;j++)for(let x=-8;x<653;x+=6+rnd()*15){
    const foot=91+j*18+rnd()*23, h=foot-2-rnd()*65
    for(let i=0;i<h;i++){
      const w=i*(.21+.07*Math.cos(i*.36))*(.85+rnd()*.42)
      g.span(x-w,x+w,foot-h+i,snow[2-j])
      g.span(x-w,x-w*.42,foot-h+i,snow[3-j])
    }
  }
  for(let i=0;i<190;i++){
    const x=rnd()*640,y=rnd()*45
    if(rnd()<.16)g.oval(x,y,1,1,snow[4])
    g.put(x,y,rnd()<.15?ivory:snow[5])
  }
  // Wind-packed snow. Compress the drifts along the depth axis of the view.
  for(let x=0;x<640;x++){
    const bank=Math.max(0,Math.round(108-x*.09+14*noise(x/22,0)-Math.max(0,x-306)*2))
    for(let y=bank;y<480;y++){
      const n=noise(x/52,y/19)*1.4+noise(x/11,y/4)*.7+noise(x/3,y/2)*.35
      const moon=Math.hypot((x-309)*.0024,(y-243)*.0039)
      const index=clamp(Math.floor(7.9-4.3*moon+n+rnd()*.32),1,8)
      g.a[y*640+x]=snow[index]
    }
  }
  for(let i=0;i<2100;i++){
    const x=rnd()*640,y=130+rnd()*350
    const col=g.a[(y|0)*640+(x|0)]
    g.span(x,x+rnd()*4,y,tint(col,rnd()<.55?ink:ivory,.16))
    if(i%12===0)g.put(x,y-1,snow[9])
  }
  // Paired impressions where the crowd came in from the right.
  for(let i=0;i<29;i++){
    const x=483+i*4.7+Math.cos(i*.43)*7+18*(i%2),y=208+i*9
    for(const offset of [0,6]){
      g.oval(x,y+offset,3,2,snow[6])
      g.oval(x-1,y-1+offset,3,2,snow[3])
    }
  }
}

function star(g:Pixels,x:number,y:number,r:number){
  glow(g,x,y,r*2.2,r*2.2,gold[4],.47)
  const at=(k:number,scale:number)=>p(x+r*scale*Math.sin(k*tau/10),y-r*scale*Math.cos(k*tau/10))
  for(let i=0;i<10;i++){
    const a=at(i,i%2?.44:1),b=at(i+1,i%2?1:.44)
    g.poly([p(x,y),a,b],gold[i%2?5:3])
    g.line(a,b,gold[2])
  }
  g.oval(x,y,r*.21,r*.21,ivory)
}

// Festoon strands hang in front of the stall and a low fence at the back.
const strands=[[0,42,128,32,12,10],[119,99,296,50,7,15],[293,29,333,20,14,5],
  [464,408,545,429,11,7],[545,429,647,408,14,8]]
function strandY(span:number[],t:number){
  return span[1]+t*(span[3]-span[1])+span[4]*4*t*(1-t)
}
// One soft sweep along the wiring. Each bulb brightens as the wave
// passes and the stars on the two firs catch the same traveling glint.
function twinkle(g:Pixels,x:number,y:number,hue:Color,peak:number){
  if(peak<=.04)return
  const r=Math.round(8+peak*10)
  glow(g,x,y,r,r,hue,peak*.96)
  if(peak<.35)return
  const ray=2+Math.round(peak*6)
  g.span(x-ray+1,x+ray-1,y,ivory)
  g.rect(x,y-ray,1,ray*2+1,ivory)
  if(peak>.8){
    for(const dx of [-3,3])for(const dy of [-3,3])g.put(x+dx,y+dy,ivory)
  }
}
function lights(g:Pixels,tick:number,cheer:number,staticPass:boolean){
  const pulse=(x:number)=>cheer*(.5+.5*Math.cos((tick-x)*.062))**2
  if(cheer){
    twinkle(g,63,66,gold[4],pulse(63))
    twinkle(g,333,15,gold[4],pulse(333))
  }
  for(const span of strands) {
    const [from,,to,,,count]=span
    if(staticPass){
      for(let u=from;u<=to;u++){
        const v=strandY(span,(u-from)/(to-from))
        g.put(u,v,ink);g.put(u,v+1,fir[1])
      }
    }
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,x=Math.round(from+(to-from)*t),y=Math.round(strandY(span,t))+5
      const hue=light[(i+from)%light.length]
      const chase=pulse(x)
      const power=clamp(.74+.12*Math.sin(tick*.025+i*3.2)+chase*.6)
      if(staticPass){
        g.rect(x-1,y-5,3,4,ink)
        glow(g,x,y,9,9,hue,.41)
      }else twinkle(g,x,y,hue,chase)
      g.oval(x,y,2,3,tint(ink,hue,power))
      g.rect(x-1,y-2,2,3,tint(hue,ivory,clamp(power*.91)))
      g.put(x,y+1,ivory)
    }
  }
}

function pine(g:Pixels,x:number,y:number,h:number,base:number,decorated=true) {
  const rnd=random(x*77+23)
  const top=y-h
  glow(g,x,y,base*1.5,17,ink,.68)
  g.rect(x-5,y-h*.4,10,h*.4,wood[0])
  g.rect(x-4,y-h*.4,3,h*.4,wood[3])
  // Each skirt is made from overlapping branches tipped with snow.
  for(let layer=6;layer>=0;layer--){
    const radius=(.28+layer*.12)*base, v=top+h*(.20+layer*.114)
    const peak=v-h*.26
    g.poly([p(x,peak),p(x-radius,v),p(x,v+5),p(x+radius,v)],fir[1])
    for(let side=-1;side<=1;side+=2){
      for(let j=0;j<radius;j+=1.6){
        const u=x+side*j
        const z=v-6*Math.sin(j*.14)+rnd()*5
        const k=clamp(Math.floor(rnd()*2+1+(side<0?1:0)),1,4)
        g.line(p(x,peak+6),p(u,z),fir[k],3)
        for(let a=0;a<7;a++){
          const t=.42+rnd()*.58, px=x+side*j*t,py=peak+6+(z-peak-6)*t
          g.line(p(px,py-2),p(px+side*(rnd()*3+1),py+4),fir[k+(rnd()*3|0)])
        }
      }
    }
    for(let i=0;i<radius*.45;i++){
      const u=(rnd()-.5)*radius*1.75
      const z=v-5-Math.sin(Math.abs(u)*.14)*5+rnd()*2
      g.oval(x+u,z,4,2,snow[4])
      g.span(x+u-4,x+u+2,z-1,snow[8])
      g.span(x+u-3,x+u+1,z-2,snow[9])
    }
    if(!decorated)continue
    for(let u=-radius*.8;u<radius*.8;u++){
      const z=v-9+Math.cos(u/radius*3.6+layer)*4
      g.put(x+u,z,gold[3])
      if(Math.round(u)%10===0) {
        const col=light[Math.floor(rnd()*light.length)]
        glow(g,x+u,z,7,7,col,.59)
        g.oval(x+u,z,2,2,col);g.put(x+u,z-1,ivory)
      }
    }
    for(let j=0;j<1+radius/27;j++){
      const a=x+(j*2/(1+radius/27)-.85)*radius*.7, b=v+1+rnd()*5
      const pal=(j+layer)%3===1?gold:red
      g.oval(a,b,3,3,pal[0]);g.oval(a-.4,b-1,2,2,pal[3]);g.put(a-1,b-2,ivory)
    }
  }
  if(decorated)star(g,x,top-4,base*.19)
}

function cocoa(g:Pixels){
  // A gingerbread stall with a warm counter, peppermint awning and icicles.
  const rnd=random(712),floor=(x:number)=>211-x*.28
  const at=(x:number,h:number)=>p(x,floor(x)-h)
  const bar=(l:number,r:number,h:number,col:Color,w=1)=>g.line(at(l,h),at(r,h),col,w)
  const face=(l:number,r:number,h:number,z:number,col:Color)=>g.poly([at(l,h),at(r,h),at(r,z),at(l,z)],col)
  const post=(x:number,h:number,z:number,col:Color,w=1)=>g.line(at(x,h),at(x,z),col,w)
  glow(g,213,151,137,49,ink,.71)
  // The end wall recedes from the corner to the left, under the gable.
  // The sill and both posts reach the snow along the same line as the wall.
  const end=(x:number,h:number)=>p(x,138+(floor(123)-138)*(x-92)/31-h)
  const beam=(l:number,r:number,h:number,k:number,col:Color,w=1)=>g.line(end(l,h),end(r,k),col,w)
  const peak=p(105,15)
  g.poly([end(92,0),end(92,106),peak,end(123,106),end(123,0)],wood[0])
  g.poly([end(92,106),peak,end(123,106)],wood[2])
  for(let x=94;x<122;x+=4){
    const slope=x<105?(x-92)/13:(123-x)/18
    beam(x,x,106,106+33*slope,wood[1])
  }
  beam(105,105,104,136,wood[0],3)
  beam(92,123,105,105,wood[0],4)
  beam(92,123,103,103,wood[4])
  for(let h=4;h<105;h+=7){
    beam(92,123,h,h,h%3===0?wood[1]:wood[2],4)
    beam(92,123,h+2,h+2,wood[3])
  }
  // Small frosted window on the shaded wall.
  g.poly([end(98,42),end(98,78),end(116,78),end(116,42)],wood[0])
  for(let x=100;x<=114;x++){
    beam(x,x,45,75,gold[x<109?4:3])
    beam(x,x,66,75,amber)
  }
  beam(107,107,44,77,wood[1],2)
  beam(99,115,60,60,wood[1],2)
  beam(101,101,63,73,ivory)
  beam(110,110,48,58,amber)
  glow(g,107,97,15,28,amber,.16)
  beam(96,117,42,42,wood[0],4)
  beam(96,117,44,44,snow[6],2)
  beam(96,116,45,45,snow[9])
  for(const x of [93,122]){
    beam(x,x,0,106,wood[0],4)
    beam(x,x,0,105,wood[3],2)
    beam(x+1,x+1,2,103,wood[5])
  }
  beam(93,122,3,3,wood[0],5)
  beam(93,122,6,6,snow[6],2)
  for(const x of [93,100,107,113,120])drift(g,x,end(x,1).y,7,3)
  face(123,290,0,106,wood[0])
  for(let i=0;i<106;i+=7){
    bar(124,289,i+4,wood[2+(rnd()*2|0)],5)
    bar(124,289,i+6,wood[4])
  }
  // roof and white icing
  for(let i=0;i<60;i++){
    const k=105+i*18/59,b=k+177
    bar(k,b,165-i,red[i%4==0?1:2],2)
    if(i%5===1)bar(k,b,165-i,wood[4])
  }
  bar(105,282,165,snow[8],3)
  bar(105,282,167,snow[10],2)
  g.line(p(89,36),peak,wood[0],5)
  g.line(p(89,34),peak,snow[8],3)
  g.line(peak,end(123,106),wood[0],5)
  g.line(peak,end(123,106),snow[7],2)
  bar(114,300,106,snow[5],9);bar(114,298,109,snow[9],5)
  for(let i=115;i<299;i+=3+rnd()*4){
    post(i,106,100-rnd()*10,snow[6],2)
    post(i,107,100-rnd()*8,snow[9])
  }
  for(let i=0;i<17;i++){
    const a=119+i*10,k=i%2?red:fir
    face(a,a+10,98,85,k[3])
    bar(a+1,a+8,96,k[5],2)
    const u=at(a+5,86)
    g.oval(u.x,u.y,5,5,k[4])
  }
  face(147,274,38,78,wood[0])
  for(let i=0;i<33;i++)bar(150,271,41+i,tint(amber,wood[4],i/34))
  for(let i=0;i<7;i++){
    const x=154+i*18
    post(x,42,75,wood[3],2)
    face(x+2,x+5,48,69,gold[4])
  }
  bar(150,273,59,wood[3],2)
  glow(g,213,99,95,52,gold[5],.21)
  for(const x of [132,281]){
    post(x,4,82,wood[1],10)
    post(x,4,82,wood[5],6)
    for(let j=0;j<8;j++)post(x,4+j*10,9+j*10,red[3],6)
    post(x-2,4,82,wood[7])
  }
  // A row of hot chocolate mugs.
  bar(134,278,39,wood[1],6)
  bar(134,278,42,wood[6],2)
  for(const x of [155,175,224,238,263]){
    const {y}=at(x,45)
    g.arc(x+4,y,2,2,red[1],2)
    g.rect(x-3,y-4,6,6,red[1])
    g.rect(x-2,y-4,3,6,red[3])
    g.span(x-3,x+2,y-4,ivory)
    g.span(x-3,x+2,y-2,red[5])
  }
  const urn=at(198,43)
  for(const dir of [-1,1]){
    g.arc(urn.x+dir*8,urn.y-13,3,4,wood[1],2)
    g.rect(urn.x+dir*5,urn.y-4,2,5,wood[0])
  }
  for(let i=-7;i<=7;i++){
    const level=i< -5?2:i< -3?4:i<0?6:i<4?5:2
    g.rect(urn.x+i,urn.y-18,1,15,wood[level])
  }
  g.oval(urn.x,urn.y-18,8,3,wood[3])
  g.oval(urn.x-1,urn.y-19,6,2,gold[4])
  g.rect(urn.x-2,urn.y-23,4,3,wood[1])
  g.rect(urn.x-1,urn.y-11,3,7,wood[1])
  g.rect(urn.x-2,urn.y-11,6,2,wood[0]);g.put(urn.x-2,urn.y-11,gold[5])
  bar(125,290,4,wood[1],5)
  // Hand-lettered sign under the eave.
  face(177,256,76,101,wood[0])
  face(179,254,78,99,gold[3])
  face(181,252,80,97,red[1])
  const letters=['111100100100111','111101101101111','111100100100111','111101101101111','010101111101101']
  letters.forEach((letter,i)=>{
    for(let j=0;j<letter.length;j++){
      if(letter[j]!=='1')continue
      const x=185+i*14+(j%3)*3, h=95-Math.floor(j/3)*3
      for(let k=x;k<x+3;k++)g.rect(k,floor(k)-h,1,3,ivory)
    }
  })
  for(let x=128;x<284;x++){
    const y=floor(x)-32+10*Math.abs(Math.sin((x-128)*Math.PI/52))
    g.oval(x,y,2,3+rnd()*2,fir[1+(rnd()*3|0)])
    g.span(x-1,x+1,y-3-rnd()*2,fir[4+(rnd()*3|0)])
    if(x%9===0)g.oval(x,y,1,1,gold[4])
  }
  for(const x of [128,180,232,284])bow(g,x,floor(x)-30,6,red)
  glow(g,224,167,115,41,amber,.47)
  for(let u=122;u<=290;u+=4+rnd()*12)drift(g,u,floor(u)-1,6+rnd()*8,2+rnd()*4)
}

function bow(g:Pixels,x:number,y:number,r:number,pal:Color[]){
  for(const side of [-1,1]){
    g.poly([p(x,y),p(x+side*r*.6,y+r*1.64),p(x+side*r*.8,y+r),p(x+side*r*1.3,y+r*1.4),p(x+side*r*.34,y)],pal[2])
    const loop=[p(x,y),p(x+side*r,y-r*.7),p(x+side*r*1.25,y+r*.52)]
    g.poly(loop,pal[3]);g.line(loop[0],loop[1],pal[5])
    g.line(p(x,y),p(x+side*r*.94,y+1),pal[1],2)
  }
  g.oval(x,y,r*.35,r*.4,pal[1])
  g.oval(x-1,y-1,r*.25,r*.24,pal[5])
}

function candy(g:Pixels,x:number,y:number,h:number,dir:number){
  const r=h*.17,w=h*.065,cy=y-h+r
  const mid=x+r*dir
  glow(g,x+9,y+2,31,7,ink,.71)
  // Wrap the stripe around the bend and shade across the round section.
  for(let u=-w;u<=2*r+w;u++)for(let v=-r-w;v<=h-r;v++){
    const t=v<0?Math.hypot(u-r,v)-r:u<r?-u:u-r*2
    if(Math.abs(t)>w || (v>7&&u>r))continue
    const arc=v<0?Math.atan2(-v,r-u)*r:u<r?-v:Math.PI*r+v
    const stripe=Math.floor((arc+t*.66)/(h*.078))
    const s=t/w
    const white=stripe%2===0
    const i=Math.abs(s)>.89?0:s<-.52?1:s<-.24?2:s<.34?3:s<.68?4:2
    g.put(x+u*dir,cy+v,white?snow[[1,5,7,9,10][i]]:red[[0,1,2,3,5][i]])
  }
  g.oval(mid,cy-r-w+1,r*.55,w*.32,snow[9])
  g.oval(mid+dir*r,cy+7,w,2,red[0])
  g.oval(mid+dir*r,cy+6,w-1,1,red[2])
  bow(g,x,y-h*.56,h*.097,fir)
  drift(g,x,y,14,5)
}

function gift(g:Pixels,x:number,y:number,w:number,h:number,pal:Color[],band:Color[]){
  const k=Math.round(w*.23),top=y-h
  glow(g,x+w*.5,y,w,8,ink,.65)
  g.rect(x-1,top-1,w+2,h+2,ink)
  g.rect(x,top,w,h,pal[3])
  g.poly([p(x+w,top),p(x+w+k,top-4),p(x+w+k,y-4),p(x+w,y+1)],pal[1])
  g.poly([p(x,top),p(x+k,top-4),p(x+w+k,top-4),p(x+w,top+1)],pal[5])
  g.rect(x,top+3,w,2,pal[1])
  g.rect(x-1,top,w+2,3,pal[4])
  const center=x+(w>>1)
  g.rect(center-2,top,5,h,band[3])
  g.rect(center-1,top,2,h,band[5])
  g.line(p(center,top),p(center+k,top-4),band[5],4)
  for(const dir of [-1,1]){
    g.arc(center+3+dir*4,top-6,4,3,band[1],3)
    g.arc(center+3+dir*4,top-7,4,3,band[4],2)
  }
  g.oval(center+3,top-4,2,2,band[5])
}

function hedge(g:Pixels){
  const rnd=random(253)
  for(let x=-12;x<347;x+=4){
    const y=158-x*.171
    for(let j=0;j<8;j++){
      const z=y-rnd()*36
      g.oval(x,z,8,7,fir[1+(rnd()*3|0)])
      g.span(x-3,x+2,z-6,fir[4])
    }
    if(rnd()>.75)drift(g,x,y-39,5,2)
  }
  for(let i=0;i<24;i++){
    drift(g,i*15,163-i*2.55,14,5+rnd()*7)
  }
}

export function paintChristmas(g:Pixels){
  clearing(g)
  hedge(g)
  // A snow-dusted evergreen at the end of the hedge hides the skyline
  // where the lane beside the stall opens out onto the court.
  pine(g,343,77,152,23,false)
  pine(g,333,120,101,31)
  cocoa(g)
  pine(g,63,206,136,57)
  candy(g,295,131,77,1)
  gift(g,95,197,22,19,fir,gold)
  gift(g,73,211,27,17,gold,red)
  gift(g,17,214,27,23,red,gold)
  gift(g,44,222,18,14,fir,red)
  candy(g,618,275,49,1)
  candy(g,24,436,125,1)
  gift(g,10,467,36,28,fir,gold)
  gift(g,48,460,21,24,gold,red)
  gift(g,31,478,29,21,red,gold)
  const rnd=random(2195)
  for(let x=438;x<660;x+=10+rnd()*24)drift(g,x,469+Math.sin(x*.1)*6,27,6+rnd()*11)
  for(const [x,y] of [[464,408],[545,429],[640,411]]){
    g.rect(x-5,y-4,10,43,wood[0])
    g.rect(x-4,y-4,7,43,red[2])
    g.rect(x-3,y-4,2,43,red[4])
    drift(g,x,y-4,8,3)
    drift(g,x,y+38,12,4)
  }
  for(let x=430;x<=655;x++){
    const y=476+Math.sin(x*.08)*8+rnd()*13
    g.oval(x,y,7,9,fir[1+(rnd()*3|0)])
    for(let k=0;k<4;k++){
      const b=y-4-rnd()*11
      g.line(p(x,y),p(x+6,b),fir[3+(rnd()*4|0)])
      if(rnd()<.2)g.span(x+1,x+5,b+2,snow[8])
    }
    if(x%13===0)g.oval(x,y-2,2,2,red[4])
  }
  bow(g,545,433,8,red)
  lights(g,0,0,true)
}

// Replay ticks drive all twinkling and snowfall. No new random samples per frame.
const flakes=(()=>{
  const rnd=random(121225)
  return Array.from({length:210},()=>({x:rnd()*680,y:rnd()*500,s:.1+rnd()*.27}))
})()
export function animateChristmas(g:Pixels,tick:number,cheer:number){
  lights(g,tick,cheer,false)
  for(const f of flakes){
    const y=(f.y+tick*f.s)%500
    const x=(f.x+tick*f.s*.3+Math.sin(y*.07+f.x)*4+10)%680-20
    // The active mat and goal mouth stay clear of distracting white flecks.
    if(((x-264)/186)**2+((y-300)/112)**2<1 || x>359&&y<225)continue
    g.put(x,y,snow[f.s>.26?10:8])
    if(f.s>.29)g.span(x-1,x,y+1,snow[9])
  }
}
