import { Pixels, c, colors, point as p, tint, tones, random, clamp, tau } from './pixels.ts'
import type { Color } from './pixels.ts'
import { field } from './yard.ts'

const ink=c('131428'),glint=c('fff4ae')
const steel=colors('121329 212039 36304b 4f4961 716981 9d96a0 d8c2ae faeac0')
const rust=colors('211427 43202d 72352c 9d4632 bc683c e59246 ffb959')
const amber=colors('461d2b 7c3a27 b66124 ed911c ffc137 ffd66c fff0af')
const glass=colors('101631 1d2949 235575 418193 91baba ffe0a1')
const violet=colors('1b1434 362466 563ca1 9862bf be89ca')
// Curve the scrap yard away from the dome, leaving one broad patch of gravel.
const yardLine=(x:number)=>250-x*.323-.024*Math.max(0,x-291)**2

function sky(g:Pixels){
  const rand=random(174),cloud=field(52)
  const shades=colors('352454 583563 734267 9e5167 c66461 f3835c f89b57 ffb75a ffd479 ffe9a0')
  for(let y=0;y<150;y++)for(let x=0;x<370;x++){
    const sun=Math.hypot(x-107,y-83)
    const w=cloud(x/87,y/13)+cloud(x/34,y/3)*.47+cloud(x/6,y/2)*.16
    const tone=(y*.085+3*clamp(1-sun/155)+rand()*.2)-clamp((w-.17)*9)*1.6
    const col=shades[clamp(tone|0,0,9)]
    g.put(x,y,sun<=29&&!(y>79&&y%6===0)?glint:col)
  }
  // The industrial skyline recedes into the haze.
  for(let layer=0;layer<2;layer++){
    const col=c(layer?'623653':'a35659')
    for(let x=-12;x<370;){
      const width=9+rand()*34,y=98+layer*17-rand()*20
      g.rect(x,y,width+1,65,col)
      if(rand()>.48)g.rect(x+3,y-5,width/2,6,col)
      if(rand()>.67)g.rect(x+8,y-14,2,15,col)
      for(let i=4;i<width-2;i+=4)if(rand()>.56)g.rect(x+i,y+5,2,2,shades[6])
      x+=width
    }
  }
  const distant=c('452840')
  for(const [x,y] of [[9,63],[20,49],[199,60]]){
    g.poly([p(x,y),p(x+5,y),p(x+9,140),p(x-3,140)],distant)
    for(let i=0;i<3;i++)g.rect(x-1,y+i*6,7,2,rust[3])
    for(let i=0;i<16;i++){
      const col=tint(distant,shades[3],i*.05+.2)
      g.oval(x+3-i*3,y-4-i*.95+rand()*3,3+i*.63,2+i*.3,col)
    }
  }
  // Distant dock crane, then sagging utility wires.
  g.rect(56,56,8,60,distant);g.rect(45,48,35,12,distant)
  g.line(p(65,50),p(14,9),distant,5)
  g.line(p(65,50),p(77,22),distant,3)
  g.line(p(14,9),p(77,22),distant)
  g.line(p(14,9),p(14,44),distant)
  g.arc(16,44,2,3,distant,1,-.2,3.3)
  for(const x of [88,280,472]){
    const y=30+(x-88)*.04
    g.rect(x,y,3,87,steel[1])
    for(const h of [6,14]){
      g.rect(x-10,y+h,23,2,steel[1])
      for(const side of [-7,8])g.rect(x+side,y+h-4,2,5,steel[1])
      for(let i=0;i<192;i++){
        const t=i/192
        g.put(x-i,y+h-3+4*(h+12)*t*(1-t)-7.68*t,steel[1])
      }
    }
  }
}

