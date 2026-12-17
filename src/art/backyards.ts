import { Pixels, c, colors, point, clamp, tint, random, tau } from './pixels.ts'
import type { Color } from './pixels.ts'
import { turf, canopy, bush, field } from './yard.ts'

type Backyard='mice'|'bdt'|'cutters'
const shade=c('192638')
const bark=colors('172130 312533 523638 835641 ac7646 e1ad67')
const trim=colors('273343 435d6e 83999e b5cbcd dbe5db ffffe3')
const summer=colors('10273b 163948 245548 397647 559248 87af45 b3ca54 e2e581')
const plum=colors('161e31 2b1c35 45253d 61334a 814252 a44d52 c3715c e18f56')
const cedar=colors('121f32 192e39 253f40 395949 53764e 70934c 97ac53 bdca71')
const autumn=colors('282031 452a31 673830 875038 b06a32 d0903a e4b844 ffdf73')
const glass=colors('1d273a 203954 295675 3b7390 5794a5 82bbb8 b1d6c5')
const concrete=colors('343442 565563 786e6a 9a9384 b8b5a0 e1d9b3')
const soil=colors('352836 513431 654634 946442 b28150 d59b56')

function sky(g:Pixels,high:Color,low:Color,clouds=false,limit=g.h) {
  const noise=field(812)
  for(let y=0;y<limit;y++) {
    const skyColor=tint(high,low,Math.min(y/93,1))
    if(!clouds)g.span(0,639,y,skyColor)
    else for(let x=0;x<640;x++) {
      const n=noise(x/71,y/17)+noise(x/18,y/6)*.4+noise(x/6,y/3)*.17
      g.put(x,y,tint(skyColor,n<0?c('6c8196'):c('f5f2e0'),Math.floor(Math.abs(n)*10)/7))
    }
  }
}

// A canopy built from shaded clusters. Each stem gets its own smaller crown.
function crown(g:Pixels,x:number,y:number,r:number,pal:Color[],seed:number) {
  const rnd=random(seed)
  const leaf=(level:number)=>pal[clamp(level|0,0,7)]
  for(let i=0;i<87;i++){
    const t=rnd()*tau,d=Math.sqrt(rnd())*r,u=x+Math.cos(t)*d,v=y+.87*Math.sin(t)*d
    const level=2.2-(u-x+1.7*(v-y))/r+rnd()*1.5
    const size=r*(.08+rnd()*.13)
    g.oval(u,v,size,size*.85,leaf(level-1))
    for(let j=0;j<size*3;j++){
      const a=u+(rnd()-.6)*size*2,b=v+(rnd()-.65)*size*1.85
      const base=leaf(level+(v-b)*2/size+rnd()*1.3)
      g.span(a-1,a+1,b,base)
      g.span(a+1,a+2,b-1,base)
      if(j%4===0)g.put(a-1,b-1,leaf(level+2))
    }
  }
}

function tree(g:Pixels,x:number,y:number,h:number,pal:Color[],seed:number) {
  const rnd=random(seed)
  const stroke=(ax:number,ay:number,bx:number,by:number,w:number)=>{
    g.line(point(ax,ay),point(bx,by),bark[0],w+2)
    g.line(point(ax,ay),point(bx,by),bark[2],w)
    g.line(point(ax-w*.34,ay),point(bx-w*.34,by),bark[4])
  }
  g.filterOval(x,y,h*.35,5,a=>tint(a,shade,.43))
  const fork=x-h*.04
  stroke(x,y,fork,y-h*.48,Math.round(h*.065))
  for(let i=0;i<9;i++){
    const angle=i*.36+.09+(rnd()-.5)*.23
    const u=x+Math.cos(angle)*h*.34,v=y-h*(.54+.33*Math.sin(angle)+rnd()*.06)
    const mid=fork+(u-fork)*(.3+rnd()*.5)
    stroke(fork,y-h*(.34+rnd()*.17),mid,v+h*.14,Math.round(h*.025))
    stroke(mid,v+h*.14,u,v,1)
    crown(g,u,v,h*(.12+rnd()*.085),pal,seed*10+i)
  }
  crown(g,x-h*.08,y-h*.63,h*.15,pal,seed+81)
  crown(g,x+h*.18,y-h*.56,h*.11,pal,seed+83)
}

