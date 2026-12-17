import { Pixels, c, colors, point as p, random, tau, tint, clamp } from './pixels.ts'
import type { Color, Pt } from './pixels.ts'
import { field } from './yard.ts'

const ink=c('0b111d'),deep=c('12212b'),sun=c('ffe992')
const metal=colors('0b121c 192532 344455 556776 879387 b7c5a2 f8eca4')
const rust=colors('1e1822 42202a 682d25 984328 bf652b e39537 ffc461')
const timber=colors('141728 25202d 38242a 55322d 79432f 985839 b97947 d69c58 f1c573 fce498')
const moss=colors('10242a 153b32 2c5531 487632 779637 abbd3f d5dc66')
const glass=colors('204148 3c6860 5b9381 93b87c bed481 eadf8f fdf5b5')
// Carry the floorboards through the back of the shot. The right-hand
// suspension cable exits the frame before reaching the dome.
const top=(x:number)=>Math.max(-24,Math.min(226-.438*x,95-1.39*(x-300)))
const front=(x:number)=>Math.min(366+.495*x,462,567-x*.277)
const bolts=(g:Pixels,x:number,y:number)=>{
  g.oval(x,y+1,2,2,ink);g.oval(x,y,1,1,metal[3]);g.put(x,y-1,metal[5])
}

function lichen(g:Pixels,x:number,y:number,w:number,h:number,seed:number) {
  const rnd=random(seed)
  for(let i=0;i<w*2;i++){
    const dx=(rnd()-.5)*w,u=x+dx,v=y+2*Math.sin(dx*.24)+rnd()*2
    const len=Math.max(1,(1-(dx*2/w)**2)*h*rnd()**3)
    g.rect(u-1,v,3,len+2,moss[0])
    g.rect(u-1,v,2,len,moss[1+(rnd()*2|0)])
    const level=3+(rnd()*3|0)
    g.span(u-2,u+1,v-1,moss[level]);g.span(u,u+2,v-2,moss[level-1])
    if(i%3===0)g.put(u,v-3,moss[6])
  }
}
function ivy(g:Pixels,x:number,y:number,length:number,seed:number) {
  const rnd=random(seed)
  const at=(v:number)=>x+Math.sin(v*.12)*3+Math.cos(v*.21)*1.5
  for(let i=0;i<length;i++)g.span(at(i),at(i)+1,y+i,moss[2])
  for(let i=0;i<length;i+=6+rnd()*4){
    const u=at(i),v=y+i,d=rnd()<.5?1:-1,w=2+rnd()*3
    const a=p(u,v),b=p(u+w*d,v+1),end=p(u+2*w*d,v+w*2),edge=p(u+w*.35*d,v+w*1.55)
    const k=rnd()<.33?4:3
    g.poly([a,b,end,edge],moss[1])
    g.poly([a,b,end],moss[k]);g.line(a,end,moss[k-1]);g.line(a,b,moss[k+1])
  }
}

function girder(g:Pixels,a:Pt,b:Pt,w:number) {
  const u=Math.abs(a.x-b.x)<Math.abs(a.y-b.y)?1:0,v=1-u
  const line=(d:number,col:Color,t:number)=>g.line(p(a.x+u*d,a.y+v*d),p(b.x+u*d,b.y+v*d),col,t)
  line(2,ink,w+4);line(0,timber[3],w);line(-2,timber[4],w-4)
  line(-w*.44,timber[6],1);line(w*.37,timber[1],2)
  for(const t of [.15,.48,.89]){
    const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t
    bolts(g,x,y)
    g.line(p(x+3*v-2*u,y+3*u-2*v),p(x+13*v-2*u,y+13*u-2*v),timber[3])
  }
}

