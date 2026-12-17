import { Pixels, c, colors, clamp, point as p, random, tau, tint } from './pixels.ts'
import type { Color } from './pixels.ts'
import { field } from './yard.ts'

const ink=c('071232'),sun=c('effff0')
const sea=colors('061533 092350 0a3e6a 095783 08719c 0889ab 139fbd 2bbfca 50dece 9ff3df d5ffea')
const steel=colors('080f2b 102445 214168 3b6687 6192aa 84c5c6 d2f2e8')
const stone=colors('0a1638 112356 15396b 195581 2c819e 409eae 76bdbe')
const amber=colors('9b3a22 d86424 fe982e ffcd53 fff095')
const rose=colors('501444 961353 d61f60 fc5167 ffa071 ffe4b3')
const orchid=colors('2e184c 51236f 8b388d c25aaf e473ce fba9eb')
const kelp=colors('07244b 074764 047771 0a9e84 4aba8f add786')
// The curved observation window turns away from the goal. Its right
// sill and the animation mask share the same boundary in every frame.
const post=(y:number)=>360-128*clamp(y/187)**8
const hull=(x:number)=>Math.max(140,Math.round(241-.289*x+.000236*x*x))

function ocean(g:Pixels){
  const rnd=random(1492),noise=field(473),rays=field(3357)
  for(let y=0;y<244;y++){
    for(let x=0;x<640;x++){
      const k=x-y*.52+15*Math.sin((x+y)*.015)
      const swell=noise(x/37,y/12)+noise(x/13,y/4)*.52
      const beams=rays(k/41,.8)+rays(k/12,.6)*.28
      const mist=clamp((220-y)/220)
      const v=1.1+mist*6.1+beams*mist*2.8+swell*.67+rnd()*.32
      let col=sea[clamp(Math.floor(v),1,9)]
      if(y<34){
        const foam=noise(x/13,y/2.4)+noise(x/41,y/3.6)*.7+noise(x/5,y/2)*.3
        if(foam>.075+y*.015)col=sea[foam>.24+y*.015?10:8]
      }
      g.put(x,y,col)
    }
  }
  // Tapering shafts of light from the water surface.
  for(const [x,w] of [[-21,35],[42,18],[96,46],[146,9],[216,22],[267,58],[343,14]]){
    for(let y=0;y<175;y++){
      const left=x+y*.51,wide=w+y*.13
      for(let j=0;j<wide;j++){
        const u=Math.round(left+j)
        if(u<0)continue
        const illumination=(1-y/175)*Math.sin(Math.PI*j/wide)
        const strength=(Math.floor(illumination*6+rnd()*.5))/18
        const idx=y*g.w+u
        g.a[idx]=tint(g.a[idx],sea[9],strength)
      }
    }
  }
  for(let i=0;i<430;i++){
    const x=rnd()*640,y=rnd()*165
    g.span(x,x+rnd()*1.15,y,sea[7+(i%3)])
  }
  // Far cliffs fade into blue. Taller pinnacles leave the tank centre clear.
  for(let x=0;x<640;x++){
    const high=25*Math.sin(x*.039)+noise(x*.041,0)*21+noise(x*.16,0)*8
    const top=hull(x)-66+high
    for(let y=Math.floor(top);y<hull(x);y++){
      const face=noise(x*.065,y*.024)+noise(x*.16,y*.22)*.3
      g.put(x,y,sea[clamp(Math.floor(4.5+face*2.33-(y-top)/27),1,5)])
    }
  }
}

function coral(g:Pixels,x:number,y:number,h:number,pal:Color[],seed:number){
  const rnd=random(seed)
  function fork(x:number,y:number,r:number,a:number,depth:number) {
    const q=p(x+Math.sin(a)*r,y-Math.cos(a)*r)
    const w=depth+1
    g.line(p(x,y),q,pal[0],w+2);g.line(p(x,y),q,pal[3],w)
    g.line(p(x-1,y),p(q.x-1,q.y),pal[4])
    if(depth===0){
      g.oval(q.x,q.y,1,1,pal[5]);return
    }
    for(const d of [-1,1])
      fork(q.x,q.y,r*(.59+rnd()*.39),a*.74+d*(.3+rnd()*.6),depth-1)
  }
  fork(x,y,h*.35,rnd()*.45-.225,3)
}

