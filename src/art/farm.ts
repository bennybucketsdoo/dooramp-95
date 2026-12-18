import { Pixels, c, colors, point as p, random, clamp, tau, tint } from './pixels.ts'
import { field, turf, bush } from './yard.ts'

const red=colors('401c38 69213a 8a2438 a82a34 d73a30 ec562f fc844d ffb65e')
const cream=colors('5e3941 986145 b37a50 d99f64 f6c978 ffe59d fff1c6 fffff2')
const roof=colors('271c39 502c48 734256 8c585c b17366 e99460')
const green=colors('1b2536 203d41 285539 357438 619134 93a733 b5bd3f e5d054 ffe887')
const berry=colors('650c37 a01039 cd1645 f5203b ff523a ff7643 fff0a6')
const ink=c('251937'),light=c('ffefaa')
const skyline=98
const edge=(x:number)=>Math.min(184,192-x*.129)
const sunX=236,sunY=72

function sunset(g:Pixels){
  const colorsSky=colors('67578d 885489 b15685 d85c78 ef6966 ff855b ff9953 ffad59 ffc164 ffd975 ffe88e')
  const noise=field(971),rand=random(307)
  // A stepped sunset gradient, lifted to gold around the setting sun.
  for(let y=0;y<115;y++)for(let x=0;x<640;x++){
    const d=Math.hypot(x-sunX,y-sunY)
    const level=y*.087+noise(x/53,y/11)*.55+rand()*.33
    const halo=clamp((121-d)/105)
    g.put(x,y,tint(colorsSky[clamp(Math.floor(level),0,10)],light,Math.floor(halo*halo*24)*.036))
  }
  for(const [x,y,w] of [[25,16,132],[232,28,97],[89,49,149],[353,42,119],[7,73,160],[453,19,150],[612,54,150]]){
    for(let i=0;i<26;i++){
      const dx=rand()-.5,x0=x+dx*w,r=rand()*w*.32+7
      const y0=y+Math.abs(dx)*8+rand()*9
      g.oval(x0,y0,r,2+rand()*2,colorsSky[clamp(5+Math.floor(y/16),0,10)])
      g.oval(x0,y0-2,r*.93,2+rand()*6,colorsSky[clamp(1+Math.floor(y/19)+i%2,0,7)])
    }
  }
  for(let i=0;i<40;i++){
    const x=rand()*640,y=50+rand()*34
    g.span(x,x+rand()*44,y,colorsSky[7+i%4])
  }
  g.oval(sunX,sunY,30,30,cream[5]);g.oval(sunX,sunY,28,28,c('ffffc1'))
  for(let i=0;i<8;i++){
    const y=sunY+4+3*i,w=(i%4)*13+25
    g.span(sunX-w,sunX+w,y,colorsSky[9])
  }
  for(let i=0;i<3;i++)for(let x=0;x<640;x++){
    const ridge=79+i*9+Math.cos(x*.024+i)*6+noise(x/37,i)*14+noise(x/5,i)*3
    const pink=tint(roof[2+i%2],red[6],clamp(1-Math.abs(x-sunX)/106)*.42+.24-i*.12)
    g.rect(x,ridge,1,116-ridge,pink)
    if(i===2 && rand()>.45)g.oval(x,ridge,1+rand()*4,1+rand()*5,pink)
  }
  for(let j=0;j<40;j++){
    const x=rand()*640,h=rand()*16+8
    if(Math.abs(x-sunX)<28)continue
    const col=tint(roof[0],red[5],clamp(1-Math.abs(x-sunX)/142)*.54)
    g.rect(x-1,skyline-h,2,h,col);g.oval(x,skyline-h*.6,1+h*.09,h*.55,col)
  }
}

function pasture(g:Pixels){
  turf(g)
  const rand=random(772),noise=field(723)
  // Long shadows frame a gently lit strip of meadow.
  for(let y=0;y<480;y++)for(let x=0;x<640;x++){
    const q=Math.abs(x-sunX-(y-200)*.2)
    const d=clamp((q+y*.29-126)/173)
    const shadow=clamp(d+.11*noise(x/12,y/8))
    const i=y*640+x
    g.a[i]=tint(tint(g.a[i],cream[3],.21),roof[0],shadow*.53)
  }
  for(let i=0;i<1040;i++){
    const x=rand()*510,y=175+rand()*258
    if(Math.abs(x-sunX)+y*.24>260)continue
    g.span(x,x+rand()*3,y,i%4?green[6]:cream[5])
  }
}