// High clerestory glazing. Missing panes reveal a second row of trees.
function windows(g:Pixels) {
  const rnd=random(72)
  for(const x of [-41,110,266,420,559]){
    const y=137-x*.167
    const width=133
    g.rect(x-6,-1,width+12,y+11,ink)
    for(let j=0;j<y;j++)g.span(x,x+width,j,glass[5-Math.floor(j/y*3)])
    for(let i=0;i<47;i++){
      const u=x+rnd()*width,v=y*(.14+.6*rnd())
      g.line(p(u,y),p(u+2,v),glass[2],2)
      for(let a=0;a<14;a++){
        const w=1+a*.47
        g.span(Math.max(x,u-w),Math.min(x+width,u+w),v+a,glass[1+(rnd()*3|0)])
      }
    }
    g.rect(x-8,y,width+17,11,ink);g.rect(x-7,y,width+13,4,timber[5])
    g.rect(x-5,0,5,y,timber[1]);g.rect(x+width,0,5,y,timber[3])
    for(let a=x;a<x+width-1;a+=22){
      for(let b=y-27;b>-27;b-=27){
        const broken=rnd()<.37
        if(!broken) {
          for(let j=0;j<27;j++){
            const k=clamp(Math.floor((y-b-j)/28+rnd()*.22),1,6)
            g.span(a+2,a+20,b+j,glass[k])
          }
          g.poly([p(a+3,b+16),p(a+17,b+3),p(a+21,b+3),p(a+3,b+22)],glass[4])
        } else {
          const n=3+rnd()*14
          g.poly([p(a+2,b),p(a+20,b),p(a+n,b+6),p(a+14,b+13),p(a+3,b+7)],glass[5])
          g.line(p(a+4,b+7),p(a+14,b+13),glass[6])
          g.poly([p(a+4,b+26),p(a+19,b+16),p(a+21,b+27)],glass[4])
          g.line(p(a+5,b+26),p(a+19,b+16),glass[6])
          g.line(p(a+19,b+16),p(a+20,b+25),glass[1])
        }
      }
      g.rect(a,0,3,y,ink);g.rect(a+3,0,1,y,metal[3]);g.rect(a+4,0,1,y,glass[2])
    }
    for(let b=y-27;b>0;b-=27) {
      g.rect(x,b,width,3,ink);g.rect(x,b+3,width,1,timber[5])
    }
  }
  for(const xx of [99,254,408,548]){
    girder(g,p(xx,-5),p(xx,169),15)
    girder(g,p(xx-1,39),p(xx+51,-4),10)
    girder(g,p(xx-1,39),p(xx-50,-4),10)
  }
  girder(g,p(-2,47),p(182,-2),12)
  girder(g,p(211,-5),p(260,64),11)
  girder(g,p(382,81),p(515,-8),12)
  for(const x of [17,97,247,395,542,615])
    for(let j=0;j<3;j++)ivy(g,x+j*9,-3,43+rnd()*62,x+j)
  for(const x of [125,165,211,271,323,410,624])lichen(g,x,137-(x<257?110:266)*.167,39,14,x*13)
}

// Recessed iron spokes, rings, radial teeth, oil and pitting.
function wheel(g:Pixels,x:number,y:number,r:number,teeth:number) {
  const rnd=random(526+x)
  const radial=(d:number,a:number,dy=0)=>p(x+Math.cos(a)*d*r,y+dy+Math.sin(a)*d*r)
  const bore=.24*r
  for(const d of [6,0]){
    for(let i=0;i<teeth;i++){
      const a=i*tau/teeth
      const tooth=(h:number)=>[radial(.78,a-.12,h),radial(1,a-.068,h),radial(1,a+.068,h),radial(.78,a+.12,h)]
      g.poly(tooth(d),d?ink:rust[3])
      if(!d)g.line(tooth(0)[1],tooth(0)[2],Math.sin(a)<-.1?rust[5]:rust[2],2)
    }
    for(let i=0;i<6;i++){
      const a=i*tau/6+.16
      g.line(radial(.15,a,d),radial(.85,a,d),d?ink:rust[2],8)
      if(!d){
        g.line(radial(.16,a),radial(.83,a),rust[3],6)
        g.line(radial(.18,a,-2),radial(.78,a,-2),rust[4],2)
      }
    }
    g.arc(x,y+d,r*.775,r*.775,d?ink:rust[4],7)
    if(!d){
      g.arc(x,y+1,r*.84,r*.84,rust[2],2)
      g.arc(x,y-1,r*.82,r*.82,rust[5],1,Math.PI,5.8)
      g.arc(x,y,r*.69,r*.69,rust[1],1)
      for(let i=0;i<r*4;i++) {
        const a=radial(.72+rnd()*.1,tau*rnd())
        g.put(a.x,a.y,rust[1+(rnd()*4|0)])
      }
      for(let i=0;i<6;i++){
        const at=radial(.76,i*tau/6+.16)
        bolts(g,at.x,at.y)
      }
    }
  }
  g.oval(x,y+2,bore+2,bore+3,ink);g.oval(x,y,bore,bore,rust[5])
  g.oval(x,y+1,bore-1,bore-1,rust[3]);g.oval(x,y,bore*.58,bore*.58,metal[1])
  g.arc(x,y,bore*.46,bore*.46,metal[4],2,3.4,5.3)
}

