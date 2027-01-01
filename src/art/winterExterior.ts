import { clamp, colors, mix, Pixels, point as p, random, tau, tint } from './pixels.ts'
import type { Color } from './pixels.ts'
import { glyphRuns } from '../ui/pixel.ts'

// Night helicopter shot. The roof, facade and surrounding plaza share
// concentric ellipses so each radial support meets its matching roof joint.
const [ink,night,indigo,steel,blue,sky,aqua,ice,white,ochre,amber,gold,cream,red]=
  colors('050d24 0d1c41 142f5c 224780 3065a1 518ed3 53daff abe4ff f5ffff 9b5033 ee8d39 ffc447 fff1a9 f63c48')
const side=[-1,1],cx=320
const oval=(a:number,w:number,h:number,y:number)=>p(cx+w*Math.sin(a),y+h*Math.cos(a))
const glow=(g:Pixels,x:number,y:number,w:number,h:number,c:Color,a=.75)=>{
  g.filterOval(x,y,w,h,(old,u,v)=>tint(old,c,a*clamp(1-((u-x)/w)**2-((v-y)/h)**2)**2))
}
function lamp(g:Pixels,x:number,y:number,r:number,c:Color){
  glow(g,x,y,r*1.6,r,c)
  g.span(x-1,x+1,y,white)
  g.put(x,y-1,cream)
}

function city(g:Pixels){
  const rand=random(343)
  for(let y=0;y<170;y++)g.span(0,639,y,tint(ink,sky,(y/170)**1.3))
  for(let i=0;i<254;i++)g.put(rand()*640,rand()*94,rand()>.85?white:sky)
  for(let layer=0;layer<2;layer++){
    let last=95
    for(let i=0,x=-41;x<660;i++){
      const w=22+rand()*47,h=layer*18+24+rand()*46
      const light=layer?steel:sky,shade=layer?night:indigo
      g.poly([p(x,last),p(x+w,h),p(x+w*2,135),p(x,138)],shade)
      g.poly([p(x,last),p(x+w,h),p(x+w*.73,h+29),p(x+w*.81,h+16),p(x+w*.56,h+27)],light)
      last=h;x+=w
    }
  }
  for(let i=0;i<3;i++){
    for(let x=-7;x<640;){
      const w=Math.floor(7+rand()*(11+i*8)),h=Math.floor(12+rand()*rand()*63)
      const y=112+19*i-h,lit=rand()<.45?amber:ice
      g.rect(x,y,w,h+21,i===1?ink:night)
      g.rect(x,y,w*.24,h+21,indigo)
      g.span(x,x+w,y,blue)
      if(h>46){
        g.rect(x+w*.54,y-13,1,13,steel)
        g.rect(x+3,y-5,w*.5,5,indigo)
        g.put(x+w*.54,y-14,red)
      }
      for(let j=3;j<h;j+=4)for(let u=2;u<w-1;u+=4)
        if(rand()>.45)g.rect(x+u,y+j,2,i===2?2:1,tint(steel,lit,rand()*.8))
      x+=w+1
    }
  }
  for(let i=0;i<1300;i++)g.put(rand()*640,125+rand()*42,rand()>.5?gold:blue)
  for(const d of side){
    for(let i=0;i<22;i++){
      const x=cx+d*(240+i*4)
      fir(g,x,175+rand()*7,.45+rand()*.43)
    }
    // Light spilling onto the snow from the side entrances.
    for(let i=0;i<4;i++){
      const x=cx+d*(246+i*13),y=252-i*17
      glow(g,x,y,26,8,ice,.76)
      g.rect(x,y-18,1,19,ink)
      lamp(g,x,y-18,10,cream)
    }
  }
}

function fir(g:Pixels,x:number,y:number,k:number){
  const rand=random((x*97+y)|0)
  g.oval(x+4*k,y,k*10,2*k,steel)
  g.rect(x-k,y-6*k,2*k,6*k,night)
  for(let i=0;i<4;i++){
    const w=(10-1.7*i)*k,b=y-(3+i*7)*k
    for(const d of side){
      g.poly([p(x,b-17*k),p(x+d*w,b),p(x,b-1)],d<0?indigo:ink)
      g.poly([p(x,b-17*k),p(x+d*w*.93,b-4*k),p(x+d*w*.42,b-7*k),p(x,b-(4+rand()*4)*k)],d<0?ice:sky)
    }
  }
}