function rows(g:Pixels){
  const rand=random(96)
  // Rows of berry canes widen toward the near fence.
  for(let y=skyline;y<197;y++){
    const depth=(y-skyline)*.012
    const scale=5+47*depth
    for(let x=0;x<640;x++){
      const foot=x<400?edge(x):140+.29*(x-400)
      if(y>foot)continue
      const u=(x-sunX)/scale+.5
      const phase=u-Math.floor(u)+rand()*.12
      const leaf=clamp(Math.floor(3.2+3*Math.sin(phase*4)+rand()*3),1,7)
      const earth=cream[1+(rand()*2|0)]
      let col=phase>.79?earth:green[leaf-1]
      if(phase<.68&&rand()<.052)col=berry[2+(rand()*4|0)]
      g.put(x,y,tint(col,red[6],clamp(.47-depth*1.1)))
    }
  }
  for(let y=116;y<170;y+=13){
    for(let x=156;x<374;x+=3){
      if(y>edge(x)-4)break
      const u=(x-sunX)/(5+(y-skyline)*.564)+.5
      if(u-Math.floor(u)>.64)continue
      g.oval(x,y,3,2,green[1+(rand()*4|0)])
      g.span(x-2,x+1,y-2,green[5+(rand()*3|0)])
      if(rand()<.39){
        g.oval(x-1,y,2,1,berry[1]);g.span(x-2,x,y-1,berry[4])
      }
    }
  }
}

function barn(g:Pixels){
  const rand=random(322)
  // Corrugated silo and ladder.
  g.oval(142,63,25,23,roof[0]);g.oval(142,63,24,22,roof[3])
  for(let j=0;j<=6;j++){
    const dx=23*Math.cos(j*Math.PI/6)
    g.line(p(142,42),p(142+dx,62),roof[1])
    g.line(p(143,42),p(143+dx,62),roof[5])
  }
  g.rect(139,35,6,9,ink);g.rect(136,34,12,4,roof[2]);g.rect(136,34,12,1,cream[4])
  for(let x=118;x<=166;x++){
    const v=Math.round(2.5+2*Math.sin((x-141)*.061))
    g.rect(x,62,1,72,roof[v])
    for(let y=62;y<130;y+=8){
      g.put(x,y,roof[0]);g.put(x,y+1,cream[Math.min(v,4)])
    }
  }
  for(let y=65;y<129;y+=6)g.rect(154,y,8,1,ink)
  for(const x of [154,161])g.rect(x,62,2,61,ink)
  // The long face recedes to the right.
  g.poly([p(3,88),p(152,69),p(152,131),p(109,151),p(3,151)],ink)
  for(let x=111;x<150;x++){
    const h=(x-110)*.42
    g.rect(x,84-h,1,64,red[x%6===0?1:x%6===1?4:2])
  }
  for(let i=0;i<3;i++){
    const x=115+i*12,y=98-i*6
    g.rect(x,y,9,16,cream[2]);g.rect(x+1,y+1,7,14,ink)
    g.rect(x+4,y,1,15,cream[3]);g.rect(x,y+8,8,1,cream[3])
  }
  // Red boards fill the gambrel end.
  const rise=(x:number)=>{
    const u=Math.abs(x-57)
    return 32+Math.min(32,u)*.53+Math.max(u-32,0)*1.92
  }
  for(let x=5;x<111;x++){
    const y=rise(x)
    g.rect(x,y,1,149-y,red[x%6===0?2:x%6===1?6:4+(rand()*.98+.2|0)])
    for(let j=0;j<4;j++){
      const h=rand()*(136-y)+y
      g.rect(x,h,1,rand()*9,red[3+(rand()*3|0)])
    }
  }
  const a=p(57,29),b=p(91,47),d=p(114,88)
  const far=(u:{x:number;y:number})=>p(u.x+39,u.y-14)
  g.poly([a,b,far(b),far(a)],roof[2])
  g.poly([b,d,far(d),far(b)],roof[0])
  for(let k=0;k<40;k+=5){
    const at=(u:{x:number;y:number})=>p(u.x+k,u.y-k*.36)
    g.line(at(a),at(b),roof[4],2);g.line(at(b),at(d),roof[2],2)
  }
  for(const q of [a,b,d]){
    g.line(q,far(q),ink,4);g.line(q,far(q),cream[3])
  }
  for(const x of [5,107]){
    g.rect(x-2,86,6,64,cream[1]);g.rect(x-2,86,4,64,cream[6])
    g.rect(x-4,146,10,4,cream[2])
  }
  g.rect(4,85,107,5,cream[1]);g.rect(4,84,107,4,cream[5])
  const beams=[p(0,88),p(23,47),a,b,d]
  for(let j=1;j<beams.length;j++){
    const u=beams[j-1],v=beams[j]
    g.line(u,v,ink,9);g.line(u,v,cream[3],5);g.line(u,v,cream[6],3)
  }
  g.rect(25,94,65,57,ink)
  for(const x of [28,58]){
    g.rect(x,96,28,52,cream[4])
    g.rect(x+2,98,24,48,red[2])
    for(let j=1;j<6;j++)g.rect(x+1+j*4,98,2,47,red[3])
    g.line(p(x+1,97),p(x+26,147),cream[5],3)
    g.line(p(x+1,147),p(x+26,97),cream[5],3)
  }
  g.rect(21,92,73,4,cream[6]);g.rect(21,95,73,2,cream[1])
  g.rect(52,123,2,6,ink);g.rect(60,123,2,6,ink)
  // The farm's ripe strawberry crest on a cream timber medallion.
  g.oval(57,64,18,18,ink);g.oval(57,64,16,16,cream[6])
  strawberry(g,57,61,11)
}