// Salvaged chrome hub, missing parts and dented wheel wells.
function wheel(g:Pixels,x:number,y:number,r:number,hub=true){
  g.oval(x,y,r,r,ink)
  g.arc(x,y,r-1,r-1,steel[3],1,.9,3.6)
  g.oval(x,y,r*.63,r*.63,steel[hub?5:2])
  g.oval(x,y,r*.52,r*.52,steel[hub?3:0])
  g.arc(x,y,r*.58,r*.58,steel[hub?7:4],1,3.5,5.5)
  if(!hub)return
  for(let i=0;i<5;i++){
    const a=tau*i/5
    g.line(p(x,y),p(x+r*.46*Math.cos(a),y+r*.46*Math.sin(a)),steel[6],r>12?2:1)
  }
  g.oval(x,y,r*.2,r*.2,steel[2])
}
function wreck(g:Pixels,x:number,y:number,w:number,slant:number,color:Color,seed:number){
  const paint=tones(color,ink,glint),r=w/100,rand=random(seed)
  const at=(u:number,v:number)=>p(x+r*u,y+r*(v+slant*u))
  const fill=(col:Color,...coords:number[])=>{
    const path=[]
    for(let i=0;i<coords.length;i+=2)path.push(at(coords[i],coords[i+1]))
    g.poly(path,col)
  }
  const stroke=(u:number,v:number,q:number,t:number,col:Color,size=1)=>g.line(at(u,v),at(q,t),col,size)
  const roof=seed%2?-17:-19
  fill(ink,-50,0,-46,-10,-32,-12,-21,roof-2,8,roof-3,14,roof,28,-9,46,-7,51,1,49,10,29,14,-49,11)
  fill(paint[2],-45,-7,-31,-10,-20,roof,9,roof-1,24,-8,-23,-4)
  fill(paint[5],-33,-9,-20,roof,10,roof-1,15,roof+2,-19,roof+2)
  fill(glass[0],-29,-8,-20,roof+3,-6,roof+2,-6,-9)
  fill(glass[seed%3],-4,-8,-4,roof+2,8,roof+2,20,-8)
  stroke(10,roof+4,3,-8,glass[3]);stroke(8,roof+3,1,-8,glass[2])
  stroke(-18,roof+3,-23,-10,glass[2],2)
  if(seed%3===0){
    stroke(-16,-12,-18,roof+2,glass[4]);stroke(-16,-12,-12,-9,glass[4])
    stroke(-16,-12,-20,-12,glass[4])
  }
  fill(paint[2],-48,0,-45,-8,-29,-8,28,-8,45,-5,48,1,46,7,-46,7)
  fill(paint[3],-46,-6,27,-7,46,-4,47,0,27,-3,-3,-2,-46,1)
  fill(paint[1],-48,4,-10,1,47,1,46,7,-46,8)
  stroke(-44,-8,19,-8,paint[5]);stroke(19,-8,43,-6,paint[4])
  stroke(-5,-7,-3,7,paint[0]);stroke(19,-7,20,6,paint[0])
  stroke(-1,-4,4,-4,steel[6])
  stroke(-22,6,21,6,steel[4]);stroke(-46,4,-37,5,steel[6],2)
  stroke(42,5,50,3,steel[5],3);stroke(42,4,50,2,steel[7])
  stroke(-46,-4,-42,-3,c('ff4e2c'),3);stroke(41,-3,46,-2,amber[6],3)
  for(let i=0;i<46;i++){
    const a=rand()*83-42,b=rand()*13-6
    if(Math.abs(a)>21||b>1)stroke(a,b,a+rand()*3,b,rust[1+(rand()*4|0)])
  }
  for(const u of [-31,31]){
    const a=at(u,7)
    g.arc(a.x,a.y,10*r,9*r,ink,2,3.1,tau)
    g.arc(a.x,a.y,11*r,10*r,paint[4],1,3.3,5.3)
    if(seed%4===0&&u===31){
      wheel(g,a.x,a.y,8*r,false)
      g.oval(a.x,a.y,3*r,3*r,rust[4])
    }else wheel(g,a.x,a.y,8.8*r,true)
  }
}