function fir(g:Pixels,x:number,y:number,h:number,w:number,seed:number) {
  const rnd=random(seed)
  g.rect(x-2,y-h*.52,6,h*.53,bark[1])
  g.rect(x-1,y-h*.52,2,h*.53,bark[3])
  for(let j=0;j<h*.94;j++){
    const r=j/h, reach=w*(Math.sin(Math.pow(r,.83)*Math.PI*.93)*.65+r*.48)
    const left=x-reach*(.73+.26*rnd()),right=x+reach*(.73+.26*rnd())
    const v=y-h+j
    g.span(left,right,v,cedar[1])
    for(let k=0;k<reach*.9;k++){
      const u=left+rnd()*(right-left),a=u-x
      const level=clamp(Math.floor(3.1-a/w*2.75+rnd()*3-1.7*r+.72*Math.sin(j*.45)),0,7)
      const col=cedar[level]
      g.span(u-1,u+1,v,col)
      g.span(u-1,u,v-1,col)
      g.put(u+1,v-2,cedar[Math.min(7,level+1)])
    }
  }
}

function edging(g:Pixels,x0:number,x1:number,foot:(x:number)=>number,seed:number){
  const rnd=random(seed)
  for(let x=x0;x<x1;x++){
    const y=Math.round(foot(x))
    for(let j=0;j<12;j++) {
      const k=(y+j)*g.w+x
      g.a[k]=tint(g.a[k],shade,j<4?.54:j<7?.38:.16)
    }
    g.line(point(x,y+1+rnd()*3),point(x+2-rnd()*5,y-5*rnd()),cedar[1+(rnd()*4|0)])
  }
}

// Local coordinates for the projecting bay, full-height panes and the
// wraparound rail. Heights are shared across wall faces of different slopes.
function facade(g:Pixels,x:number,y:number,width:number,rise:number) {
  const at=(u:number,h:number)=>point(x+u,y-rise*u/width-h)
  const line=(a:number,b:number,h:number,col:Color,w=1)=>g.line(at(a,h),at(b,h),col,w)
  const band=(a:number,b:number,h:number,k:number,col:Color)=>{
    g.poly([at(a,h),at(b,h),at(b,k),at(a,k)],col)
  }
  const post=(u:number,h:number,k:number,col:Color,w=1)=>g.line(at(u,h),at(u,k),col,w)
  const wall=(height:number,shadow:boolean)=>{
    const rnd=random(x+143)
    const brick=shadow ? colors('52323a 6a3d3b 864840 8e5246 a25d49 b2795d'):
      colors('904536 ad573e be6747 cd764b d28251 eda76d')
    band(0,width,0,height,brick[1])
    for(let z=0;z<height;z+=4) {
      for(let a=z%8?-6:0;a<width;a+=13){
        const l=Math.max(a,0),r=Math.min(width,a+12)
        const col=brick[2+(rnd()*3|0)]
        band(l,r,z,z+3,col)
        if(r-l>4)line(l+1,r-1,z+3,tint(col,brick[5],.5))
      }
    }
    band(0,width,0,6,concrete[shadow?1:2])
    line(0,width,0,concrete[0],2);line(0,width,6,brick[0])
    line(0,width,7,brick[5])
  }
  const panes=(u:number,n:number,w:number,h:number,top:number)=>{
    const end=u+n*w
    band(u-3,end+3,h-4,top+4,bark[2])
    band(u-2,end+2,h-2,top+2,trim[4])
    for(let i=0;i<n;i++){
      const a=u+i*w,b=a+w-2
      band(a,b,h,top,glass[0])
      band(a+2,b-1,h+1,top-3,glass[2])
      band(a+2,b-1,h+1,h+10,glass[3])
      const offset=(i%2)*4
      g.poly([at(a+2,h+13+offset),at(b-1,h+5+offset),at(b-1,h+16+offset),at(a+2,h+24+offset)],glass[4])
      g.poly([at(a+2,h+28+offset),at(b-1,h+20+offset),at(b-1,h+22+offset),at(a+2,h+30+offset)],glass[5])
      post(a+2,h+1,top-3,glass[4]);post(b,h,top,trim[2])
    }
    line(u-3,end+3,h-3,trim[2],3);line(u-3,end+3,h-1,trim[5],2)
    line(u-2,end+2,top+2,trim[2])
  }
  const rail=()=>{
    band(0,width,53,58,bark[2])
    band(0,width,56,60,trim[3])
    line(0,width,59,trim[5],2)
    for(let i=0;i<width;i+=5){
      post(i,61,88,trim[1],3);post(i-1,61,88,trim[4])
    }
    for(const z of [62,88]){
      line(0,width,z-1,trim[1],3)
      line(0,width,z,trim[4],2)
      line(0,width,z+1,trim[5])
    }
    post(0,60,125,trim[1],6);post(-1,60,125,trim[3],4);post(-2,60,125,trim[5],2)
  }
  const roof=()=>{
    band(0,width,128,162,trim[2])
    for(let h=135;h<162;h+=4)line(0,width,h,trim[1])
    line(-2,width+2,127,trim[0],7)
    line(-2,width+2,129,trim[2],7)
    line(-2,width+2,131,trim[4],6)
    line(-2,width+2,134,trim[5],2)
    post(0,122,125,trim[1],10)
    post(-1,122,125,trim[4],8)
  }
  return {wall,panes,line,post,rail,roof}
}