function strawberry(g:Pixels,x:number,y:number,r:number){
  for(let j=0;j<=r*1.45;j++){
    const t=j/(r*1.45),w=r*(1-.88*t**1.76)*Math.min(1,.52+t*4)
    g.span(x-w,x+w,y+j-r*.35,berry[0])
    g.span(x-w+1,x+w-1,y+j-r*.35,berry[t<.72?3:2])
    if(w>2)g.span(x-w+1,x-w*.23,y+j-r*.35,berry[t<.61?4:3])
  }
  for(let k=0;k<3;k++)for(let i=0;i<3-k;i++){
    g.put(x+(i-1+k*.5)*r*.53,y+k*r*.36,berry[6])
  }
  for(const d of [-1,1]){
    g.line(p(x,y-r*.33),p(x+d*r*.62,y-r*.6),green[2],3)
    g.line(p(x,y-r*.42),p(x+d*r*.59,y-r*.68),green[5])
  }
  g.line(p(x,y-r*.34),p(x+r*.12,y-r*.88),green[3],2)
}

const millX=288,millY=62
function fence(g:Pixels){
  for(const y of [10,22]){
    const a=p(100,edge(100)-y),b=p(378,edge(378)-y)
    g.line(a,b,roof[0],5);g.line(a,b,cream[2],3)
    g.line(p(a.x,a.y-2),p(b.x,b.y-2),cream[5])
  }
  for(let x=101;x<=380;x+=34){
    const y=edge(x)
    g.rect(x-4,y-30,9,33,ink);g.rect(x-3,y-30,7,31,cream[1])
    g.rect(x-3,y-29,4,30,cream[3]);g.rect(x-4,y-31,9,3,cream[6])
    for(const h of [10,22])g.rect(x-2,y-h,2,2,ink)
  }
  const rand=random(400)
  for(let x=0;x<381;x++){
    const y=edge(x)+rand()*6
    const v=rand()*6-3
    g.line(p(x,y),p(x+v,y-2-rand()*7),green[1+(rand()*5|0)])
    if(rand()<.24)g.oval(x+v,y-6,1,1,berry[4])
  }
}
function windmill(g:Pixels){
  const a=(d:number,t:number)=>p(millX+d*(4+15*t),millY+t*64)
  for(const d of [-1,1]){
    g.line(a(d,0),a(d,1),roof[0],4)
    g.line(a(d,0),a(d,1),cream[3])
    for(let j=0;j<4;j++)g.line(a(d,j/4),a(-d,(j+1)/4),roof[1],2)
  }
  g.rect(millX-13,millY+23,27,3,ink);g.rect(millX-13,millY+22,27,1,cream[4])
  g.rect(millX,millY-2,39,4,ink)
  g.poly([p(millX+25,millY),p(millX+38,millY-9),p(millX+38,millY+10)],red[4])
  g.rect(millX+35,millY-6,2,12,cream[5])
}