function sawDrive(g:Pixels) {
  g.rect(0,76,95,76,ink)
  for(let i=0;i<5;i++){
    g.rect(14,83+i*11,63,9,rust[2]);g.rect(14,83+i*11,63,2,rust[4])
  }
  for(let i=0;i<3;i++)bolts(g,15,85+i*21)
  g.line(p(0,10),p(37,90),ink,6)
  g.line(p(38,0),p(89,102),ink,6)
  wheel(g,51,94,42,17)
  wheel(g,105,73,24,12)
  lichen(g,45,58,38,18,212);lichen(g,130,90,30,13,828)
  ivy(g,35,64,69,392)
}

function log(g:Pixels,x:number,y:number,r:number,w:number,seed:number) {
  const rnd=random(seed)
  const end=p(x+w,y-w*.33)
  g.oval(end.x,end.y,r*.8+1,r+1,ink)
  for(let v=-r;v<=r;v++){
    const tone=Math.floor(2.4-v/r*1.38+rnd()*1.22)
    const offset=Math.sqrt(r*r-v*v)*.6
    g.line(p(x+offset,y+v),p(end.x+offset,end.y+v),timber[Math.max(1,tone)],2)
    const start=rnd()*.7,length=rnd()*.25
    g.line(p(x+w*start,y+v-.33*w*start),p(x+w*(start+length),y+v-.33*w*(start+length)),timber[tone+1])
  }
  const t=rnd()*tau
  // Draw exposed end grain after laying all the logs in the same stack.
  return ()=>{
    g.oval(x,y,r*.86,r+1,ink)
    g.oval(x,y,r*.8,r,timber[3])
    g.oval(x,y-1,r*.68,r*.84,timber[7])
    g.arc(x,y-1,r*.67,r*.82,timber[8],1,Math.PI,5.9)
    for(let j=1;j<=3;j++){
      const size=j*r*.19
      g.arc(x+.8,y-1,size*.78,size,timber[5])
    }
    g.line(p(x+r*Math.cos(t)*.27,y+r*Math.sin(t)*.27),p(x+r*Math.cos(t)*.68,y+r*Math.sin(t)*.85),timber[3])
    g.oval(x,y,1,1,timber[4])
  }
}
function stack(g:Pixels,x:number,y:number,s:number) {
  const ends=[]
  for(let row=0;row<3;row++){
    for(let n=2-row;n>=0;n--){
      const j=2*n+row
      ends.push(log(g,x+s*13*j,y-s*(23*row+j*5),14*s,61*s,722+row*61+n))
    }
  }
  for(const cut of ends)cut()
  lichen(g,x+52*s,y-73*s,32*s,12*s,x*31)
}

function interior(g:Pixels) {
  const rnd=random(5714)
  g.a.fill(ink)
  for(let j=0;j<49;j++){
    const x=j*14
    g.rect(x,0,13,475,timber[1])
    for(let k=0;k<43;k++)g.rect(x+2+rnd()*8,rnd()*459,1,2+rnd()*15,rnd()>.52?timber[2]:ink)
  }
  windows(g)
  // A second loading level visible underneath the suspended deck.
  for(let j=0;j<5;j++){
    girder(g,p(j*157+7,291),p(j*157+7,497),17)
    girder(g,p(j*157-69,345),p(j*157+81,494),21)
  }
  girder(g,p(0,384),p(187,470),23)
  girder(g,p(411,422),p(648,362),26)
  wheel(g,110,470,51,19)
  wheel(g,524,476,42,17)
  wheel(g,574,436,28,11)
  stack(g,2,482,1.24)
  stack(g,596,478,1.05)
  for(let y=207;y<480;y++){
    const dim=.65-.47*clamp((y-374)/101)
    for(let x=0;x<640;x++){
      if(y<front(x))continue
      const i=y*g.w+x
      g.a[i]=tint(g.a[i],deep,dim)
    }
  }
  sawDrive(g)
  girder(g,p(0,209),p(267,90),16)
  stack(g,71,173,1)
  log(g,35,184,16,20,661)()
  lichen(g,183,118,43,20,936)
}