// Only the right-hand flower bed has masonry. Leave the lawn leading
// to the back door open. This wall is independent of the rebound option.
function gardenWall(g:Pixels){
  const stone=colors('433e46 655f60 867e7a 9c9085 b3a69a c5b9ad d3cbbf e9dfc9 fff4db')
  const noise=field(416),rand=random(2026)
  const start=438
  const edge=(x:number)=>Math.round(44+(x-start)*.39)
  for(let x=start;x<640;x++){
    const base=edge(x)
    const top=base-50, along=x-start
    const seam=(along+320)%80
    const light=Math.sin(x*.052)*.46
    g.rect(x,base,1,10,soil[0])
    g.rect(x,base+rand()*3,1,7,soil[1+(rand()*2|0)])
    g.put(x,base+10,stone[7]);g.put(x,base+11,stone[4])
    for(let j=0;j<50;j++){
      const mortar=j%6===0 || (along+320+(j%12<6?10:0))%20===0
      const fleck=noise(x/9,j/4)*.95+rand()*.65
      const shadow=clamp((j-34)/21)+.52*Math.sin(x*.09+j*.035)+noise(x/18,j/9)
      const v=Math.floor(5+light+fleck-shadow-(seam<2?.95:0))
      const brick=stone[clamp(v,2,7)]
      g.put(x,top+j,mortar?tint(brick,stone[1],.32):brick)
    }
    // Broad projecting cap blocks and a narrow shadow beneath their lip.
    g.rect(x,top-3,1,8,stone[seam===0?2:5])
    g.rect(x,top-4,1,2,stone[seam===0?4:7])
    g.rect(x,top+4,1,2,stone[2])
    g.put(x,top+6,stone[3])
  }
  edging(g,start,640,x=>edge(x)+13,143)
}