function wheel(g:Pixels,x:number,y:number,r:number){
  g.oval(x,y,r+1,r+1,ink)
  for(let j=0;j<15;j++){
    const t=j*tau/15
    const at=(u:number,a:number)=>p(x+Math.cos(a)*u,y+Math.sin(a)*u)
    g.line(at(r*.8,t),at(r+2,t+.21),ink,4)
    g.line(at(r*.99,t),at(r+1,t+.12),roof[2],2)
  }
  g.arc(x,y,r*.78,r*.78,roof[2],1,3.3,6)
  g.oval(x,y,r*.59,r*.59,cream[1])
  g.oval(x,y-1,r*.52,r*.52,cream[4])
  g.oval(x,y,r*.32,r*.32,cream[2]);g.oval(x,y,r*.17,r*.17,ink)
  g.oval(x,y-1,r*.1,r*.1,cream[5])
  if(r>18)for(let i=0;i<5;i++){
    const t=tau*i/5
    g.oval(x+Math.cos(t)*7,y+Math.sin(t)*7,1,1,ink)
  }
}
function tractor(g:Pixels){
  // Large rear drive wheel, little steer wheel and a slatted radiator.
  const aqua=colors('13273a 15514b 147054 279c61 4dbe65 a3e36d')
  g.filterOval(49,229,64,9,col=>tint(col,roof[0],.63))
  g.rect(14,190,71,16,ink);g.rect(2,183,58,9,aqua[1])
  g.rect(13,164,8,24,ink);g.rect(14,164,3,22,roof[2]);g.rect(15,179,18,6,ink)
  g.line(p(52,196),p(39,171),ink,4)
  g.line(p(32,176),p(45,168),ink,4)
  g.line(p(32,175),p(45,167),cream[4])
  // A high sunshade and exhaust stack.
  g.rect(8,150,4,40,ink);g.rect(10,150,1,40,cream[4])
  g.rect(40,150,3,22,ink);g.rect(41,150,1,22,cream[4])
  g.rect(0,146,51,6,ink);g.rect(1,146,48,4,aqua[2]);g.rect(3,145,44,2,aqua[5])
  g.rect(68,154,5,33,ink);g.rect(67,162,7,17,roof[0]);g.rect(71,162,2,17,roof[3])
  g.rect(68,153,8,3,ink)
  g.rect(50,177,47,26,ink);g.rect(50,176,43,20,aqua[2])
  g.rect(51,178,40,8,aqua[3]);g.rect(54,176,37,3,aqua[4]);g.rect(56,176,33,1,aqua[5])
  g.rect(52,182,42,3,cream[4])
  for(let i=0;i<5;i++)g.rect(61+i*4,188,2,7,aqua[0])
  for(let i=0;i<6;i++)g.rect(91,183+i*3,5,1,roof[4])
  g.rect(80,199,22,5,ink);g.rect(90,199,12,2,roof[3])
  g.rect(29,203,42,7,ink);g.rect(38,204,33,2,aqua[3])
  g.oval(94,182,5,5,ink);g.oval(95,182,3,3,cream[4])
  wheel(g,84,213,13);wheel(g,25,201,23)
  g.arc(25,201,27,27,ink,6,3.5,5.97)
  g.arc(25,201,27,27,aqua[3],4,3.5,5.97)
  g.arc(25,201,29,29,aqua[5],1,3.5,5.97)
}

function vines(g:Pixels,cx:number,cy:number,w:number,h:number,seed:number){
  const rand=random(seed)
  g.oval(cx,cy,w*.88,h*.9,green[0])
  for(let i=0;i<160;i++){
    const a=rand()*tau,d=rand()**.5
    const x=cx+Math.cos(a)*w*d,y=cy+Math.sin(a)*h*d
    g.oval(x,y,9,6,green[1+(rand()*2|0)])
  }
  for(let i=0;i<116;i++){
    const a=rand()*tau,d=rand()**.5
    const x=cx+Math.cos(a)*w*d,y=cy+Math.sin(a)*h*d-3
    const leaf=clamp(Math.floor((cy-y)/h*2+rand()*2.5+2),1,5)
    for(let j=-1;j<2;j++){
      const theta=-tau/4+j*1.13+rand()*.64-.32
      const at=(u:number,v:number)=>p(x+u*Math.cos(theta)-v*Math.sin(theta),y+u*Math.sin(theta)+v*Math.cos(theta))
      const len=6+rand()*11
      g.poly([at(0,0),at(len*.52,-4),at(len,0),at(len*.56,4)],green[leaf-1])
      g.poly([at(0,0),at(len*.52,-4),at(len,0)],green[leaf+1])
      g.line(at(1,0),at(len,0),green[leaf+2])
    }
  }
  for(let i=0;i<w*.21;i++){
    const a=rand()*tau,d=rand()**.5
    const x=cx+Math.cos(a)*w*d,y=cy+Math.sin(a)*h*d-3
    if(i%3===1){
      for(let j=0;j<5;j++)g.oval(x+Math.cos(j*tau/5)*3,y+Math.sin(j*tau/5)*3,2,2,cream[6])
      g.oval(x,y,2,2,red[6])
    }else strawberry(g,x,y,4+rand()*4)
  }
}

