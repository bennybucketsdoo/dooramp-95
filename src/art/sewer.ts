import { Pixels, c, colors, point as p, clamp, tint, random, tau } from './pixels.ts'
import type { Color } from './pixels.ts'

const shadow=c('071627'), honey=c('ffc66d'), glow=c('65efc0')
const brick=colors('172339 293048 373448 503d4b 654551 814e50 995b4d b57356 e19d67')
const concrete=colors('152238 1c3244 244455 305361 416773 53767a 648a85 79988c 9fb39a')
const water=colors('081b2a 082c39 08433f 0d594d 11715c 208b69 3daa78 5ec48d 93e7a2')
const steel=colors('0d182a 1e3344 344451 495868 64717a 919484 c5c399')
const yellow=colors('885230 c57c32 e9aa49 ffd273')

// A sloping canal separates the service deck from the old pump house.
// The canal turns away beside the sluice. Its raised inner curb continues
// out of the frame along the west edge of the open concrete deck.
const bank=(x:number)=>Math.max(-12,Math.min(292-.472*x,Math.max(252-.49*x,200-.18*x),125-(x-346)*6.8))
const wall=(x:number)=>162-.195*x
function light(g:Pixels,x:number,y:number,w:number,h:number,col:Color,factor:number){
  g.filterOval(x,y,w,h,(a,i,j)=>tint(a,col,clamp(1-((x-i)/w)**2-((y-j)/h)**2)**2*factor))
}

function tunnel(g:Pixels) {
  const rand=random(9492),cx=326
  for(let i=0;i<8;i++)g.oval(cx,116,56-i*2,68-i*2,brick[[0,4,6,2,3,5,1,0][i]])
  for(let i=0;i<=16;i++){
    const at=(r:number)=>p(cx-r*Math.cos(i*Math.PI/16),116-1.22*r*Math.sin(i*Math.PI/16))
    g.line(at(43),at(56),shadow,2)
  }
  g.oval(cx,116,41,52,shadow)
  light(g,cx,101,43,39,glow,.33)
  for(let x=cx-35;x<=cx+35;x+=10){
    const top=Math.ceil(116-52*Math.sqrt(1-((x-cx)/41)**2))
    g.rect(x-2,top,5,120-top,shadow)
    g.rect(x-2,top,1,120-top,steel[3])
    g.rect(x+1,top+4,1,120-top,water[2])
    for(let i=0;i<7;i++)g.put(x-1,top+rand()*(111-top),brick[3])
  }
  g.rect(cx-37,90,75,5,shadow)
  g.rect(cx-36,90,73,1,steel[3])
  for(let x=cx-35;x<=cx+35;x+=10)g.rect(x-1,91,2,2,steel[4])
}

// Welded barrels, bolted seams and a red valve wheel.
function pipe(g:Pixels,x:number,y:number,h:number,w:number){
  const rand=random(x+y+196)
  g.rect(x+5,y,w+4,h,shadow)
  for(let i=-1;i<=w;i++){
    const level=i/w
    const shade=level<.03?0:level<.22?3:level<.27?5:level<.41?4:level<.65?3:level<.8?2:1
    g.rect(x+i,y,1,h,steel[shade])
  }
  for(let i=0;i<w*h/30;i++){
    g.rect(x+rand()*w,y+rand()*h,1+rand()*1.3,1,brick[1+(rand()*4|0)])
  }
  for(let v=y+h-12;v>y;v-=54){
    g.rect(x-4,v,w+8,11,shadow)
    for(let t=0;t<4;t++)g.rect(x-3,v+1+t*2,w+6,2,steel[[5,3,2,1][t]])
    for(const dx of [-1,w/2,w]){
      g.rect(x+dx-1,v+4,4,4,shadow)
      g.rect(x+dx-1,v+3,3,2,steel[4])
    }
  }
}
function valve(g:Pixels,x:number,y:number){
  for(let i=0;i<6;i++){
    const a=i*tau/6,b=p(x+Math.cos(a)*15,y+Math.sin(a)*15)
    g.line(p(x,y),b,shadow,5)
    g.line(p(x,y),b,brick[6],3)
  }
  g.arc(x,y,15,15,shadow,7)
  g.arc(x,y,15,15,c('9a322f'),4)
  g.arc(x,y,15,15,c('ef7641'),2,Math.PI*.8,Math.PI*1.88)
  g.oval(x,y,5,5,shadow)
  g.oval(x,y,4,4,steel[3])
  g.oval(x-1,y-1,2,2,steel[6])
}