function plaza(g:Pixels){
  const rand=random(514)
  for(let y=159;y<480;y++){
    g.span(0,639,y,tint(blue,sky,(y-159)/320))
    for(let i=0;i<144;i++){
      const u=rand()*640
      g.span(u,u+rand()*5,y,rand()<.45?blue:sky)
    }
  }
  // Ring road, snowbanks, street lamps and the avenue to the doors.
  for(const [r,col] of [[251,ice],[246,steel],[239,night],[214,indigo],[210,ice],[207,sky],[195,blue]] as const)
    g.oval(cx,193,r*1.78,r,col)
  for(let i=0;i<94;i++){
    const a=(i-47)/52
    const u=oval(a,401,227,193)
    g.line(u,oval(a+.01,401,227,193),sky)
    if(i%2===0)continue
    const car=oval(a,419,235,193),clr=[red,ice,steel,gold,blue][i%5]
    g.rect(car.x-7,car.y-4,14,6,ink);g.rect(car.x-6,car.y-6,12,5,clr)
    g.rect(car.x-4,car.y-5,6,3,night)
    g.put(car.x+6,car.y,red);lamp(g,car.x-7,car.y,5,cream)
  }
  g.poly([p(200,284),p(440,284),p(564,480),p(76,480)],ice)
  g.poly([p(214,284),p(426,284),p(539,480),p(101,480)],blue)
  for(let i=-7;i<=7;i++){
    const x=320+i*15
    g.line(p(x,287),p(320+i*31,480),steel)
    glow(g,x,327,14,60,i%3?ice:gold,.45)
  }
  for(let i=0;i<11;i++){
    const y=305+i*4,w=99+i*3
    g.span(320-w,320+w,y,ice)
    g.span(320-w,320+w,y+2,steel)
  }
  // Small groups heading for the gates establish the scale of the plaza.
  for(let i=0;i<11;i++){
    const x=232+rand()*171,y=319+rand()*59
    for(let j=0;j<2+i%2;j++){
      const u=x+j*5,v=y+rand()*4
      g.line(p(u,v),p(u+2,v+4),indigo,2)
      g.rect(u-1,v-6,3,6,ink)
      g.rect(u-1,v-5,3,3,[red,steel,night,gold,indigo][(i+j)%5])
      g.put(u,v-6,cream)
    }
  }
  for(const d of side){
    for(let i=0;i<50;i++){
      const a=.5+rand()*.82
      const q=oval(a*d,316+rand()*65,162+rand()*43,191)
      fir(g,q.x,q.y,.4+rand()*.43)
    }
    for(let i=0;i<8;i++){
      const q=oval(d*(.41+i*.12),385,207,193)
      g.rect(q.x,q.y-20,2,21,night)
      glow(g,q.x,q.y,17,6,amber,.72)
      lamp(g,q.x,q.y-20,11,gold)
    }
    for(let i=0;i<15;i++)fir(g,320+d*(199+rand()*138),454+rand()*48,1+rand()*1.6)
  }
}

function facade(g:Pixels){
  const rand=random(15)
  g.oval(cx,224,259,95,steel)
  g.oval(cx,220,253,95,night)
  // Three floors of amber concourse lights behind vertical steel piers.
  for(let i=-42;i<42;i++){
    const a=i*Math.PI/84,b=(i+1)*Math.PI/84
    const face=(t:number,y:number)=>oval(t,247-y*.095,84,y+157)
    const strip=(u:number,v:number,col:Color)=>g.poly([face(a,u),face(a,v),face(b,v),face(b,u)],col)
    strip(0,70,i%2?indigo:steel)
    for(const j of [5,27,50]){
      strip(j,j+15,night)
      strip(j+1,j+9,rand()<.76?tint(ochre,gold,rand()):blue)
      strip(j+1,j+3,rand()>.3?cream:ice)
      const w=face((a+b)/2,j)
      g.rect(w.x,w.y,1,15,ink)
      strip(j+15,j+17,sky)
    }
    for(const [offset,col] of [[0,ink],[.009,blue],[.014,ice]] as const)
      g.line(face(a+offset,0),face(a+offset,70),col,i%4===0?4:1)
  }
  for(const y of [22,45,67]){
    g.arc(cx,157+y,250-y*.095,86,night,6,0,Math.PI)
    g.arc(cx,157+y-1,250-y*.095,86,ice,2,0,Math.PI)
    g.arc(cx,157+y+1,250-y*.095,86,sky,1,0,Math.PI)
  }
  for(let i=-8;i<=8;i++){
    const top=oval(i*.185,254,88,156),foot=oval(i*.185,265,94,221)
    g.line(top,foot,ink,9)
    g.line(top,foot,sky,5)
    g.line(p(top.x-2,top.y),p(foot.x-2,foot.y),ice,2)
    glow(g,foot.x,foot.y,11,4,aqua)
  }
  // Grand entrance with lit door bays and a projecting snow-covered canopy.
  g.rect(220,274,200,38,ink)
  for(let i=0;i<11;i++){
    const x=224+i*18
    g.rect(x,285,14,23,steel)
    g.rect(x+1,286,12,19,amber)
    g.rect(x+1,286,12,7,cream)
    g.rect(x+6,286,2,20,indigo)
    g.rect(x,303,14,3,ochre)
    glow(g,x+7,310,14,7,gold,.65)
  }
  g.poly([p(216,270),p(424,270),p(443,287),p(197,287)],ice)
  g.rect(197,286,246,7,night)
  g.rect(197,286,246,2,aqua)
  for(let i=0;i<24;i++)g.rect(201+i*10,290,6,2,cream)
}