// The silhouette clears the full playable area. The outer fascia and
// equipment below show the height of the platform without moving the court.
function platform(g:Pixels) {
  const rnd=random(3732),noise=field(7204)
  const grain=colors('241b25 412630 513134 623837 764539 8a523d 9e623f b57547 c9844b dd9755 e9ac60 f6c977')
  const mixed=grain.map(col=>[col,tint(col,ink,.27),tint(col,deep,.41),tint(col,deep,.57)])
  const boltsAt:Pt[]=[]
  for(let x=0;x<640;x++){
    const a=Math.round(top(x)),b=Math.round(front(x))
    g.rect(x,b,1,27,ink)
    g.rect(x,b+2,1,18,timber[2+(rnd()*2|0)])
    g.rect(x,b+4,1,2,timber[4]);g.put(x,b+6,timber[6])
    for(let j=0;j<4;j++){
      const start=b+8+rnd()*8
      g.rect(x,start,1,1+rnd()*3,timber[rnd()>.66?1:3])
    }
    g.rect(x,b+19,1,2,metal[2])
    g.rect(x,b+21,1,3,metal[1])
    for(let y=a;y<=b;y++){
      const v=y-.27*x,index=Math.floor(v/15)
      const j=Math.floor(v-index*15)
      const u=Math.floor((x+.62*y+index*47+1273)%145)
      const board=(index*23+Math.floor((x+.62*y+index*47+1273)/145)*67)
      const n=noise(x/19,v/1.7)*1.7+noise(x/63,v/5)*1.9
      const k=5.8+Math.sin(board*3.5)*.94+n+rnd()*.89
      const level=j===0?2:u===0?2:j===1?k+2:j===14?k-1:k
      const ceiling=Math.min((x-15)/84,(626-x)/83+clamp((278-y)/90)*1.23,(y-a)/24)
      const shadows=clamp(Math.floor(3.2-ceiling*2.7+noise(x/33,y/17)*.85+noise(x/5,y/4)*.94),0,3)
      g.put(x,y,mixed[clamp(Math.round(level),1,11)][shadows])
      if((j===4||j===11) && (u===5||u===139))boltsAt.push(p(x,y))
    }
    g.put(x,a,metal[2]);g.put(x,a+1,timber[7]);g.put(x,a+3,timber[1])
    g.put(x,b-3,ink);g.put(x,b-2,timber[7]);g.put(x,b,timber[2])
  }
  for(const {x,y} of boltsAt){
    g.put(x,y,timber[2]);g.put(x,y-1,timber[8])
  }
  for(let i=0;i<110;i++){
    const x=rnd()*640,y=top(x)+15+rnd()*(front(x)-top(x)-22)
    const r=1+rnd()*2.1
    g.oval(x,y,r+.9,r,timber[4]);g.oval(x,y,r,r*.56,timber[2])
    g.line(p(x+r,y),p(x+r*3,y+r*.55),timber[4])
  }
  // Iron retaining straps, carriage bolts, weeds in the joints.
  for(let x=32;x<655;x+=62){
    const y=front(x)
    g.rect(x-8,y-2,17,26,ink)
    g.rect(x-6,y-1,13,25,metal[2])
    g.rect(x-6,y-2,11,2,metal[4]);g.rect(x-6,y,1,23,metal[3])
    g.rect(x+3,y+3,2,17,rust[2])
    bolts(g,x,y+4);bolts(g,x,y+17)
  }
  for(let x=0;x<640;x+=21){
    const a=top(x)
    if(x<367)lichen(g,x,a+2,18,5,x+328)
    if(x>105&&x<466)continue
    lichen(g,x,front(x)+1,23,16,x+433)
    if(x%4!==0)ivy(g,x,front(x),33+rnd()*45,x+619)
  }
  for(const x of [66,170,316,392,429,526,627])ivy(g,x,front(x),33+rnd()*49,x+45)
}

// Rays through the upper windows. Bands of fog are baked into the plate
// so the floor, surrounding logs and the empty air pick up the same light.
function shafts(g:Pixels) {
  const noise=field(3518)
  for(let y=0;y<335;y++){
    const falloff=clamp((325-y)/165)
    for(let x=0;x<640;x++){
      const t=(x-165+y*.479)/(1+y*.0021)
      const a=clamp(1-Math.abs(t-49)/59)*.26
      const b=t>2&&t<24?.32:t>31&&t<43?.2:t>50&&t<54?.26:t>55&&t<79?.18:0
      const d=clamp(1-Math.abs(t-166)/32)*.22
      const brightness=falloff*(a+b+d)
      if(brightness<=0)continue
      const k=y*g.w+x
      const density=.85+noise(x/17,y/12)*.16+noise(x/2,y/2)*.19
      g.a[k]=tint(g.a[k],sun,brightness*density)
    }
  }
}