// Hand-lettered tag. Each glyph is a single paint mask with an angled
// baseline. Several strokes around the combined silhouette give it depth.
function mikey(g:Pixels){
  const mask=new Pixels(204,90),rand=random(82)
  const shapes=[
    [1,62,8,12,22,10,30,29,42,8,55,9,48,61,34,65,40,34,27,54,20,35,16,62],
    [51,60,60,20,73,17,65,59],
    [60,14,62,5,74,2,73,12],
    [66,61,78,9,90,7,86,27,107,4,119,9,94,36,113,60,96,63,81,44,80,59],
    [104,55,114,9,153,5,148,18,126,20,124,27,142,26,139,37,121,39,119,47,146,43,139,57,109,62],
    [155,40,145,10,159,7,165,24,181,3,197,6,169,39,167,61,148,68],
  ]
  const paints=colors('ed563b f87535 fe963c ffb543 ffc751 ffe476 fff6b6')
  // Number the letters separately to allow a dark keyline at overlaps.
  shapes.forEach((v,i)=>{
    const points=[]
    for(let j=0;j<v.length;j+=2)points.push(p(v[j]+3,v[j+1]+7))
    const ring=[...points,points[0]]
    for(let k=0;k<points.length;k++)mask.line(ring[k],ring[k+1],0,7)
    mask.poly(points,i+1)
  })
  const at=(x:number,y:number)=>p(25+x,66+y-.076*x)
  for(let i=0;i<255;i++){
    const x=rand()*199,y=rand()*84,a=at(x,y)
    const col=[c('19686c'),c('57d9bd'),paints[2],shadow][i%4]
    const r=rand()>.89?2:1
    g.oval(a.x,a.y,r,r,col)
  }
  for(const [radius,dx,dy,color] of [[6,1,4,c('4ac7b7')],[5,2,5,c('174860')],[4,0,0,shadow],[0,0,0,0]]){
    for(let j=0;j<mask.a.length;j++)if(mask.a[j]){
      const x=j%mask.w,y=(j/mask.w)|0,a=at(x+dx,y+dy)
      if(radius){
        if(!mask.a[j-1]||!mask.a[j+1]||!mask.a[j-mask.w]||!mask.a[j+mask.w])
          g.oval(a.x,a.y,radius,radius,color)
      }else {
        const shine=mask.a[j-1]!==mask.a[j]||mask.a[j-mask.w*2]!==mask.a[j]
        const index=shine?6:clamp(6-Math.floor(y/12+rand()*.5),0,5)
        g.put(a.x,a.y,paints[index])
        if(y>50 && !mask.a[j+mask.w] && rand()>.94)
          g.rect(a.x,a.y,1,5+rand()*12,paints[0])
      }
    }
  }
  const slash=[at(16,86),at(92,77),at(197,71),at(201,78),at(124,80)]
  g.poly(slash,shadow)
  g.line(at(35,84),at(196,74),paints[2],2)
  for (const [x,y] of [[26,21],[79,12],[152,5],[177,51]]) {
    const a=at(x,y)
    g.rect(a.x,a.y-5,1,11,paints[6])
    g.rect(a.x-4,a.y,9,1,paints[6])
    g.oval(a.x,a.y,1.5,1.5,c('fffadf'))
  }
}

