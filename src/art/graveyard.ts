import { Pixels, colors, point as p, random, tau, tint, clamp } from './pixels.ts'
import type { Pt } from './pixels.ts'
import { field } from './yard.ts'
import { reaction } from './crowd.ts'
import type { CrowdState } from '../game/atmosphere.ts'

const night=colors('0d0f28 18163d 2b2458 4a3778 684991 825595 a76c9d d994ac')
const moon=colors('6a77b5 81add1 97deda c1eee1 eaf6d9 fffdde')
const slate=colors('121027 242044 363264 4d5181 626e9a 8699b7 b4ccd3 defae4')
const grass=colors('10142c 181d3e 1f2952 253b62 295071 356681 4f8294 6e9ba7 8eb8b5')
const flame=colors('4e2052 b44063 f47647 ffbd5a fff0aa fffdd5')
const witch=colors('154454 137a8a 15b9b5 5bede0 d7ffec')
const skyX=224,skyY=73
const horizon=(x:number)=>114+Math.cos(x*.025)*5

function moonrise(g:Pixels){
  const rnd=random(710),noise=field(575)
  for(let y=0;y<125;y++)for(let x=0;x<640;x++){
    const q=Math.hypot(x-skyX,y-skyY)
    const rim=clamp((151-q)/112)
    const level=1+y/25+noise(x/33,y/7)*.8+rnd()*.3
    const col=night[Math.floor(level)]
    const haze=tint(col,moon[2],Math.floor(rim*rim*20)*.045)
    g.put(x,y,haze)
  }
  for(let j=0;j<260;j++){
    const x=rnd()*640,y=rnd()*105,col=rnd()<.28?moon[3]:slate[5]
    if(j%20===0){g.rect(x-2,y,5,1,col);g.rect(x,y-2,1,5,col)}
    g.put(x,y,moon[5])
  }
  // Cratered disc with the bright side facing left.
  g.oval(skyX,skyY,45,45,moon[3])
  g.oval(skyX-1,skyY-1,44,44,moon[5])
  g.filterOval(skyX,skyY,43,43,(_,x,y)=>{
    const d=Math.hypot(x-skyX+22,y-skyY+12)
    const maria=noise(x/13,y/15)+noise(x/4,y/6)*.47+noise(x/3,y/3)*.17
    return moon[clamp(Math.floor(5.5-1.28*d/80+maria*1.65),3,5)]
  })
  for(const [x,y,r] of [[21,-18,8],[11,-23,4],[34,1,3],[24,12,7],[-23,19,6],[-18,9,2],[-26,-8,4]]){
    g.oval(x+skyX,y+skyY,r,r,moon[3])
    g.arc(x+skyX,y+skyY,r,r,moon[4],1,2,4.2)
  }
  // Long, wind-stretched ribbons of cloud cross the lower half of the moon.
  for(const [x,y,w] of [[165,62,71],[280,84,83],[175,93,74],[315,41,66],[64,59,70],[70,16,90]]){
    for(let k=0;k<10;k++){
      const u=x+(rnd()-.5)*w,v=y+rnd()*8
      const r=6+rnd()*w*.32
      g.filterOval(u,v,r,1+rnd()*1.8,col=>tint(col,night[k%2?4:5],.28))
      if(k===3)g.span(u-r,u+r,v+2,moon[2])
    }
  }
  // A succession of distant ridges and cypress silhouettes.
  for(let d=0;d<3;d++){
    for(let x=0;x<640;x++){
      const top=horizon(x)-16+d*8+(noise(x/30,d)*13+noise(x/7,d)*5)-8*Math.cos(x*.018+d)
      const color=d===0?night[4]:d===1?night[3]:night[2]
      g.rect(x,top,1,134-top,color)
      if(rnd()>.74)g.oval(x,top-2,1+rnd()*3,4+rnd()*(d*5),color)
    }
  }
}

function lawn(g:Pixels){
  const rand=random(514),noise=field(612)
  for(let x=0;x<640;x++){
    for(let y=0;y<480;y++){
      const light=clamp(1-Math.abs(x-skyX-(y-100)*.22)/(50+y*.45))
      const dark=clamp((y-378+Math.abs(x-279)*.19)/122)
      const n=2.5*noise(x/49,y/36)+1.4*noise(x/14,y/6)+noise(x/3,y/2)
      const value=3.8+light*2.1-dark*2.4+n+rand()*.74
      g.put(x,y,grass[clamp(Math.floor(value),0,8)])
    }
  }
  for(let k=0;k<14000;k++){
    const x=rand()*640|0,y=rand()*480|0,m=grass.indexOf(g.a[x+640*y])
    if(m<0)continue
    g.span(x,x+rand()*3,y,grass[Math.max(0,m-1)])
    if(k%3===0){
      const edge=grass[Math.min(8,m+1)]
      g.span(x,x+1,y-1,edge);g.put(x+2,y-2,edge)
    }
  }
}