function mice(g:Pixels) {
  sky(g,c('5aaedc'),c('b5dddc'),false,27)
  for(let i=0;i<5;i++)bush(g,336+i*79,18,63,22,611+i,0)
  const shadeNoise=field(103)
  for(let y=31;y<65;y++)for(let x=332;x<435;x++){
    const dapple=clamp((49-y)/24+shadeNoise(x/10,y/6)*.7)
    const k=y*g.w+x
    g.a[k]=tint(g.a[k],shade,dapple*.65)
  }
  tree(g,361,41,109,summer,81)
  tree(g,585,87,156,summer,783)
  gardenWall(g)
  tree(g,439,77,128,summer,498)
  fir(g,620,132,120,22,8321)
  // The pale path follows the brick wall around a narrow flower bed.
  g.poly([point(0,189),point(282,90),point(294,110),point(0,213)],concrete[2])
  g.poly([point(0,197),point(286,97),point(294,108),point(0,210)],concrete[5])
  g.poly([point(166,139),point(207,171),point(300,134),point(316,95)],concrete[2])
  g.poly([point(166,136),point(205,166),point(295,134),point(314,93)],concrete[4])
  g.poly([point(0,195),point(310,87),point(310,80),point(0,184)],soil[1])
  // The walk curves past the bay to the inset door, with lawn beyond.
  g.poly([point(295,102),point(308,77),point(326,69),point(335,79),point(317,89),point(310,103)],concrete[3])
  g.poly([point(295,100),point(307,76),point(325,68),point(334,77),point(314,87),point(307,101)],concrete[5])
  const wall=facade(g,-2,188,334,117)
  wall.wall(205,false)
  wall.panes(7,1,27,32,93)
  wall.panes(85,3,23,32,91)
  wall.line(0,318,126,bark[0],8);wall.line(0,318,130,trim[3],6)
  wall.line(0,318,134,trim[5],3)
  wall.post(74,0,132,bark[1],7);wall.post(73,0,132,trim[2],5);wall.post(72,0,132,trim[4],2)
  wall.panes(210,3,20,47,120)
  wall.panes(268,1,29,48,113)
  wall.panes(306,1,21,6,59)
  wall.line(303,330,4,trim[5],2)
  wall.line(303,330,2,concrete[2],2)
  wall.post(322,23,29,trim[5],2)
  wall.post(323,23,29,trim[0])
  // Overhanging white balcony wraps around the angled bay.
  const bay=[facade(g,164,130,38,-25),facade(g,202,155,78,28),facade(g,280,127,17,35)]
  for(const [i,f] of bay.entries()){
    f.wall(58,i!==1)
    if(i===1)f.panes(5,3,23,12,50)
    if(i===0)f.panes(5,2,14,12,50)
  }
  for(const f of bay)f.rail()
  // A continuous white roof beam above the bay. The cap on each column
  // overlaps the underside of the beam even at the angled corner.
  for(const f of bay)f.roof()
  bay[2].post(17,60,125,trim[1],4)
  bay[2].post(16,60,125,trim[4],2)
  // Reflections break up the repeated window panes.
  const rnd=random(945)
  for(let y=0;y<150;y++)for(let x=0;x<291;x++) {
    const k=y*g.w+x
    const color=g.a[k]
    if(glass.includes(color)) {
      const horizontal=y+.35*x
      const light=horizontal+Math.sin(x*.17)*4+Math.cos(x*.3)*1.5+rnd()*4
      const shadow=light>135 || (light<56 && light>41)
      g.a[k]=tint(color,shadow?summer[1]:trim[5],shadow?.31+rnd()*.24:.06)
    }
  }
  g.filterOval(205,163,19,4,a=>tint(a,shade,.35))
  g.filterOval(58,174,28,6,a=>tint(a,shade,.65))
  fir(g,53,174,163,24,688)
  bush(g,1,185,21,9,482,-1)
  // A yellow portable work light in front of the middle window.
  const base=point(124,155)
  for(const n of [-1,1])g.line(point(124,145),point(124+8*n,155-n),bark[1],2)
  g.line(base,point(124,129),bark[1],3);g.line(base,point(124,129),c('ffbd45'))
  for(let i=0;i<3;i++){
    g.rect(112+i*9,124,8,7,shade)
    g.rect(113+i*9,125,6,4,trim[2])
    g.rect(114+i*9,125,4,3,trim[5])
  }
  edging(g,0,181,x=>210-.35*x,3135)
  g.filterOval(598,459,76,44,a=>tint(a,shade,.2))
  bush(g,644,443,32,44,322,0)
  bush(g,575,490,61,34,282,0)
  bush(g,8,471,62,42,901,1)
}