function pumpHouse(g:Pixels) {
  const rand=random(99101)
  for(let x=0;x<640;x++){
    const y0=Math.floor(wall(x))
    for(let y=0;y<y0;y++){
      const course=Math.floor((y0-y)/12),j=(y0-y)%12,u=(x+course*16)%32
      const v=1+Math.sin((x+course*16-u)*17+course*.43)
      const level=2+v+Math.sin(x*.021)+rand()*.98
      const d=j===0||u===0?-3:j===11||u===1?1:0
      g.put(x,y,brick[clamp(Math.floor(level+d),0,7)])
    }
    g.rect(x,y0-5,1,5,shadow)
  }
  for(let i=0;i<115;i++){
    const x=rand()*600,y=wall(x)-rand()*120
    g.rect(x,y,rand()*2,rand()*19,c('203238'))
  }
  tunnel(g)
  pipe(g,1,-10,151,14)
  pipe(g,242,-10,120,20)
  pipe(g,258,-4,109,8)
  valve(g,251,76)
  // Recessed fixtures wash the rough wall in sodium light.
  for(const [x,y] of [[102,49],[313,22]]){
    light(g,x,y,117,84,c('ff9c36'),.46)
    g.rect(x-18,y-6,37,12,shadow)
    g.rect(x-15,y-3,31,6,brick[7])
    g.rect(x-14,y-2,29,4,honey)
    g.rect(x-13,y-1,26,2,c('fff6b9'))
    for(let i=-12;i<=12;i+=6)g.rect(x+i,y-3,1,6,steel[1])
  }
  mikey(g)
}

function canal(g:Pixels){
  const rand=random(271)
  for(let x=0;x<640;x++)for(let y=Math.floor(wall(x));y<480;y++){
    const f=clamp((y-wall(x))/Math.max(6,bank(x)-wall(x)))
    const wave=Math.sin(x*.076+Math.sin(y*2.13)*3)+Math.cos(y*.3+x*.06)
    const level=1.75+2.25*Math.sin(f*Math.PI)+wave*.65+rand()*.69
    g.put(x,y,water[clamp(level|0,0,7)])
  }
  for(let i=0;i<940;i++){
    const x=rand()*640,y=wall(x)+rand()*Math.max(0,bank(x)-wall(x))
    g.span(x,x+rand()*10,y,water[rand()>.89?6:1+(rand()*4|0)])
  }
  light(g,325,103,57,29,glow,.54)
  for(let i=0;i<72;i++){
    const y=rand()*39,x=320-y+Math.sin(y)*24+rand()*34
    g.span(x,x+5*rand(),97+y,water[5+(rand()*4|0)])
  }
}

function drain(g:Pixels,x:number,y:number){
  g.oval(x,y+3,43,25,shadow)
  g.oval(x,y,43,25,steel[4])
  g.oval(x,y,41,24,steel[2])
  g.oval(x,y,35,21,shadow)
  for(let i=-29;i<=29;i+=6){
    const r=Math.sqrt(34**2-i*i)*.58
    g.rect(x+i,y-r,3,r*2,steel[2])
    g.rect(x+i,y-r,1,r*2,steel[4])
  }
  for(let i=0;i<12;i++){
    const a=tau*i/12,u=x+38*Math.cos(a),v=y+22*Math.sin(a)
    g.oval(u,v,2,1,shadow)
    g.put(u,v-1,steel[5])
  }
}

// Water trapped between the tiles pools around the drains. Flecks of
// reflected light help separate the wet floor from the rubber of the mat.
function puddle(g:Pixels,x:number,y:number,r:number){
  const rand=random(x*799+y)
  const rx=r,ry=r*.29
  g.filterOval(x,y,rx,ry,(col,u,v)=>{
    const d=((u-x)/rx)**2+((v-y)/ry)**2+.13*Math.sin(u*.18+v*.5)+.11*Math.cos(v*.97)
    if(d>.81)return col
    if(d>.74)return tint(col,steel[v>y?5:1],.51)
    const lamp=Math.cos(u*.21+Math.sin(v*.59)*.91)
    return tint(col,lamp>.75?glow:shadow,rand()*.12+(lamp>.75?.18:.29))
  })
}