function chapel(g:Pixels){
  const rand=random(425)
  // Carved lancet windows, high above the terraces.
  const arch=(x:number,y:number,w:number,h:number)=>{
    for(let i=0;i<3;i++){
      const d=w-i,z=y-h+i
      g.rect(x-d,z+5,2*d+1,h-5, [slate[4],night[0],flame[3]][i])
      g.poly([p(x-d,z+5),p(x,z),p(x+d,z+5)],[slate[4],night[0],flame[2]][i])
    }
    g.rect(x,y-h+6,1,h-4,night[1]);g.rect(x-w+1,y-6,2*w,1,night[1])
  }
  // Nave and slate roof.
  g.rect(33,72,105,51,night[1])
  g.poly([p(20,80),p(63,46),p(117,46),p(150,79)],night[0])
  g.line(p(116,45),p(148,78),slate[4],2)
  for(let j=0;j<5;j++){
    const x=42+j*21
    g.rect(x+7,81,3,44,night[2]);g.rect(x+8,81,1,44,night[3])
    arch(x,102,5,18)
  }
  g.rect(61,38,39,80,night[0]);g.rect(63,42,35,77,night[2])
  g.rect(64,42,6,78,night[1]);g.rect(97,42,3,74,slate[3])
  for(let i=0;i<110;i++){
    const x=64+rand()*32,y=43+rand()*62
    g.span(x,x+rand()*3,y,rand()<.5?night[1]:slate[2])
  }
  g.poly([p(56,46),p(80,-7),p(106,46)],night[0])
  g.poly([p(80,-7),p(106,46),p(94,43)],slate[2])
  g.rect(58,44,46,4,night[1]);g.rect(58,44,46,1,slate[4])
  for(const x of [74,89])arch(x,74,6,23)
  g.rect(60,78,43,3,night[0]);g.rect(60,77,43,1,slate[3])
  g.oval(82,92,10,10,night[0]);g.oval(82,92,8,8,flame[3])
  for(let i=0;i<8;i++)g.line(p(82,92),p(82+Math.cos(tau*i/8)*8,92+Math.sin(tau*i/8)*8),night[0])
  g.oval(82,92,3,3,flame[2]);g.arc(82,92,8,8,night[1])
}

// Crooked limbs fork into tapered, angular silhouettes.
function elm(g:Pixels,x:number,y:number,h:number,dir:number){
  const rand=random(517+x)
  const twig=(q:Pt,angle:number,len:number,w:number,n:number)=>{
    const mid=p(q.x+Math.sin(angle)*len*.55,q.y-Math.cos(angle)*len*.55)
    const bend=angle+rand()*.9-.45
    const tip=p(mid.x+Math.sin(bend)*len*.55,mid.y-Math.cos(bend)*len*.55)
    g.line(q,mid,night[0],w);g.line(mid,tip,night[0],Math.max(1,w-1))
    if(w>=4){
      for(const [a,b] of [[q,mid],[mid,tip]]){
        const dx=dir*(w*.5-1)
        g.line(p(a.x+dx,a.y),p(b.x+dx,b.y),slate[3])
        g.line(p(a.x+dx*.45,a.y),p(b.x+dx*.45,b.y),night[2])
      }
    }
    if(n===0)return
    twig(tip,bend-.36+rand()*.43,len*.76,Math.max(1,Math.floor(w*.72)),n-1)
    twig(tip,bend+.35+rand()*.51,len*.71,Math.max(1,w>>1),n-1)
    if(n>2)twig(mid,angle-.76,len*.65,Math.max(1,w>>1),n-2)
  }
  for(let i=0;i<6;i++){
    const root=p(x+rand()*72-33,y+rand()*10)
    g.poly([p(x-12,y-3),p(x,y-24),p(x+11,y-4),root],night[0])
  }
  twig(p(x,y),dir*.22,h*.31,18,6)
  twig(p(x,y-32),dir*1.02,h*.24,8,4)
}