const vinyl=colors('394252 526276 798898 98a8af b5c2c3 d2d9d3 e4e6d8 f0f1de')
const bulb=c('fff5bf'),brightBulb=c('fff9dc'),warmBulb=c('ffdd92')
const fenceY=(x:number)=>Math.round(83+Math.abs(x-438)*.29)

// Clip the skyline along the top of the boards. The lawn behind each
// structure was already shaded, including where the goal will cast a shadow.
function skyline(g:Pixels,paint:(b:Pixels)=>void) {
  const layer=new Pixels(g.w,150)
  paint(layer)
  for(let x=0;x<g.w;x++){
    const end=fenceY(x)-68
    for(let y=0;y<end;y++)g.a[y*g.w+x]=layer.a[y*g.w+x]
  }
}
const stringY=(x:number)=>{
  const t=((x+13)%97)/97
  return fenceY(x)-70+Math.round(t*(1-t)*85)
}

function distantHouse(g:Pixels,x:number,y:number,w:number) {
  const p=colors('283442 47505c 646673 8d8983 aea998 c3bca8 e0d9bd')
  g.rect(x,y,w,80,p[4]);g.rect(x+w*.67,y,w*.33,80,p[3])
  for(let i=0;i<10;i++)g.rect(x,y+5+i*5,w,1,p[3])
  g.poly([point(x-9,y),point(x+21,y-29),point(x+w-22,y-29),point(x+w+8,y)],p[1])
  for(let i=0;i<6;i++)g.span(x-9+5*i,x+w+8-5*i,y-5*i,p[2])
  g.rect(x-8,y,w+16,2,p[5])
  g.rect(x+w-41,y-34,9,10,p[3]);g.rect(x+w-44,y-37,14,4,p[0])
  const u=x+w*.7|0
  g.poly([point(u-38,y+3),point(u,y-24),point(u+38,y+3)],p[4])
  for(const d of [-1,1]){
    g.line(point(u+d*39,y+4),point(u,y-24),p[0],4)
    g.line(point(u+d*39,y+4),point(u,y-24),p[6],2)
  }
  for(const a of [x+9,x+36,u-10]){
    g.rect(a,y+4,20,23,p[6])
    g.rect(a+2,y+6,16,19,p[0])
    g.rect(a+3,y+8,14,10,p[2])
    g.rect(a+9,y+5,2,20,p[5]);g.rect(a+1,y+15,18,2,p[5])
  }
}