function deck(g:Pixels){
  const rand=random(4389)
  for(let x=0;x<640;x++)for(let y=Math.max(0,Math.floor(bank(x)));y<480;y++){
    // Perspective lines in the same two directions as the game camera.
    const u=(x*.78+y*1.08)%84,v=(x*.63-y*1.35+700)%84
    const stain=Math.sin((x-u)*.027-y*.042)+Math.sin(v*.14)+Math.cos(y*.54-x*.23)
    const value=4+stain*.2+rand()*1.08+Math.cos(y*.018+x*.008)
    const edge=u<1.4||v<1.4?-2:u<2.7||v<2.7?1:0
    g.put(x,y,concrete[clamp(Math.floor(value+edge),1,8)])
  }
  // Rust spots and seams, waterproofing repairs along the platform.
  for(let i=0;i<3600;i++){
    const x=rand()*640,y=rand()*480
    if(y>bank(x)+10)g.span(x,x+rand()*4,y,concrete[2+(rand()*5|0)])
  }
  light(g,400,174,294,195,honey,.21)
  light(g,72,440,174,166,shadow,.67)
  light(g,540,350,220,224,shadow,.58)
  for(const [x,y,r] of [[109,388,59],[64,422,29],[467,343,53],[523,306,32],[444,366,13],
      [377,402,29],[511,427,42],[312,174,35],[31,332,45],[67,321,19],[23,342,14]])puddle(g,x,y,r)
  for(let x=0;x<=346;x++){
    const y=Math.floor(bank(x))
    g.rect(x,y-12,1,12,shadow)
    g.rect(x,y-6,1,6,steel[2])
    g.rect(x,y-10,1,1,steel[4])
    g.rect(x,y,1,2,steel[5])
    for(let j=0;j<9;j++){
      const band=(x+j)%32<15
      g.put(x,y+j+2,band?yellow[rand()>.22?1:0]:steel[1])
    }
    g.put(x,y+11,steel[1])
    if(x%43===0)g.rect(x,y-12,2,22,shadow)
  }
  // The second leg has the same striped lip as the near bank.
  for(let y=0;y<141;y++){
    const x=Math.round(346+(125-y)/6.8)
    g.span(x-3,x+10,y,shadow)
    g.put(x-2,y,steel[4])
    g.put(x,y,steel[2])
    for(let j=1;j<10;j++){
      const stripe=(y-j+16)%32<15
      g.put(x+j,y,stripe?yellow[rand()>.22?1:0]:steel[1])
    }
    g.put(x+10,y,steel[5])
    if(y%32===0)g.span(x-3,x+10,y,shadow)
  }
  // Foreground run-off channel behind the maintenance crowd.
  for(let x=448;x<640;x++){
    const y=476-(x-496)*.43
    g.rect(x,y,1,120,shadow)
    g.rect(x,y+4,1,2,steel[3])
    for(let j=0;j<12;j++)g.put(x,y-12+j,(x+j)%38<19?yellow[1]:steel[1])
    for(let j=13;j<77;j++)g.put(x,y+j,water[1+Math.floor(rand()*1.4+1+Math.cos(x*.09+j*3))])
  }
  drain(g,52,389)
  drain(g,499,327)
  // Return elbow enters from the right side of the broadcast frame.
  g.rect(605,388,35,32,shadow)
  for(let t=0;t<6;t++){
    g.rect(620,389+t*5,20,5,steel[[3,5,4,3,2,1][t]])
  }
  pipe(g,608,404,90,26)
  g.oval(621,404,16,16,shadow)
  g.oval(621,404,14,14,steel[3])
  g.arc(621,404,12,12,steel[5],2,Math.PI,Math.PI*1.6)
  g.arc(621,404,12,12,steel[1],2,0,Math.PI*.75)
  g.oval(621,404,9,9,steel[1])
  for(let i=0;i<6;i++)g.oval(621+11*Math.sin(i*tau/6),404+11*Math.cos(i*tau/6),1,1,steel[0])
  valve(g,615,443)
}

export function paintSewer(g:Pixels){
  pumpHouse(g)
  canal(g)
  deck(g)
}