function roof(g:Pixels){
  // Nested tiers inside an open roof with an icy field far below.
  const r=random(851)
  g.oval(cx,156,259,91,ink)
  g.oval(cx,151,261,91,ice)
  g.oval(cx,152,261,88,steel)
  for(let j=0;j<4;j++){
    g.oval(cx,164,210-j*19,82-j*7,night)
    for(let i=0;i<5800;i++){
      const a=tau*r(),w=204-j*19+r()*15
      g.put(cx+w*Math.sin(a),164+w*.39*Math.cos(a),[blue,steel,sky,amber,ink,ice][i%6])
    }
    g.arc(cx,164,194-j*19,76-j*7,j%2?gold:aqua,2)
  }
  g.oval(cx,174,139,54,blue)
  g.oval(cx,174,137,52,sky)
  g.arc(cx,174,121,44,ice,2)
  glow(g,320,174,127,47,ice,.78)
  g.oval(cx,174,49,16,night)
  g.arc(cx,174,49,16,aqua,2)
  for(let i=0;i<16;i++){
    const a=tau*i/16,x=320+47*Math.sin(a),y=178+16*Math.cos(a)
    g.rect(x,y-3,1,7,indigo)
  }
  g.oval(cx,170,50,17,ink)
  g.arc(cx,170,50,17,white,2)
  g.arc(cx,169,46,15,aqua)
  // The small climbing frame and trampoline inside the bowl.
  const pin=p(351,136)
  g.oval(354,151,21,5,blue)
  for(let i=0;i<6;i++){
    const low=(a:number)=>p(351+19*Math.sin(a),150+5*Math.cos(a))
    const high=(a:number)=>p(351+13*Math.sin(a),141+4*Math.cos(a))
    const a=i*tau/6,b=a+tau/6
    if(i===4||i===5){
      g.poly([high(a+.52),high(b+.52),low(b),low(a)],tint(steel,aqua,.58))
      g.poly([high(a+.52),high(b+.52),low(b)],tint(indigo,aqua,.33))
      g.line(high(a+.52),low(b),aqua)
    }
    g.line(low(a),high(a+.52),indigo,2)
    g.line(low(b),high(a+.52),steel,2)
    g.line(low(b),high(a+.52),gold)
    g.line(high(a+.52),high(b+.52),gold,2)
    g.line(high(a+.52),pin,blue,2)
    g.line(low(a),low(b),steel)
    g.put(low(a).x,low(a).y,cream)
  }
  // A faceted, folded roof deck. The far rim is raised and the front
  // lip conceals the near seating just as it does from an aerial camera.
  const eave=(a:number)=>oval(a,260,86,149),rim=(a:number)=>oval(a,178,52,137)
  for(let i=0;i<80;i++){
    const a=tau*i/80,b=tau*(i+1)/80,f=eave(a),h=rim(a)
    const shade=clamp(.36+Math.sin(i*.38)*.21+.26*Math.cos(a))
    g.poly([f,h,rim(b),eave(b)],tint(steel,ice,shade))
    g.poly([f,rim(b),eave(b)],tint(blue,ice,.52+Math.cos(a)*.19))
    g.line(f,h,indigo,2)
    g.line(p(f.x+1,f.y-1),p(h.x+1,h.y-1),white)
    if(!(i%4)){
      const apex=oval(a,246,78,119)
      g.line(f,apex,night,2);g.line(apex,h,white)
    }
  }
  for(const [x,y,h,c,w] of [[260,149,86,white,2],[260,152,86,aqua,2],[257,158,87,gold,2],
    [178,137,52,ink,4],[178,136,52,white,2],[179,140,52,aqua,2]] as const)g.arc(cx,y,x,h,c,w)
  for(let i=0;i<80;i++){
    const a=tau*(i+.04)/80,b=tau*(i+.92)/80
    g.line(oval(a,256,86,155),oval(b,256,86,155),i%5===0?gold:white,2)
    const flood=oval(a,178,52,143)
    g.line(flood,oval(b,178,52,143),i%3?white:ice,2)
    if(i%4===0)glow(g,flood.x,flood.y,19,10,aqua,.54)
  }
}