function reef(g:Pixels){
  const rnd=random(437)
  for(let i=0;i<48;i++){
    const x=13*i,y=hull(x)
    for(let j=0;j<4;j++){
      const w=rnd()*8+2,h=4+rnd()*28
      const a=p(x,y),b=p(x+w,y-h*.5),d=p(x-w*.7,y-h)
      g.line(a,b,kelp[1],5);g.line(b,d,kelp[1],4)
      g.line(a,b,kelp[3],3);g.line(b,d,kelp[3])
    }
  }
  for(const [x,h] of [[29,51],[76,34],[153,28],[268,18],[354,36],[609,23]]){
    coral(g,x,hull(x)-11,h,x%2?rose:orchid,x*331)
  }
  for(let i=0;i<143;i++){
    const x=rnd()*640,y=hull(x)-rnd()*16,w=rnd()*17+4,h=w*.66
    g.oval(x,y,w,h,stone[0]);g.oval(x-1,y-2,w*.86,h*.8,stone[2])
    g.arc(x,y,w*.78,h*.8,stone[i%2?3:4],2,3.35,4.86)
    for(let j=0;j<7;j++)g.put(x-w*.5+rnd()*w,y-h*rnd(),stone[3+j%2])
  }
  // Tube sponges, striped reef fish and small fans fill the bottom ledge.
  for(const x of [4,55,102,190,231,322,615]){
    const y=hull(x)-6
    for(let j=0;j<4;j++){
      const u=x+6*j,v=y-rnd()*13-j*2,t=u+(j-2)*3
      g.line(p(u,y+5),p(t,v),amber[0],7);g.line(p(u,y+5),p(t,v),amber[2],5)
      g.oval(t,v,4,2,amber[4]);g.oval(t,v,2,1,amber[0])
    }
  }
}

// A blast from the jets scatters the striped school above the coral.
function school(g:Pixels,tick:number,cheer:number) {
  const fish=[[43,162,-12],[68,154,10],[221,139,-16],[248,132,-3],[261,142,17],[323,117,4]]
  for(const [i,[u,v,drift]] of fish.entries()){
    const phase=tick*.068+i*3.8
    const x=u+cheer*(drift+4*Math.cos(phase))
    const y=v-cheer*(17+i%3*10+7*Math.sin(phase))
    const tail=13+cheer*3*Math.sin(phase*2)
    g.poly([p(x-5,y),p(x-tail,y-5),p(x-tail,y+5)],amber[2])
    g.oval(x,y,8,5,amber[1]);g.oval(x+1,y-1,7,4,amber[3])
    g.rect(x-3,y-4,2,9,ink);g.rect(x+1,y-4,2,9,ink)
    g.oval(x+5,y-1,1,1,ink)
  }
}

// Pressurised walkway. Large beams of refracted light ripple across the
// blue enamel panels. Raised joints and rivets catch the overhead glow.
function deck(g:Pixels){
  const noise=field(949),rnd=random(227)
  for(let x=0;x<640;x++){
    const h=hull(x)
    for(let y=0;y<480;y++){
      if(y<h&&x<post(y))continue
      const u=x*.66+y*1.23,v=x*.74-y*1.31
      const a=(u+181)%89,b=(v+764)%91
      const glow=clamp(1-(y-h)/280)
      const grain=noise(x/34,y/19)+noise(x/3,y/2)*.44
      const shimmer=noise(x/55,y/29)*.25
      const light=Math.abs(Math.sin(x*.049+y*.084+grain*.66)+Math.sin(x*.068-y*.057)*.83+shimmer)
      const value=clamp(Math.floor(2.1+glow*1.22+grain+rnd()*.62),1,4)
      let col=light<.067?sea[value+2]:light<.22?sea[value+1]:steel[value]
      if(a<1.6||b<1.6)col=steel[1]
      else if(a<2.7||b<2.7)col=steel[4]
      else if((a<8&&a>=6||a>83&&a<=85)&&(b<8&&b>=6||b>85&&b<=87))col=steel[0]
      const clear=clamp((x-322)/58)*clamp((254-y)/66)
      const blue=tint(steel[2],steel[3],clamp(.7+(y-x*.2)/290))
      g.put(x,y,tint(col,blue,clear*.71))
    }
  }
  // Rounded glass seals and inset turquoise strip lighting.
  const rim=Array.from({length:188},(_,y)=>p(post(y),y))
  for(let x=231;x>=-9;x--)rim.push(p(x,hull(x)))
  for(const [color,width] of [[ink,20],[steel[5],16],[steel[2],13],[ink,9],[sea[6],6],[sea[10],3]]){
    for(let j=1;j<rim.length;j++){
      const a=rim[j-1],b=rim[j]
      g.line(a,b,color,width)
      if(j%4===0)g.oval(b.x,b.y,width*.45,width*.45,color)
    }
  }
  for(let j=18;j<rim.length;j+=42){
    const a=rim[j],b=rim[j+2],theta=Math.atan2(b.y-a.y,b.x-a.x)
    const at=(k:number)=>p(a.x+k*Math.sin(theta),a.y-k*Math.cos(theta))
    g.line(at(-9),at(9),ink,6);g.line(at(-8),at(8),steel[3],4)
    for(const v of [6,-6])g.oval(at(v).x,at(v).y,1.2,1.2,steel[5])
  }
}