const scales=colors('081f28 0c362f 1f5640 3a7941 68a142 93bd49 b8d65f ebec84')
const teeth=colors('a19d64 e8df9b fff9bd')
// Local origin at the hinge of the jaw, in side profile.
function gator(g:Pixels,x:number,y:number,s:number,dir:number,jaw:number,blink:boolean){
  const at=(u:number,v:number)=>p(x+dir*Math.round(u*s),y+Math.round(v*s))
  const shape=(color:Color,...coords:number[])=>{
    const pts=[]
    for(let i=0;i<coords.length;i+=2)pts.push(at(coords[i],coords[i+1]))
    g.poly(pts,color)
  }
  const dot=(u:number,v:number,w:number,h:number,col:Color)=>{
    const pt=at(u,v)
    g.oval(pt.x,pt.y,w*s,h*s,col)
  }
  dot(-18,9,67,6,water[1])
  dot(-46,4,35,9,scales[0])
  dot(-46,3,34,8,scales[2])
  for(let u=-77;u<-13;u+=8){
    const v=(u+42)**2/122-7
    shape(scales[0],u-2,v+4,u,v-5,u+8,v+3)
    shape(scales[4],u-1,v+3,u+1,v-3,u+7,v+2)
    dot(u,v+5,3,2,scales[3])
    dot(u+3,v+8,3,1,scales[1])
  }
  const rise=jaw*18
  shape(scales[0],-24,4,-4,-5,57,-5-rise,56,4,45,11,0,14,-20,10)
  shape(teeth[0],-5,3,54,0,51,6,44,9,8,12)
  shape(teeth[1],1,4,54,0,48,5,23,8)
  shape(c('3f1d31'),-2,1,56,-7-rise,53,1,11,6)
  shape(c('d84e4b'),3,2,38,0,49,1,22,5)
  for(let u=8;u<53;u+=10){
    const v=5-u*.07
    shape(teeth[2],u-2,v+1,u,v-3,u+2,v+1)
  }
  const snout=(u:number,v:number)=>v-rise*clamp((u-5)/50)
  shape(scales[0],-30,7,-26,-9,-7,-18,1,-21,9,-17,17,-11,43,snout(43,-9),50,-13-rise,56,-11-rise,59,-4-rise,53,-rise,15,3,1,6,-10,12)
  shape(scales[2],-27,6,-21,-8,1,-18,16,-10,45,snout(45,-8),51,-11-rise,56,-10-rise,57,-5-rise,47,snout(47,-3),20,0,0,3,-12,10)
  shape(scales[4],-24,-4,-7,-15,1,-19,9,-15,17,-9,44,snout(44,-8),51,-11-rise,55,-10-rise,54,-7-rise,11,-5)
  for(let u=12;u<47;u+=4){
    dot(u,snout(u,-6+(u%5)*.44),1,1,scales[2])
  }
  for(let u=7;u<55;u+=8){
    const v=snout(u,1)
    shape(teeth[2],u-2,v-1,u,v+(u===15||u===47?5:3),u+2,v-1)
  }
  for(let u=-23;u<-5;u+=5){
    dot(u,0,2,2,scales[3])
    dot(u+2,4,2,1,scales[1])
  }
  dot(52,-9-rise,3,2,scales[4])
  dot(52,-9-rise,2,1,shadow)
  dot(3,-11,7,6,scales[0])
  dot(4,-11,5,4,blink?scales[3]:c('ffc333'))
  if(!blink){
    dot(6,-11,1,4,shadow)
    dot(3,-12,1,1,teeth[2])
  }
  shape(scales[4],-10,-22,10,-16,11,-11,-6,-15)
  shape(scales[6],-10,-22,10,-17,11,-15,-5,-19)
  for(let i=-70;i<44;i+=14){
    dot(i,11+(i%5)*.5,5,1,water[4])
    dot(i+3,13+(i%5)*.5,3,1,water[6])
  }
}