function rail(g:Pixels,x0:number,x1:number,y:number,slope:number){
  const at=(x:number,off:number)=>p(x,y+(x-x0)*slope-off)
  for(const level of [10,27]){
    g.line(at(x0,level),at(x1,level),night[0],4)
    g.line(at(x0,level+2),at(x1,level+2),slate[4])
  }
  for(let x=x0;x<x1;x+=11){
    const top=33+Math.cos((x-x0)*.08)*4
    g.line(at(x,0),at(x,top),night[0],3)
    g.line(at(x+1,0),at(x+1,top),slate[3])
    g.poly([at(x-3,top),at(x,top+8),at(x+4,top)],night[0])
    g.line(at(x,top+8),at(x+3,top),slate[5])
  }
}

function stone(g:Pixels,x:number,y:number,w:number,h:number,crest=false){
  const rand=random(112+x),hi=x<skyX?1:-1
  g.filterOval(x-hi*w*.6,y+2,w*1.32,w*.28,col=>tint(col,night[0],.7))
  const u=Math.floor(w/2),v=y-h+u
  for(const [dx,dy,r,k] of [[-hi*4,0,2,0],[0,0,1,0],[0,0,0,6],[0,2,-1,4],[0,4,-3,2],[0,5,-4,3]]){
    g.oval(x+dx,v+dy,u+r,u+r,slate[k])
    g.rect(x+dx-u-r,v+dy,2*(u+r)+1,y-v-dy,slate[k])
  }
  for(let i=0;i<w*.9;i++){
    const a=x+(rand()-.5)*w,b=v+(y-v)*rand()
    g.span(a,a+rand()*2,b,slate[2+(rand()*3|0)])
  }
  if(crest){
    const x0=x-11,y0=y-h+16
    // Deeply recessed, hand-cut R I P letters.
    for(const [i,glyph] of [[14,9,9,14,10,9,9],[7,2,2,2,2,2,7],[14,9,9,14,8,8,8]].entries()){
      const a=x0+[0,9,17][i]
      for(const [j,line] of glyph.entries())for(let k=0;k<4;k++)if(line&(8>>k)){
        g.rect(a+2*k,y0+j*2+1,2,3,slate[5]);g.rect(a+2*k,y0+j*2,2,2,night[0])
      }
    }
    g.rect(x-7,y0+18,15,2,slate[1]);g.rect(x-5,y0+22,10,1,slate[1])
    g.line(p(x-6,y-h+1),p(x-3,y-h+6),slate[1])
    g.line(p(x-3,y-h+6),p(x-6,y-h+10),slate[1])
  }else{
    g.rect(x-1,v-4,3,12,slate[1]);g.rect(x-4,v-1,9,3,slate[1])
    for(let i=0;i<2;i++)g.rect(x-4,v+11+i*3,9-i*2,1,slate[1])
  }
  g.rect(x-u-5,y-5,w+8,7,slate[0]);g.rect(x-u-3,y-5,w+5,4,slate[2])
  g.rect(x-u-3,y-5,w+5,1,slate[5])
  for(let i=0;i<w;i++){
    const a=x+(rand()-.5)*(w+15),b=y+rand()*6
    g.line(p(a,b),p(a+rand()*6-3,b-3-rand()*7),grass[rand()*4|0])
    if(i%6===1)g.put(a,b-5,witch[2])
  }
}

function cemetery(g:Pixels){
  const rand=random(387)
  for(let x=0;x<640;x+=6+rand()*13){
    const y=horizon(x)+rand()*14+1
    const h=9+rand()*14
    g.rect(x-2,y-h,4,h,night[1]);g.rect(x-6,y-h*.74,12,3,night[1])
  }
  elm(g,305,139,177,-1);elm(g,6,160,176,1)
  rail(g,-6,350,176,-.114)
  for(const [x,y,w,h] of [[12,185,29,51],[91,174,28,42],[155,165,19,36],[263,151,21,38],
      [60,193,34,48],[221,175,22,37],[295,163,25,43]]){
    stone(g,x,y,w,h)
  }
  stone(g,29,247,44,70,true)
  stone(g,618,280,42,66,true)
  stone(g,55,451,60,91,true)
  stone(g,0,403,40,68)
  stone(g,619,489,69,83,true)
  stone(g,551,482,40,55)
  for(const [x,y] of [[190,155],[241,145],[572,246]]){
    g.filterOval(x-3,y,17,3,v=>tint(v,night[1],.65))
    for(const [dx,dy,w,i] of [[-2,2,6,0],[0,0,5,2],[1,-1,2,5]]){
      g.rect(x+dx-2,y+dy-41,w,39,slate[i])
      g.rect(x+dx-12,y+dy-30,24,w,slate[i])
      g.rect(x+dx-7,y+dy-6,14,w,slate[i])
    }
  }
  // Crocus tufts and brambles at the camera's edge.
  for(let i=0;i<650;i++){
    const x=rand()*640,y=480+rand()*46-62+Math.min(x,640-x)*.32
    if(y>490)continue
    const tip=p(x+rand()*20-10,y-7-rand()*30)
    g.line(p(x,y),tip,grass[rand()*4|0],3)
    g.line(p(x+2,y),tip,grass[3+(rand()*4|0)])
    if(rand()<.16){
      g.oval(tip.x,tip.y,3,2,night[4]);g.span(tip.x-2,tip.x+2,tip.y-1,night[6])
    }
  }
}