// A crawler crane with an open truss and a glazed cab.
function crane(g:Pixels){
  g.oval(281,143,51,5,ink)
  g.rect(245,122,71,20,ink)
  for(let i=0;i<5;i++)wheel(g,245+i*17,132,10)
  g.rect(241,121,76,2,steel[5])
  g.rect(241,139,76,2,steel[2])
  g.rect(258,112,43,9,ink)
  g.rect(240,92,86,24,ink)
  g.rect(244,93,80,20,amber[2])
  g.rect(245,94,79,12,amber[3])
  g.rect(279,92,43,3,amber[5])
  for(let x=291;x<311;x+=4)g.rect(x,97,2,9,steel[1])
  g.rect(278,67,5,27,ink);g.rect(279,67,2,22,steel[5])
  g.rect(276,66,9,3,steel[1])
  g.rect(315,100,8,5,ink);g.rect(318,100,4,3,rust[6])
  g.poly([p(233,78),p(237,61),p(270,61),p(273,110),p(228,110)],ink)
  g.poly([p(236,76),p(239,64),p(268,64),p(270,104),p(231,104)],amber[4])
  g.poly([p(234,92),p(240,67),p(251,67),p(251,92)],glass[0])
  g.rect(254,67,12,25,glass[0])
  for(let x=0;x<8;x++){
    g.rect(242+x,70,1,9-x,glass[3])
    g.rect(255+x,69,1,13-x,glass[2])
  }
  g.rect(255,96,8,2,steel[1]);g.rect(234,60,38,2,amber[5])
  g.rect(233,59,41,1,ink)
  g.rect(246,53,7,6,ink)
  g.rect(247,54,5,4,amber[3])
  const a=p(156,6),b=p(167,1)
  g.line(b,p(297,70),ink,2);g.line(p(297,70),p(307,92),ink,3)
  g.line(a,p(245,116),ink,5)
  g.line(a,p(245,116),amber[2],3)
  g.line(b,p(243,96),ink,6)
  g.line(b,p(243,96),amber[3],3)
  for(let i=0;i<9;i++){
    const s=i*9
    const u=p(a.x+s,a.y+11*i),v=p(b.x+s,b.y+11*i)
    const end=i%2?p(u.x+9,u.y+11):p(v.x+9,v.y+11)
    g.line(i%2?v:u,end,ink,3);g.line(i%2?v:u,end,amber[4])
    g.line(u,v,steel[1],2)
  }
  wheel(g,162,6,8)
}

function scrap(g:Pixels){
  const rand=random(894)
  for(let x=0;x<370;x++){
    const top=119+14*Math.sin(x*.042)+rand()*12
    g.rect(x,top,1,154,steel[1])
  }
  for(let i=0;i<560;i++){
    const x=rand()*370,y=106+Math.sin(x*.042)*12+rand()*75
    const a=p(x,y),b=p(x+rand()*23-12,y-rand()*18),pal=rand()>.64?rust:steel
    g.line(a,b,ink,rand()*5+4)
    g.line(a,b,pal[1+(rand()*3|0)],3)
    if(i%3===0)g.line(a,b,pal[4])
    if(i%13===0)wheel(g,x,y,6+rand()*6,false)
  }
  // The stacks converge toward the weigh station.
  wreck(g,144,161,91,-.08,c('998050'),55)
  wreck(g,125,189,95,-.11,c('985653'),31)
  wreck(g,43,223,114,.07,c('49869a'),9)
  wreck(g,52,181,114,-.08,c('b84b43'),24)
  wreck(g,38,142,116,.11,c('57918d'),41)
  wreck(g,50,101,97,-.15,c('d6922a'),56)
}