// Money Down the Drain, tucked in among the canes below the tractor.
const drainX=50,drainY=338
const iron=colors('101126 27304b 425674 6a87a0 a0bfd1 ffe8b5')
function drain(g:Pixels){
  const x=drainX,y=drainY
  g.filterOval(x,y+3,32,16,v=>tint(v,ink,.52))
  g.oval(x,y+2,28,14,ink)
  g.oval(x,y+2,27,13,iron[1])
  g.oval(x,y,27,13,iron[4])
  g.oval(x,y,26,12,iron[2])
  g.arc(x,y,26,12,iron[5],1,3.5,5.3)
  g.oval(x,y,22,10,iron[1])
  g.oval(x,y+1,21,9,iron[0])
  // The middle slot is wider. The bills disappear behind its front lip.
  for(const j of [-6,-3,3,6]){
    const w=Math.abs(j)===6?16:20
    g.span(x-w,x+w,y+j+1,iron[2])
    g.span(x-w,x+w,y+j,j<0?iron[3]:iron[4])
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8,u=x+Math.cos(a)*24,v=y+Math.sin(a)*11
    g.oval(u,v,1,1,iron[0])
    g.put(u,v-1,iron[5])
  }
}

const cash=colors('0a2929 117351 35b764 78e188 d2ffa2 fff8ad')
const dollar=[
  '000000000000000000000000000',
  '044444444444444444444444440',
  '041111111110000011111111140',
  '041433333100050001333334140',
  '041332331005555500133233140',
  '041321231005000000132123140',
  '041211112005555000211112140',
  '041321231000005000132123140',
  '041332331055555000133233140',
  '041433333100050001333334140',
  '041111111110000011111111140',
  '033333333333333333333333330',
  '000000000000000000000000000',
].map(row=>Array.from(row,Number))

function fallingCash(g:Pixels,tick:number){
  for(let i=0;i<3;i++){
    const t=(tick+i*120)%360/360
    const a=tau*(t*1.55+i/3),pull=clamp((t-.61)/.35)
    const x=drainX+(1-pull)*Math.sin(a)*17-90*(1-clamp(t/.23))**2
    const y=266+64*t+23*pull*pull
    // Curl the paper as it spins. Keep the center stamp facing the camera.
    for(let u=-13;u<=13;u++){
      const curl=clamp((Math.abs(u)-2)/8)*(Math.sin(u*.23+a*1.7)*1.9+u*.31*Math.cos(a))
      const v=Math.round(y+curl*(1-pull)-6)
      for(let j=0;j<dollar.length&&v+j<drainY+3;j++)
        g.put(x+u,v+j,cash[dollar[j][u+13]])
    }
    // A short splash just as the trailing edge slips through the grate.
    const fall=(t-.90)*10
    if(fall>0&&fall<1){
      for(const side of [-1,1]){
        const dx=side*(3+fall*14),dy=4*fall*(1-fall)*(side===1?10:7)
        g.oval(drainX+dx,drainY-dy,1,1,iron[4])
        g.put(drainX+dx,drainY-dy-1,cream[7])
        g.span(drainX+dx-2,drainX+dx+2,drainY+1,iron[3])
      }
    }
  }
}

function crate(g:Pixels,x:number,y:number){
  const rand=random(118)
  g.filterOval(x-2,y+1,48,8,v=>tint(v,ink,.57))
  g.rect(x-37,y-36,75,34,ink)
  g.rect(x-36,y-35,72,22,cream[0])
  g.rect(x-36,y-36,72,3,cream[4])
  for(let i=0;i<26;i++)strawberry(g,x-30+rand()*60,y-40+rand()*18,5+rand()*3)
  for(let i=0;i<3;i++){
    const a=y-28+i*9
    g.rect(x-37,a,74,9,ink);g.rect(x-36,a,72,7,cream[2])
    g.rect(x-36,a,72,1,cream[5])
    for(let k=0;k<5;k++){
      const x0=x-31+rand()*43
      g.span(x0,x0+rand()*16,a+rand()*5+1,cream[1+(rand()*3|0)])
    }
  }
  for(const dx of [-36,28]){
    g.rect(x+dx,y-30,8,29,cream[3]);g.rect(x+dx,y-30,1,29,cream[5])
    for(const dy of [7,15,24])g.rect(x+dx+3,y-dy,2,2,ink)
  }
  g.rect(x-17,y-27,34,24,roof[0]);g.rect(x-16,y-26,32,22,cream[6])
  strawberry(g,x,y-16,9)
}