const lanterns=[[177,172],[279,149],[65,271],[608,316],[114,478]]
function lantern(g:Pixels,x:number,y:number){
  g.oval(x,y,13,4,night[1])
  g.rect(x-3,y-45,6,45,slate[0]);g.rect(x+1,y-45,1,45,slate[4])
  for(const k of [3,8,42]){
    g.rect(x-5,y-k,11,3,slate[0]);g.rect(x-5,y-k,11,1,slate[4])
  }
  g.rect(x-8,y-63,17,20,slate[0]);g.rect(x-6,y-61,13,15,flame[1])
  g.poly([p(x-11,y-62),p(x,y-74),p(x+11,y-62)],slate[0])
  g.line(p(x-11,y-62),p(x,y-74),slate[4])
  g.rect(x-10,y-63,21,2,slate[2]);g.oval(x,y-73,2,2,slate[5])
}

export function paintGraveyard(g:Pixels){
  lawn(g)
  const meadow=g.a.slice(0,205*g.w)
  moonrise(g)
  for(let x=0;x<380;x++)for(let y=Math.floor(horizon(x));y<140;y++){
    const i=y*g.w+x
    g.a[i]=meadow[i]
  }
  chapel(g);cemetery(g)
  // Wrap the cemetery around the uphill side of the clearing. Leave
  // continuous grass under the entire goal structure.
  const verge=(y:number)=>352-.15*y-.00142*y*y
  for(let y=0;y<205;y++){
    const start=y*g.w+Math.round(verge(y))
    g.a.set(meadow.subarray(start,(y+1)*g.w),start)
  }
  const rand=random(898)
  for(let y=-14;y<161;y+=8){
    const x=verge(y)+Math.sin(y*.105)*3
    g.filterOval(x+4,y+8,17,12,col=>tint(col,night[0],.24))
    g.oval(x,y,12,11,night[0])
    for(let i=0;i<80;i++){
      const u=x+rand()*24-12,v=y+rand()*12-6
      const k=Math.floor(rand()*2)+1
      g.oval(u,v,2,3,grass[k]);g.span(u-1,u+2,v-2,grass[k+1])
    }
  }
  for(const [x,y] of lanterns)lantern(g,x,y)
}

function bat(g:Pixels,x:number,y:number,w:number,phase:number){
  const flap=Math.sin(phase)
  const reach=w*(1-.17*Math.abs(flap))
  for(const d of [-1,1]){
    const at=(u:number,v:number)=>p(x+u*reach*d,y+v*w)
    const lift=-flap*.56
    g.poly([at(0,0),at(.38,-.32+lift*.5),at(1,-.29+lift),
      at(.79,.04+lift*.78),at(.81,.2+lift*.72),at(.62,.08+lift*.5),
      at(.46,.25+lift*.43),at(.33,.1+lift*.35),at(.08,.34)],night[0])
    g.line(at(0,0),at(.38,-.32+lift*.5),night[0])
    g.line(at(.38,-.32+lift*.5),at(1,-.29+lift),night[0])
    g.line(at(.08,0),at(.16,-.27),night[0])
  }
  g.oval(x,y,w*.115,w*.26,night[0])
}