function marquee(g:Pixels){
  const panel=(w:number,t:number,b:number,col:Color)=>g.poly([
    p(cx-w,t),p(cx+w,t),p(cx+w-15,b),p(cx-w+15,b)
  ],col)
  panel(150,232,284,ink)
  panel(147,234,282,gold)
  panel(144,236,280,steel)
  panel(141,238,278,night)
  panel(138,240,258,indigo)
  for(const d of side)for(let i=0;i<4;i++)lamp(g,cx+d*(138-i*3),241+i*10,6,cream)
  for(const [i,l] of [...'WINTERDOME'].entries()){
    const x=200+i*24
    glow(g,x+10,257,25,21,aqua,.27)
    for(const [u,v,w] of glyphRuns(l)){
      const a=x+u*4+Math.round((6-v)*.6),b=244+v*4
      g.rect(a-1,b+2,w*4,4,blue)
      g.rect(a,b,w*4,4,v<4?white:tint(ice,aqua,(v-4)/3))
    }
  }
}

const towers=[[120,93],[213,61],[427,61],[520,93]]
function lights(g:Pixels){
  for(const [x,y] of towers){
    for(const d of side){
      g.line(p(x+d*5,y),p(x+d*9,y+25),ink,3)
      g.line(p(x+d*5,y),p(x-d*8,y+24),sky)
    }
    g.rect(x-20,y-8,40,18,ink)
    g.rect(x-19,y-7,38,15,blue)
    glow(g,x,y,48,31,aqua,.69)
    for(let i=-2;i<=2;i++)for(const h of [-3,3]){
      g.rect(x+i*7-2,y+h-2,5,4,white)
      glow(g,x+i*7,y+h,10,7,white,.56)
    }
  }
}

function effects(g:Pixels,tick:number){
  for(const [x,y] of towers){
    const slope=Math.sin(tick*.024+x*.013)*1.22
    for(let i=0;i<y;i++){
      const t=i/y,w=mix(3,26,t),u=x+slope*i
      for(let a=Math.max(0,Math.ceil(u-w));a<=u+w&&a<640;a++){
        const index=(y-i)*640+a
        g.a[index]=tint(g.a[index],ice,(.56-.45*t)*(1-Math.abs(a-u)/w))
      }
    }
  }
  for(const d of side)for(let i=0;i<3;i++){
    const x=cx+d*(143+i*47),y=349-i*22,h=y-61
    g.rect(x-1,h,3,61,night)
    g.rect(x,h,1,61,ice)
    g.rect(x-5,y-2,11,4,indigo)
    lamp(g,x,h,5,cream)
    for(let j=0;j<33;j++){
      const b=h+4+Math.round(Math.sin(j*.19-tick*.12+i)*j*.119),a=x+(j+1)*d
      const col=i===1?gold:red
      g.rect(a,b,1,18,tint(col,ink,.13+.13*Math.cos(j*.19-tick*.12+i)))
      g.rect(a,b+1,1,1,white)
      g.rect(a,b+15,1,1,cream)
      g.rect(a,b+5+Math.abs(14-j)*.45,1,3,white)
    }
  }
  const rand=random(579)
  for(let i=0;i<310;i++){
    const k=rand(),x=(rand()*640+tick*k*.42)%640,y=(rand()*480+tick*(.3+k*1.14))%480
    g.rect(x,y,k>.85?2:1,k>.93?2:1,k>.65?white:ice)
  }
}

let plate:Pixels|undefined
let frame:{g:Pixels;image:ImageData}|undefined
export function winterExterior(c:CanvasRenderingContext2D,tick:number){
  if(!plate){
    const g=plate=new Pixels()
    plaza(g);city(g);facade(g);roof(g);lights(g);marquee(g)
  }
  if(!frame){
    const image=c.createImageData(640,480)
    frame={image,g:new Pixels(640,480,new Uint32Array(image.data.buffer))}
  }
  frame.g.a.set(plate.a)
  effects(frame.g,tick)
  c.putImageData(frame.image,0,0)
}