function port(g:Pixels,x:number,y:number){
  // A second pane cut into the deck reveals a small shoal below the court.
  for(const [r,col] of [[71,ink],[68,steel[4]],[66,steel[2]],[58,steel[1]],[54,steel[5]],[51,ink],[46,sea[2]]])
    g.oval(x,y,r,r*.56,col)
  for(let j=0;j<18;j++){
    const a=j*tau/18,xx=x+62*Math.cos(a),yy=y+34*Math.sin(a)
    g.oval(xx,yy,3,2,ink);g.oval(xx,yy-1,2,1,steel[4])
  }
  for(let j=0;j<5;j++)g.arc(x,y,46-j,25-j,sea[Math.floor(5-j*.5)],1,3.29,5.23)
  for(const [u,v] of [[-25,1],[2,-8],[14,7],[-8,11],[25,-6]]){
    const xx=x+u,yy=y+v
    g.poly([p(xx-4,yy),p(xx-10,yy+4),p(xx-10,yy-4)],sea[6])
    g.oval(xx,yy,6,3,sea[6]);g.span(xx-3,xx+3,yy-2,sea[8]);g.put(xx+4,yy-1,ink)
  }
}

export function paintSharks(g:Pixels){
  ocean(g)
  reef(g)
  deck(g)
  port(g,29,366)
  port(g,608,446)
}

const hide=colors('061a3b 123055 28537a 467a9c 6aa7b9 9cd2d1 b6dadb f3f7e2')
const distant=hide.map(col=>tint(col,sea[5],.46))
const far=hide.map(col=>tint(col,sea[5],.74))