const anchors=[
  {x:18,y:355,slope:-.024,size:1.22},
  {x:289,y:108,slope:.113,size:1.16},
  {x:625,y:376,slope:.20,size:1.16},
]
function mount(g:Pixels,x:number,y:number) {
  const plate=(dy:number)=>[p(x-16,y+dy),p(x-5,y+dy-11),p(x+17,y+dy-6),p(x+8,y+dy+5)]
  g.filterOval(x+7,y,26,9,a=>tint(a,ink,.6))
  g.poly(plate(2),ink);g.poly(plate(0),metal[3]);g.poly(plate(-2),metal[4])
  g.line(p(x-16,y-2),p(x+7,y+3),metal[5])
  g.line(p(x+7,y+3),p(x+16,y-8),metal[1])
  bolts(g,x-9,y-5);bolts(g,x+7,y-3)
  g.rect(x-7,y-20,15,15,ink);g.oval(x,y-19,7,6,ink)
  g.rect(x-5,y-18,10,12,rust[3]);g.oval(x,y-18,5,5,rust[4])
  g.oval(x,y-19,3,3,ink)
}

export function paintMill(g:Pixels) {
  interior(g)
  platform(g)
  shafts(g)
  for(const {x,y} of anchors)mount(g,x,y)
}

// Alternate full and edge-on links. A shiver has zero amplitude at the
// mounting point so the hardware stays fastened even on the loudest cheer.
function suspension(g:Pixels,tick:number,cheer:number) {
  for(const {x,y,size,slope} of anchors){
    const phase=x+tick*.28
    const position=(z:number)=>{
      const swing=Math.sin(tick*.019+x+z*.013)*.85+Math.sin(phase-z*.08)*3*cheer
      return p(x+slope*z+swing*clamp(z/80),y-20-z)
    }
    const r=6.5*size,h=11*size
    for(let i=0;i<Math.ceil(y/(27*size));i++){
      const z=i*27*size
      const mid=position(z+h+4*size)
      const u=mid.x,v=mid.y
      // The oval link, beveled across its lit and unlit sides.
      g.arc(u,v,r,h,ink,8)
      g.arc(u,v,r,h,metal[2],5)
      g.arc(u,v,r-1,h-1,metal[3],2)
      g.arc(u,v,r,h,metal[4],2,Math.PI*.96,Math.PI*1.8)
      g.arc(u,v,r-1,h,metal[6],1,Math.PI*1.18,Math.PI*1.44)
      g.arc(u,v,r+1,h,rust[3],2,.2,1.38)
      g.arc(u,v,r+1,h,rust[5],1,.68,.89)
      const a=position(z-5*size),b=position(z+10*size)
      g.line(a,b,ink,9);g.line(a,b,metal[2],6)
      g.line(p(a.x-2,a.y),p(b.x-2,b.y),metal[4],2)
      g.line(p(a.x-1,a.y),p(b.x-1,b.y),metal[3])
      g.line(p(a.x+2,a.y-4),p(b.x+2,b.y),rust[2])
      if(i%2===0)g.put(b.x-2,b.y+2,metal[6])
    }
  }
}

/** The only moving elements are atmospheric. No mutable emitter or frame
 * counter is needed when the replay is paused, slowed or scrubbed. */
export function animateMill(g:Pixels,tick:number,cheer:number) {
  suspension(g,tick,cheer)
  for(let i=0;i<62;i++){
    const t=(tick*(.00061+i%4*.00018)+i*.37)%1
    const y=29+t*211
    const x=184+(i*11%78)-.47*y+Math.sin(t*tau*1.5+i)*12
    const bright=Math.sin(tick*.022+i*6.73)
    g.put(x,y,bright>.3?timber[9]:bright>-.45?timber[8]:timber[6])
    if(bright>.92 && i%3===0)g.put(x+1,y,timber[8])
  }
  if(cheer>0){
    // Daylight catches the sawdust shaken loose above the drive.
    for(let i=0;i<72*cheer;i++){
      const u=(tick*(.005+.0013*(i%5))+i*.618)%1
      const x=26+(i*37%112)+u*10+6*Math.sin(tau*u+i)
      const y=35+104*u*u
      const chip=timber[i%3===0?9:i%3===1?7:8]
      g.line(p(x,y),p(x+1.8*Math.sin(i+u*11),y+1+i%2),chip)
    }
    for(let i=0;i<28*cheer;i++){
      const t=(tick*.012+i*.31)%1
      const {x,y}=anchors[i%3]
      g.put(x-15+i%6*6+Math.sin(i+t*4)*4,y-48+44*t*t,timber[t<.5?9:7])
    }
  }
}