// A row of spectral fans rises out of the fog. Their glow and their
// trailing hems fade together when the lanterns return to amber.
function spirits(g:Pixels,t:number,volume:number,state?:CrowdState) {
  for(const [i,cx] of [103,143,207,247].entries()){
    const response=state&&reaction(state,0,i*2)
    // Peek over the stones while the ball is in flight, then rise in
    // sequence for a save, a big stop or a change of lead.
    const cheer=response?Math.max(volume*(1-.41*response.shock),response.watch*.43,
      response.gasp*.33,response.applause*.67,response.power*.85,response.wave):volume
    if(cheer<=.12)continue
    const wave=t*5+i*1.93
    const x=Math.round(cx+Math.sin(wave)*3),y=Math.round(148-i*4-cheer*(31+5*Math.cos(wave))-8*(response?.wave??0))
    const r=10-i%2*2
    g.filterOval(x,y+3,23,31,(col,u,v)=>{
      const a=1-((u-x)/23)**2-((v-y-3)/31)**2
      return tint(col,witch[2],a*a*cheer*.65)
    })
    const at=(u:number,v:number)=>p(x+u,y+v)
    const before=new Uint32Array(41*39)
    for(let j=0;j<39;j++){
      const k=(y-16+j)*g.w+x-20
      before.set(g.a.subarray(k,k+41),j*41)
    }
    const glow=witch[4],body=witch[3]
    for(const d of [-1,1]){
      const hand=at(d*(r+4+Math.cos(wave+d)*2),-6+4*Math.sin(wave+d))
      g.line(at(d*4,6),hand,witch[1],6)
      g.line(at(d*4,5),hand,body,4)
      g.oval(hand.x,hand.y,2,3,glow)
    }
    g.oval(x,y,r+1,r+1,witch[1])
    g.oval(x,y,r,r,glow)
    for(let j=0;j<=21;j++){
      const dx=Math.round(Math.sin(wave-j*.25)*j*.16)
      const w=Math.round(r*(1-j*j/490))
      const tone=tint(glow,witch[1],j/24)
      g.span(x+dx-w,x+dx+w,y+j,tone)
    }
    for(const d of [-1,1])g.oval(x+3*d,y-1,1,3,night[1])
    g.oval(x,y+5,2,2+Math.sin(wave),night[1])
    // Blend the translucent silhouette back into the plate as it sinks.
    for(let j=y-16;j<=y+22;j++)for(let u=x-20;u<=x+20;u++){
      const k=j*g.w+u
      const fade=clamp((cheer-.12)*2)*clamp((y+22-j)/13)
      g.a[k]=tint(before[(j-y+16)*41+u-x+20],g.a[k],fade*.85)
    }
  }
}

export function animateGraveyard(g:Pixels,tick:number,cheer:number,state?:CrowdState){
  const t=tick/120
  // The flock fans out when the lanterns turn ghostly green.
  for(let i=0;i<7;i++){
    const a=t*(.75+i*.014)+i*tau/7
    const x=skyX+(48+i*7+31*cheer)*Math.cos(a)
    const y=skyY+(16+i*2+12*cheer)*Math.sin(a)+5*Math.sin(a*3+i)
    bat(g,x,y,8+(i%3)*3+Math.sin(a)*2,t*17+i*5)
  }
  // Mist curls between the two rows of stones and across the outer lawn.
  for(let i=0;i<18;i++){
    const wave=t*.26+i*4.33
    const x=i<12?157+100*Math.sin(wave):37+17*Math.sin(wave)
    const y=i<12?178-.13*x+9*Math.cos(2*wave)+i:223+6*(i-12)+13*Math.cos(wave)
    const w=i<12?62:31
    g.filterOval(x,y,w,7,(col,u,v)=>{
      const dx=(u-x)/w,dy=(v-y)/7
      const alpha=1-dx*dx-dy*dy
      return tint(col,moon[2],Math.floor(alpha*5)*.058)
    })
  }
  for(let i=0;i<7;i++){
    const x=266+198*Math.sin(t*.21+i*1.74),y=451+19*Math.sin(t*.31+i*3)
    g.filterOval(x,y,81,10,(col,u,v)=>{
      const d=((u-x)/81)**2+((v-y)/10)**2
      return tint(col,moon[1],Math.floor((1-d)*6)*.029)
    })
  }
  if(cheer>.12||state?.action||state&&state.kind!=='idle')spirits(g,t,cheer,state)
  for(const [i,[x,y]] of lanterns.entries()){
    const phase=t*7+i*3,k=Math.sin(phase)+Math.sin(phase*3)*.65
    const shell=tint(flame[2],witch[2],cheer),core=tint(flame[5],witch[4],cheer)
    g.rect(x-6,y-61,13,15,shell)
    g.oval(x,y-52,4,6+k,core)
    g.rect(x-4,y-61,1,15,night[1]);g.rect(x+4,y-61,1,15,night[1])
    const r=18+k*2+5*cheer
    g.filterOval(x,y-54,r,r,(col,u,v)=>{
      const a=1-((u-x)**2+(v-y+54)**2)/(r*r)
      return tint(col,shell,a*a*(.33+.23*cheer))
    })
    if(cheer>.03)for(let j=0;j<8;j++){
      const v=(j/8+t*.6)%1
      const u=x+Math.sin(phase*.41+j*1.9)*(5+v*10)
      g.oval(u,y-64-v*cheer*35,1,1.6,witch[2+j%3])
    }
  }
}