export function paintFarm(g:Pixels){
  pasture(g)
  const meadow=g.a.slice(0,202*g.w)
  sunset(g);rows(g);windmill(g);barn(g);fence(g)
  // The field's boundary bends uphill before the goal. Keep the whole
  // dome and its shadow on the same uninterrupted plane as the mat.
  const verge=(y:number)=>351-.18*y-.00134*y*y
  for(let y=0;y<202;y++){
    const start=y*g.w+Math.round(verge(y))
    g.a.set(meadow.subarray(start,(y+1)*g.w),start)
  }
  for(let y=-10;y<=151;y+=13){
    const x=verge(y)+Math.sin(y*.105)*3
    g.filterOval(x+4,y+11,19,13,col=>tint(col,roof[0],.23))
    bush(g,x,y,16,19,997+y,-1)
  }
  vines(g,303,141,15,20,56)
  vines(g,25,172,79,23,312)
  tractor(g)
  vines(g,1,317,44,80,711)
  vines(g,10,417,66,65,963)
  vines(g,76,477,78,31,472)
  vines(g,581,468,100,48,182)
  drain(g)
  crate(g,574,464);crate(g,33,413)
}

export function animateFarm(g:Pixels,tick:number,cheer:number){
  fallingCash(g,tick)
  const t=tick/120
  for(let j=0;j<12;j++){
    const a=t*.6+j*tau/12
    const blade=(r:number,v:number)=>p(millX+Math.cos(a+v)*r,millY+Math.sin(a+v)*r)
    g.line(p(millX,millY),blade(27,0),ink,2)
    const q=[blade(9,-.08),blade(26,-.13),blade(26,.19),blade(9,.08)]
    g.poly(q,roof[j%2?2:3])
    g.line(q[1],q[2],ink,2);g.line(q[0],q[1],cream[5])
  }
  g.arc(millX,millY,18,18,roof[0])
  g.oval(millX,millY,5,5,ink);g.oval(millX,millY,3,3,cream[4])
  // A short flock glides past the sun.
  for(let i=0;i<5;i++){
    const a=t*.18+i*.132
    const x=215+Math.sin(a)*37,y=55+i*6+Math.cos(a*2.1)*3
    const dy=Math.sin(t*5+i)*2
    for(const d of [-1,1]){
      const wing=p(x+d*3,y-2)
      g.line(p(x,y),wing,roof[0],2);g.line(wing,p(x+d*7,y-2+dy),roof[0])
    }
  }
  // The tractor's exhaust sputters, then puffs a little higher on a goal.
  for(let i=0;i<4;i++){
    const u=(t*.57+i*.25)%1
    const x=72+u*21+Math.sin(t*2+i)*3,y=151-u*(32+28*cheer)
    const r=3+u*6+cheer*4
    g.filterOval(x,y,r,r*.79,v=>tint(v,cream[6],(.48+cheer*.23)*(1-u)))
  }
  if(cheer>0){
    // The exhaust makes two smoke rings. They expand and drift apart as
    // the tractor's headlamp comes on.
    for(let j=0;j<2;j++){
      const u=(t*1.2+j*.5)%1
      const x=72+u*cheer*30,y=149-u*cheer*64
      const r=(5+u*13)*cheer
      for(let i=0;i<15;i++){
        const a=tau*i/15+u*.72
        g.filterOval(x+r*Math.cos(a),y+r*.42*Math.sin(a),2+u*2,1+u*2,
          col=>tint(col,cream[7],.47*(1-u)*cheer))
      }
    }
    const flash=cheer*(.74+.26*Math.sin(12*t))
    g.filterOval(96,182,16,16,(col,x,y)=>{
      const d=((x-96)**2+(y-182)**2)/256
      return tint(col,light,flash*(1-d)**2)
    })
    g.oval(96,182,3,3,tint(cream[4],cream[7],flash))
  }
}