// Rare movement by the drain, outside the play surface. Its short trip
// and the fixtures' buzz are functions of the replay tick alone.
function rat(g:Pixels,tick:number){
  const age=tick%1900
  if(age<1100||age>1500)return
  const u=age-1100
  const x=Math.min(50,u*.61-26,61-(u-244)*.61)
  const d=u<206?1:-1,feet=Math.sin(tick*.22)
  const y=373-x*.17+Math.sin(x*.12)*2
  const fur=c('775454'),pink=c('e89286')
  g.oval(x,y,11,3,shadow)
  const back=p(x-8*d,y-3),end=p(x-14*d,y-2+feet*2)
  g.line(back,end,pink)
  g.line(end,p(x-21*d,y-6-feet*2),pink)
  for(const i of [-1,1])g.rect(x+5*i+feet*2,y-2,3,2,pink)
  g.oval(x,y-5,9,5,shadow)
  g.oval(x,y-6,8,4,fur)
  g.oval(x+d*7,y-5,4,3,fur)
  g.oval(x+d*4,y-9,2,2,shadow)
  g.oval(x+d*4,y-9,1,1,pink)
  g.put(x+d*8,y-6,honey)
  g.put(x+d*11,y-4,pink)
}

// The two swimmers answer one another. Wind up slowly, snap in a
// handful of ticks, then let the spray land while the other one winds up.
function chomp(g:Pixels,x:number,y:number,s:number,dir:number,blink:boolean,tick:number,cheer:number){
  const beat=(tick/82+(dir>0?.08:.58))%1
  const open=clamp(beat/.33)*clamp((.6-beat)/.085)
  const strike=clamp((beat-.5)/.1)*clamp((1-beat)/.4)
  const rest=.18+.05*Math.sin(tick/80)
  const jaw=rest+cheer*(open-rest)
  const push=cheer*s*strike
  gator(g,x+dir*push*8,y+push*2,s,dir,jaw,blink)
  if(!cheer||beat<.56)return
  const f=(beat-.56)/.44
  const nose=x+dir*60*s,waterY=y+9*s
  for(let i=0;i<8;i++){
    const t=clamp(f*1.5-i*.068)
    const u=nose+dir*s*t*(6+(i*11)%16)
    const v=waterY-4*t*(1-t)*s*cheer*(9+(i*7)%17)
    if(t===1){
      g.span(u-3*s,u+3*s,waterY+i%2,water[6])
    }else if(t>0){
      g.line(p(u-2*s*dir,v+(1-2*t)*5*s*cheer),p(u,v),water[6],2*s)
      g.oval(u,v,1.3*s*cheer,1.5*s*cheer,water[8])
    }
  }
}

export function animateSewer(g:Pixels,tick:number,cheer:number){
  const t=tick/120
  for(let i=0;i<55;i++){
    const x=(i*79+t*16)%339,y=wall(x)+15+((i*.317)%1)*(bank(x)-wall(x)-45)
    const n=Math.sin(t*2+i*4)
    g.span(x,x+3+n*3,y,water[4+Math.round(n*2)])
  }
  // Drips from the valve land behind the swimmers.
  const f=(t*.8)%1
  if(f<.75)g.rect(251,110+f*f*47,2,4,water[7])
  else g.arc(251,137,(f-.75)*38,(f-.75)*11,water[6])
  const bob=Math.round(Math.sin(t*2))
  chomp(g,44+Math.round(Math.sin(t*.6)*3),174+bob,.98,1,(tick+38)%377<10,tick,cheer)
  chomp(g,195+Math.round(Math.sin(t*.72)*4),137-bob,.49,-1,(tick+121)%423<13,tick,cheer)
  for(let i=0;i<10;i++){
    const age=(i*.39+t*.44)%1
    const x=40+i%4*9+Math.sin(i+age*5)*7
    light(g,x,391-age*56,7+age*11,8+age*14,c('bfefe0'),.26*(1-age))
  }
  light(g,102,49,48,18,honey,.16+.08*Math.cos(tick*.23)*Math.sin(tick*.07))
  rat(g,tick)
}