function yard(g:Pixels){
  const noise=field(4065),rnd=random(13)
  const dust=colors('292137 39293d 463348 563f4d 674b54 735a5b 876960 947463 a6816b b9946e cca879')
  for(let x=0;x<640;x++){
    const start=Math.max(-30,yardLine(x))
    for(let y=Math.max(0,Math.round(start));y<480;y++){
      const i=y*g.w+x
      const j=noise(x*.07,y*.14)+noise(x*.33,y*.67)*.9
      const broad=noise(x*.022,y*.053)+noise(x*.008,y*.016)
      const h=y-start
      const edge=clamp((Math.max(440-y,-30)+40)/20)-clamp((x-501)/170)-clamp((70-x)/68)
      const lit=clamp((x*.2+105-y*.38)/50)*1.3
      const depth=5+edge*1.2+lit+j*1.05+broad*1.8+(rnd()-.5)*1.15
      const marks=Math.hypot((x-460)*.58,y-124)
      const worn=Math.abs((marks+11)%45-21)<5&&marks<248&&marks>168
      const track=worn&&((x-y*.47)%5<3)
      g.a[i]=dust[clamp(Math.floor(depth-clamp(1-h/17)*2.2-(track?.94:0)),0,10)]
    }
  }
  for(let j=0;j<6500;j++){
    const x=rnd()*640,y=Math.round(Math.max(0,yardLine(x))+rnd()*345)
    const amount=rnd()*.34,width=2.8*rnd()
    if(y>=g.h||Math.round(x)>=g.w)continue
    const col=tint(g.a[y*g.w+Math.round(x)],j%2?ink:glint,amount)
    g.span(x,x+width,y,col)
  }
  // Faded lane markings, chipped paint.
  for(const [x0,y0,x1,y1] of [[376,478,640,378],[491,282,626,444],[0,326,370,168]]){
    for(let j=0;j<236;j++){
      const t=j/236,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t
      for(let i=0;i<4;i++)if(rnd()>.27){
        const a=Math.round(x),b=Math.round(y+i),amount=rnd()*.4+.21
        if(a<g.w&&b<g.h)g.put(a,b,tint(g.a[b*g.w+a],amber[4],amount))
      }
    }
  }
  // Behind the court, a continuous concrete barrier with diagonal stripes.
  for(let x=0;x<370;x++){
    const y=Math.round(yardLine(x))
    const length=Math.round(x+.009*Math.max(0,x-291)**2)
    const offset=Math.floor(length/58)%2
    g.rect(x,y,1,5,steel[0])
    g.rect(x,y-18,1,19,steel[3+offset])
    g.rect(x,y-21,1,3,steel[5])
    g.rect(x,y-22,1,1,steel[6])
    for(let j=0;j<19;j++){
      const stripe=((length+j)%24)<12
      const shade=1+Math.round(rnd()*.65)+(j>15?1:0)
      const paint=stripe?amber[4-shade+(j<10?1:0)]:steel[Math.max(0,2-shade)]
      if(rnd()>.08)g.put(x,y-j,paint)
      if(length%58<2)g.put(x,y-j,steel[0])
    }
    if(length%58===6||length%58===52){
      g.oval(x,y-10,2,2,ink)
      g.put(x-1,y-11,steel[6])
    }
  }
}

function drum(g:Pixels,x:number,y:number,red=false){
  const pal=red?rust:violet
  g.oval(x+5,y+2,22,7,ink)
  for(let i=-16;i<=16;i++){
    const bottom=y+5*Math.sqrt(1-(i/16)**2)
    const k=Math.abs(i)===16?0:i===-11?4:i< -13||i>6?1:i< -6?3:2
    g.rect(x+i,bottom-43,1,43,pal[k])
  }
  for(const j of [1,14,27]){
    g.arc(x,y-j,16,5,steel[0],3,0,Math.PI)
    g.arc(x,y-j,16,5,steel[4],1,.87,Math.PI)
    g.arc(x,y-j,16,5,steel[6],1,1.9,2.61)
  }
  g.oval(x,y-39,16,5,ink)
  g.oval(x,y-39,14,4,pal[4])
  g.oval(x,y-39,12,3,pal[1])
  g.oval(x+6,y-39,2,1,steel[5])
}
function tires(g:Pixels,x:number,y:number,n:number){
  for(let i=0;i<n;i++){
    const u=x+Math.sin(i*16)*4,v=y-i*12
    for(let k=0;k<14;k++)g.oval(u,v-k,23,7,ink)
    for(let j=-21;j<21;j+=4){
      const h=Math.sqrt(1-(j/22)**2)*7
      g.line(p(u+j,v+h),p(u+j-2,v+h-11),steel[j<2?2:1],2)
    }
    g.oval(u,v-13,22,7,steel[2])
    g.arc(u,v-13,21,6,steel[4],1,2,5.9)
    g.oval(u,v-13,13,4,ink)
  }
}
function sideline(g:Pixels){
  drum(g,625,248);drum(g,597,257,true)
  tires(g,627,295,3)
  wheel(g,606,288,15,false)
  drum(g,14,321,true)
  drum(g,44,336)
  tires(g,13,351,2)
  wheel(g,48,345,15)
  tires(g,18,468,5)
  drum(g,66,481,true)
  wheel(g,38,465,21,false)
  wheel(g,87,483,19)
  tires(g,619,462,4)
  drum(g,563,478)
  wheel(g,599,459,23)
  wheel(g,529,475,15,false)
  // Riveted K buckle bolted to the front of a steel road sign.
  g.rect(27,381,7,63,ink);g.rect(27,381,3,56,steel[4])
  g.rect(58,379,7,63,ink);g.rect(58,379,3,56,steel[4])
  g.poly([p(6,367),p(82,358),p(81,402),p(10,411)],ink)
  g.poly([p(9,370),p(79,361),p(78,399),p(13,408)],violet[2])
  g.rect(18,374,54,24,amber[4]);g.rect(22,378,46,16,ink)
  for(const a of [15,75])g.oval(a,386,2,2,steel[6])
  for(const [x,y] of [[54,380],[54,392],[37,386]])g.line(p(41,386),p(x,y),glint,4)
  g.rect(35,380,5,13,glint)
  g.rect(56,385,14,3,amber[4])
  for(const [x,y] of [[12,372],[75,365],[16,404],[74,395]]){
    g.oval(x,y,2,2,ink)
    g.put(x-1,y-1,glint)
  }
}