function bdt(g:Pixels) {
  skyline(g,b=>{
    sky(b,c('6b859f'),c('d3dfdc'),true)
    distantHouse(b,44,76,110)
    distantHouse(b,197,48,117)
    tree(b,156,130,94,cedar,573)
    tree(b,335,98,114,summer,628)
    tree(b,522,137,124,summer,533)
    tree(b,5,159,137,plum,365)
    tree(b,607,146,156,plum,739)
  })
  // Shadow under white vinyl slats, highlighted seams and beveled posts.
  for(let x=0;x<640;x++){
    const y=fenceY(x)
    const p=x<438?0:1
    g.rect(x,y-73,1,74,vinyl[((x+13)%14===0?3:(x+13)%14===1?6:5)-p])
    g.put(x,y-75,vinyl[7-p])
    g.rect(x,y-74,1,4,vinyl[6-p])
    g.put(x,y-70,vinyl[4-p]);g.put(x,y-69,vinyl[3-p])
    g.rect(x,y-5,1,5,vinyl[4-p]);g.put(x,y-5,vinyl[6-p])
  }
  for(let x=-13;x<670;x+=97) {
    const y=fenceY(x)
    g.rect(x-4,y-75,11,77,vinyl[2])
    g.rect(x-4,y-75,8,77,vinyl[5]);g.rect(x-4,y-75,2,76,vinyl[7])
    g.rect(x-6,y-79,14,5,vinyl[2]);g.rect(x-6,y-79,12,4,vinyl[6])
    g.rect(x-4,y-81,9,3,vinyl[7])
  }
  for(let x=0;x<640;x++){
    const y=stringY(x)
    g.put(x,y,vinyl[0])
    if((x+4)%16===0){
      g.rect(x-1,y,3,5,vinyl[0])
      g.oval(x,y+6,2,2,vinyl[1]);g.oval(x,y+5,1.5,1.5,c('edbc76'))
      g.put(x,y+5,bulb)
    }
  }
  // Concrete blocks set upright and on their sides along the back fence.
  for(const x of [19,39,68,269,290,312,326,603,624]){
    const y=fenceY(x),h=x%2?16:10
    g.filterOval(x,y+1,13,4,a=>tint(a,shade,.47))
    g.rect(x-8,y-h,16,h,concrete[1]);g.rect(x-8,y-h,12,h,concrete[2])
    g.rect(x-7,y-h,14,2,concrete[4]);g.rect(x-6,y-h,7,1,concrete[0])
  }
  edging(g,0,640,fenceY,495)
  bush(g,638,202,27,48,319,-1);bush(g,639,439,50,47,926,-1)
  bush(g,4,480,27,66,231,-1)
  bush(g,39,501,50,43,675,-1)
}

function scooter(g:Pixels,x:number,y:number,d:number,color:Color) {
  const front=point(x,y),back=point(x-d*37,y+7)
  const bar=point(x-d*9,y-46)
  g.filterOval(x-15*d,y+6,29,6,a=>tint(a,shade,.5))
  for(const p of [front,back]){
    g.oval(p.x,p.y,6,6,shade);g.oval(p.x,p.y,4,4,trim[2])
    g.oval(p.x,p.y,3,3,color);g.put(p.x,p.y,trim[5])
  }
  g.line(front,bar,shade,5)
  g.line(front,bar,trim[2],3)
  g.line(point(front.x-1,front.y),point(bar.x-1,bar.y),trim[5])
  g.line(point(x-d*2,y-12),point(x-d*9,y+2),shade,6)
  g.line(point(x-d*2,y-12),point(x-d*9,y+2),trim[3],3)
  g.line(point(x-d*9,y+2),back,shade,6)
  g.line(point(x-d*9,y+1),back,color,3)
  g.line(point(x-d*9,y-1),point(back.x,back.y-2),trim[5])
  g.line(point(bar.x-10,bar.y-3),point(bar.x+10,bar.y+3),shade,4)
  g.line(point(bar.x-6,bar.y-2),point(bar.x+5,bar.y+1),trim[5],2)
  g.rect(bar.x-3,bar.y+5,7,4,color)
}