// Oscillation grows from the trunk to the caudal fin. Tail length and
// the apparent pitch of its lobes vary as it sweeps towards the glass.
function shark(g:Pixels,x:number,y:number,s:number,phase:number,pal:Color[],dir=1){
  const wave=Math.sin(phase),sway=Math.cos(phase)
  const at=(u:number,v:number)=>{
    const weight=clamp((-u-13)/75)**2
    return p(x+dir*s*(u+weight*(wave*wave*11-3)),y+s*(v+weight*sway*6+u*(.018+.063*Math.sin(phase*.29))))
  }
  const panel=(col:Color,path:number[])=>{
    const points=[]
    for(let i=0;i<path.length;i+=2)points.push(at(path[i],path[i+1]))
    g.poly(points,col)
  }
  const line=(u:number,v:number,q:number,w:number,col:Color)=>g.line(at(u,v),at(q,w),col)
  // Fins on the far side, followed by the sickle tail and dorsal.
  panel(pal[0],[38,7,51,26,38,22,20,14,14,9])
  panel(pal[0],[-59,-3,-75,-22,-91,-31,-84,-16,-75,-2,-89,22,-76,18,-59,4])
  panel(pal[2],[-58,-1,-75,-20,-87,-27,-81,-15,-71,-2,-86,19,-75,15,-59,3])
  line(-84,-25,-74,-18,pal[4])
  panel(pal[0],[-5,-11,-14,-28,-27,-39,-30,-39,-25,-22,-26,-11])
  panel(pal[2],[-8,-12,-16,-28,-28,-37,-22,-20,-23,-11])
  panel(pal[4],[-5,-14,-14,-28,-26,-36,-16,-26,-10,-14])
  panel(pal[0],[-37,-5,-51,-15,-48,-6,-42,1])
  panel(pal[1],[-33,3,-45,15,-33,12,-21,6])
  // Countershading and the irregular boundary of a white shark's flank.
  panel(pal[0],[-72,-1,-51,-7,-20,-16,4,-20,29,-19,48,-15,69,-7,82,-1,83,2,77,5,62,6,69,12,63,15,44,19,12,19,-14,13,-50,6,-68,4])
  panel(pal[2],[-69,-1,-47,-7,-20,-14,4,-18,28,-18,48,-14,69,-6,81,0,80,2,59,5,66,12,39,17,7,17,-17,10,-52,4,-64,3])
  panel(pal[3],[-56,-1,-20,-13,7,-18,29,-17,57,-10,76,-1,49,0,24,7,1,4,-18,5,-23,1])
  panel(pal[4],[-33,-8,5,-18,32,-16,62,-8,31,-12,12,-11,10,-14,-2,-11])
  line(-11,-16,8,-18,pal[5]);line(8,-18,32,-16,pal[5])
  panel(pal[6],[-60,2,-37,3,-11,1,-2,5,4,2,16,5,31,1,45,4,61,1,65,3,80,1,65,6,57,6,66,12,45,17,14,17,-16,11,-32,7])
  panel(pal[7],[-25,6,-11,5,13,9,42,8,55,11,64,12,46,16,13,16])
  panel(pal[0],[80,2,71,5,62,6,69,12,55,9,49,5,55,6,69,3])
  for(let j=0;j<4;j++)line(57+j*3,5,58+j*3,7-j*.67,pal[7])
  // Five gill slits, black eye, nostril and angular pectoral fin.
  for(let j=0;j<5;j++){
    const a=20+j*3.7
    line(a,-8+j%2,a-1,-1,pal[1]);line(a-1,-1,a+1,4,pal[2])
  }
  const eye=at(56,-3)
  g.oval(eye.x,eye.y,3.3*s,3.3*s,pal[5]);g.oval(eye.x,eye.y,2.5*s,2.5*s,pal[0])
  if(s>.5)g.put(eye.x+1,eye.y-1,pal[7])
  line(73,-1,75,-1,pal[0])
  panel(pal[0],[14,1,21,5,3,26,-14,35,-20,35,-11,24,1,5])
  panel(pal[2],[14,2,18,5,1,25,-16,33,-9,24,2,6])
  panel(pal[3],[14,3,5,8,-15,33,-9,23,1,6])
}

function bubbles(g:Pixels,tick:number,cheer:number){
  for(let i=0;i<56;i++){
    const bonus=i>15
    if(bonus&&!cheer)continue
    const stream=[26,306,177,271][i%4],angle=(tick+i*457)*.017
    const high=stream>230?148:176
    const v=((tick*(i%3+2)*.085+i*137)%high)
    const x=stream+Math.sin(angle)*(bonus?15:6)+6*Math.sin(i*3.4)
    const y=high-v
    const r=(bonus?cheer:1)*(i%4===2?1.4:2.5)
    if(r<.55)continue
    g.arc(x,y,r,r,sea[8])
    g.put(x-r*.5,y-r*.5,sun)
  }
}

const pane=new Pixels(374,150)
export function animateSharks(g:Pixels,tick:number,cheer:number){
  // Drawing on the pane keeps the swimmers behind its steel edge
  // and off both the goal bars and the playing surface.
  pane.a.fill(0)
  for(let i=0;i<3;i++){
    const x=474-(tick*.105+109+i*191)%573
    shark(pane,x,30+10*Math.sin(tick*.006+i*3),.37,tick*.024+i*2,far,-1)
  }
  for(let i=0;i<3;i++){
    const x=(tick*.147+119+i*205)%615-100
    const y=82+14*Math.sin(i*2+tick*.004)
    shark(pane,x,y,[.74,1.05,.91][i],tick*.018+i*1.91,i===0?distant:hide)
  }
  for(let y=0;y<pane.h;y++){
    const edge=Math.round(post(y))-10
    const src=y*pane.w,out=y*g.w
    for(let x=0;x<edge;x++){
      const value=pane.a[src+x]
      if(value)g.a[out+x]=value
    }
  }
  school(g,tick,cheer)
  bubbles(g,tick,cheer)
}