export function paintJunkyard(g:Pixels){
  sky(g)
  scrap(g)
  crane(g)
  yard(g)
  sideline(g)
}

// Replay-friendly animation. The magnet and load swing as a pair. A goal
// briefly raises the winch and sends a fan of sparks past the chassis.
export function animateJunkyard(g:Pixels,tick:number,cheer:number){
  const swing=Math.sin(tick*.011),rise=cheer*(11+Math.sin(tick*.18))
  const x=Math.round(162+swing*6),y=Math.round(92+3*Math.sin(tick*.017)-rise)
  for(const d of [-3,3])g.line(p(162+d,11),p(x+d,y-13),ink,2)
  g.oval(x,y-15,6,6,ink);g.oval(x,y-15,4,4,steel[4]);g.oval(x,y-15,2,2,steel[1])
  wreck(g,x,y+21,94,swing*.048+.04,c('7f57c0'),303)
  g.rect(x-19,y-9,38,12,ink)
  g.oval(x,y-9,19,4,ink);g.oval(x,y-9,17,3,amber[4])
  g.oval(x,y+2,19,3,ink)
  for(let j=-17;j<=17;j++){
    for(let k=0;k<7;k++)g.put(x+j,y+k-5,(j+18+k)%10>4?steel[1]:amber[4])
  }
  g.span(x-14,x+14,y+3,cheer>0?glint:rust[4])
  const burst=Math.sin(tick*.032)**16
  const sparks=Math.ceil(burst*12+cheer*36)
  for(let i=0;i<sparks;i++){
    const d=i%2?1:-1,u=(tick*(.009+.003*(i%4))+i*.618)%1
    const a=x+d*(12+u*(22+i%21)),b=y+1+u*(42*u-4-i%18)
    g.line(p(a,b),p(a+3*d,b+4*u),u<.4?glint:amber[u>.8?2:4])
  }
  if(cheer>0){
    // The suspended wreck and the old headlights below answer in sequence.
    for(const [i,[u,v]] of [[x+41,y+20+swing*2],[92,93],[89,145],[102,174]].entries()){
      const light=cheer*(.5+.5*Math.cos(tick*.104-i*1.4))**2
      g.filterOval(u,v,15,13,(col,a,b)=>
        tint(col,amber[5],light*(1-((a-u)/15)**2-((b-v)/13)**2)**2))
      if(light>.55){
        g.rect(u-4,v,10,1,glint)
        g.rect(u,v-3,1,7,glint)
      }
    }
  }
  const light=Math.sin(tick*.054)>.82 || cheer>.05
  if(light){
    g.filterOval(249,55,12,12,(col,u,v)=>tint(col,amber[3],clamp(1-Math.hypot(u-249,v-55)/12)*.62))
    g.rect(247,53,5,5,glint)
  }
}