function cutters(g:Pixels) {
  skyline(g,b=>{
    sky(b,c('abbabb'),c('fde1a8'))
    for(let j=0;j<9;j++)fir(b,8+j*75,147,166,47,j*13+4)
    tree(b,105,151,127,cedar,12)
    tree(b,185,127,101,autumn,23)
    tree(b,303,93,143,cedar,762)
    tree(b,555,112,113,autumn,193)
    tree(b,610,146,144,cedar,92)
  })
  // Sun-bleached timber, water stains, nail heads and darker board ends.
  const rnd=random(57)
  const wood=colors('292331 3a3137 51403d 66504a 7d6759 8a7b6a 9e8b78 bba281 cfbd9b')
  for(let a=0;a<640;a+=12) {
    const pick=4+(rnd()*3|0),h=74+(rnd()*6|0)
    for(let j=0;j<12;j++){
      const x=a+j,y=fenceY(x),top=y-h+(j===0||j===11?2:0)
      const col=j===0?0:j===1?pick+2:j===11?pick-2:pick-(rnd()<.37?1:0)
      g.rect(x,top,1,h,wood[col])
      if(!j)continue
      g.put(x,top,wood[7]);g.rect(x,y-6-rnd()*4,1,11,wood[2])
      for(let i=0;i<3;i++)g.rect(x,top+3+rnd()*45,1,5+15*rnd(),wood[clamp(col+(rnd()>.33?-1:1),1,8)])
      if(j===4 || j===9){
        g.put(x,y-61,wood[1]);g.put(x,y-60,wood[8])
        g.put(x,y-12,wood[1]);g.put(x,y-11,wood[8])
      }
    }
    if(rnd()<.52){
      const v=fenceY(a)-33-rnd()*15
      g.oval(a+7,v,2,4,wood[pick-2]);g.oval(a+7,v-1,1,2,wood[1])
      g.line(point(a+7,v+2),point(a+5,v+10),wood[2])
    }
  }
  // Scattered shade and sunbleached grain along the old timber.
  const wash=field(517)
  for(let x=0;x<640;x++){
    const y=fenceY(x)
    for(let v=0;v<70;v++){
      const k=(y-v)*g.w+x
      const light=wash(x/17,v/28)+wash(x/2,v/7)*.38
      g.a[k]=tint(g.a[k],light>0?concrete[5]:shade,.07+Math.abs(light)*.47)
    }
  }
  edging(g,0,640,fenceY,705)
  // Tiny dry leaves pool at the base of the fence and edges of the lawn.
  for(let i=0;i<530;i++){
    const x=rnd()*640
    const y=i<350?fenceY(x)+rnd()**3*48:rnd()*265+190
    if(x>100&&x<560&&y>155&&y<414)continue
    const col=autumn[3+Math.floor(rnd()*4)]
    g.span(x-1,x+1,y+1,soil[2]);g.span(x-1,x+1,y,col);g.put(x+2,y-1,col)
  }
  scooter(g,26,216,-1,c('e2542b'))
  scooter(g,112,187,1,c('54b7a9'))
  bush(g,-7,244,29,64,767,-1)
  bush(g,623,154,20,21,521,-1)
  bush(g,22,494,91,49,142,-1)
  bush(g,605,493,69,36,731,-1)
}

export function paintBackyard(g:Pixels,id:Backyard) {
  turf(g)
  if(id!=='mice'){
    const wash=id==='cutters'?c('624739'):c('555e6b')
    const lut=new Map<number,number>()
    for(let i=0;i<g.a.length;i++) {
      const col=g.a[i]
      if(!lut.has(col))lut.set(col,tint(col,wash,id==='cutters'?.39:.33))
      g.a[i]=lut.get(col)!
    }
  }
  canopy(g)
  if(id==='mice')mice(g)
  if(id==='cutters')cutters(g)
  if(id==='bdt')bdt(g)
}

/** Reconstruct the wind and the glimmer of individual bulbs from the frame
 * tick alone, so replay scrubbing can't advance or desynchronize the scene. */
export function animateBackyard(g:Pixels,id:Backyard,tick:number) {
  if(id==='bdt') {
    for(let x=12;x<365;x+=16){
      const v=Math.sin(x*.3+tick*.025),y=stringY(x)+5
      // The optional rebound wall can obscure part of the string.
      if(v>0 && g.a[y*g.w+x]===bulb)g.oval(x,y,1,1,v>.8?brightBulb:warmBulb)
    }
    return
  }
  const leaves=id==='mice'?summer:autumn
  for(let i=0;i<7;i++){
    const t=((tick+i*243)%840)/840
    const x=(i%2===0?622:19)+(i%3-1)*18+Math.sin(t*21+i)*12
    const y=i%2===0?185+t*155:48+t*206
    const base=leaves[3+Math.floor(t*11+i)%4]
    g.span(x-1,x+1,y,base)
    g.put(x+Math.cos(t*38)*2,y-1,leaves[6])
  }
}
