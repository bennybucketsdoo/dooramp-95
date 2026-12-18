import { Pixels, c, colors, clamp, point as p, random, tint } from './pixels.ts'
import type { Color } from './pixels.ts'
import { field } from './yard.ts'
import { summitBirds } from './summitBirds.ts'
import { sideline, summitFan } from './summitFan.ts'
import type { CrowdState } from '../game/atmosphere.ts'

// Open snowfield high above the clouds. Confine the treeline and the
// cabin to the left so the complete goal frame stands in untouched snow.
const slate=colors('101125 1e1b2c 2c2839 434052 555264 6d6b7b 888b99 adb4bf cddad5')
const oak=colors('1a1221 301b24 55272a 74362b 994d2d b86b3e dc9050 f6bb6b')
const brass=colors('4d2531 78412c ad6535 e3983e f9c852 ffe49a fff8cb')
const ice=colors('234669 336289 5993b6 88bcdc b4e1f5 daf6ff fffef9')
const fir=colors('0d2c43 11405a 235a70 387487 52939d 7cb5be')
const flame=colors('811f21 b92c12 e84b12 ff7610 ffa619 ffdb47 fff6a0 fffff0')
const ink=slate[0],fire=c('ff7c21')

const alpine=colors('1f396a 335387 4877a6 6b9ec9 88b4dc a6cce4 c1def1 d6edf9 f7f8f8')
const sky=colors('4078b8 78b5db b5dfef fcd6c4 fda885')
const sun=c('fff5ca')
const boulder=colors('122435 273353 3f5277 65779a 81abc5 a8d2e2')

// Jagged snow cornices, with a darker, broken face towards the valley.
function peak(g:Pixels,x:number,y:number,w:number,h:number,depth:number,seed:number){
  const grain=field(seed)
  for(let u=-w;u<=w;u++){
    const ridge=Math.abs(u)/w
    const noise=grain(u*.055,12)*15+grain(u*.2,18)*5+grain(u*.49,29)*3
    const tip=Math.floor(y+ridge*h+noise*clamp(ridge*8))
    for(let j=tip;j<y+h+12;j++){
      const fall=j-y,slope=u+fall*.2+grain(j*.064,73)*10
      const vein=grain((u+fall*(slope>0?-.6:.49))*.145,j*.037)
      const gravel=grain(u*.4,j*.4)
      const light=slope<0
      const snow=j-tip<9+18*vein+8*gravel+5*Math.sin(u*.4)
      const band=light?snow?8:5:snow?5:1
      const k=clamp(Math.floor(band+vein*3+gravel*2),0,8)
      const col=snow&&light?tint(alpine[k],sun,.47):alpine[k]
      g.put(x+u,j,tint(col,alpine[6],clamp(depth+.85*(j-y)/h)))
    }
  }
}

function skyline(g:Pixels){
  const rand=random(3092)
  for(let y=0;y<240;y++){
    const z=clamp(y/24,0,3.99),i=Math.floor(z)
    g.span(0,375,y,tint(sky[i],sky[i+1],z-i))
  }
  g.filterOval(128,62,97,51,(col,x,y)=>tint(col,sun,.88*clamp(1-Math.hypot((x-128)/97,(y-62)/51))))
  g.oval(128,61,13,13,sun)
  for(let j=0;j<45;j++){
    const x=Math.floor(rand()*345),y=13+rand()*56
    g.oval(x,y,3+rand()*24,1+rand(),tint(g.a[Math.round(y)*g.w+x],ice[5],.41))
  }
  for(const [x,y] of [[0,52],[48,29],[97,58],[154,52],[252,27],[304,43],[352,17]]){
    peak(g,x,y,66,60,.3,451+x)
  }
  peak(g,220,35,88,84,.09,811)
  peak(g,171,52,57,76,.055,119)
  peak(g,288,58,72,65,.098,483)
  for(let j=0;j<122;j++){
    const x=Math.floor(rand()*356),y=Math.floor(92+rand()*43)
    g.oval(x,y,8+rand()*36,rand()*3,tint(g.a[y*g.w+x],ice[5],rand()*.6))
  }
  for(let y=118;y<211;y++)for(let x=0;x<350;x++){
    const i=y*g.w+x
    g.a[i]=tint(g.a[i],ice[4],clamp((y-118)/20))
  }
  for(let i=0;i<89;i++){
    const x=Math.floor(rand()*342)
    pine(g,x,151-33*(x/350)**2,13+rand()*28,true)
  }
}

const ridgeY=(x:number)=>184-.24*x-130*(Math.max(0,x-222)/139)**2
const brink=(x:number)=>362+Math.sin(x*.064)*8+Math.sin(x*.22)*3+.61*x
const fireX=52,fireY=230
function snowfield(g:Pixels){
  const randomField=field(7142),rand=random(231)
  for(let x=0;x<640;x++){
    const edge=Math.round(ridgeY(x)+randomField(x*.093,1)*10+rand()*3)
    const drop=brink(x)
    for(let y=Math.max(0,edge);y<480;y++){
      const front=y-edge
      const d=drop-y
      const bump=randomField(x*.023,y*.056)+randomField(x*.11,y*.23)*.35
      if(d<0){
        const crease=randomField((x+y*.074)*.063,y*.012)
        const n=bump*.76+crease*1.65+rand()*.23
        const shade=clamp(Math.floor(4+n*4+d*.047),0,5)
        let col=boulder[shade]
        if(d>-7&&crease>-.24)col=ice[3]
        else if(d>-16&&n>.56)col=ice[4]
        if(d<-43)col=tint(col,ice[4],clamp((-d-43)/98)*.72)
        g.put(x,y,col)
        continue
      }
      const shadow=clamp(1-(front+12*bump)/55)
      const shine=clamp(1-Math.abs(front-4)/6)
      const frost=clamp(.57+.22*bump+rand()*.03-.25*shadow+.34*shine+.24*clamp(1-d/9))
      let col=tint(alpine[4],alpine[8],frost)
      const hot=clamp(1-Math.hypot((x-fireX)/104,(y-fireY)/64))
      if(hot>0)col=tint(col,c('ffa446'),hot*hot*.94)
      g.put(x,y,col)
    }
  }
  for(let i=0;i<490;i++){
    const x=rand()*640,y=rand()*480
    if(y<ridgeY(x)+16||y>brink(x)||x>367&&y<204)continue
    const r=rand()
    if(r<.7)g.oval(x,y,1+rand()*6,1,r<.37?alpine[7]:alpine[6])
    else g.put(x,y,ice[6])
  }
  // Faint tracks leading in from the edge of the clearing.
  for(const [x,y] of [[16,351],[375,455],[458,252]]){
    for(let i=0;i<11;i++){
      const xx=x+i*10,yy=y-i*4+(i%2)*4+Math.sin(i*.52)*4
      if((xx-264)**2/192**2+(yy-300)**2/116**2<1||yy>brink(xx)-12)continue
      g.oval(xx,yy,3,1,ice[3]);g.span(xx-2,xx+1,yy+1,ice[6])
    }
  }
  // Broken blue ice on the exposed lip of the plateau.
  for(let x=0;x<226;x+=rand()*9+4){
    const y=brink(x),len=rand()*32+9
    g.poly([p(x-5,y),p(x+4,y),p(x+1,y+len)],ice[2])
    g.line(p(x-3,y),p(x+1,y+len),ice[4],2)
    g.line(p(x-4,y),p(x-1,y+len*.58),ice[6])
    g.oval(x,y-1,7,2,ice[5])
  }
}
function pine(g:Pixels,x:number,y:number,h:number,far:boolean){
  const r=random(x*53+h)
  const recolor=(col:Color)=>far?tint(col,ice[4],.38):col
  g.rect(x-1,y-h,2,h,recolor(fir[0]))
  for(let i=6;i>=0;i--){
    const top=y-h+i*h*.109,w=h*(.054+i*.019)
    for(const dir of [-1,1]){
      const end=top+h*.23,tip=x+dir*w
      g.poly([p(x,top),p(tip,end-2),p(x,end)],recolor(fir[dir>0?0:2]))
      for(let j=0;j<=w;j++){
        const yy=top+2+h*.17*j/w+r()*2
        g.rect(x+j*dir,yy,1,1+r()*3,recolor(ice[dir>0?3:5]))
        if(r()>.7)g.put(x+j*dir,end-r()*2,recolor(fir[4]))
      }
    }
  }
}

// Freddie Johnson's cabin. Its name is part of the timber sign.
const letters:Record<string,number[]> = {
  F:[31,16,16,30,16,16,16],R:[30,17,17,30,20,18,17],E:[31,16,16,30,16,16,31],
  D:[30,17,17,17,17,17,30],I:[31,4,4,4,4,4,31],J:[31,2,2,2,2,18,12],
  "'":[24,24,8,16,0,0,0],S:[15,16,16,14,1,1,30],
}
function cabin(g:Pixels){
  const rand=random(701)
  g.oval(265,121,55,5,ice[3])
  g.rect(224,93,76,28,oak[1])
  for(let y=96;y<121;y+=3){
    g.rect(226,y,61,2,oak[4]);g.rect(287,y,13,2,oak[2])
    g.rect(225,y,2,2,oak[6]);g.rect(284,y,2,2,oak[6])
  }
  g.rect(283,64,8,21,slate[2])
  for(let y=65;y<81;y+=3)g.rect(284,y,5,2,slate[4])
  g.rect(281,62,12,4,slate[1]);g.rect(281,61,12,2,ice[6])
  const roof=[p(216,94),p(255,66),p(276,68),p(308,94),p(305,98),p(217,98)]
  g.poly(roof,oak[1])
  g.poly([p(215,92),p(254,64),p(277,66),p(309,93),p(293,94),p(254,72),p(218,95)],ice[6])
  g.poly([p(254,64),p(277,66),p(309,93),p(294,93)],ice[4])
  g.line(p(255,65),p(294,93),ice[6],3)
  g.poly([p(224,93),p(254,72),p(286,93)],oak[3])
  g.oval(255,83,5,5,oak[1]);g.oval(255,83,3,3,flame[5])
  g.rect(255,79,1,8,oak[2]);g.rect(251,83,8,1,oak[2])
  for(const x of [231,268,289]){
    g.rect(x-2,102,14,13,oak[1]);g.rect(x,103,10,10,flame[4])
    g.rect(x+1,104,8,7,flame[6]);g.rect(x+4,103,2,10,oak[2])
    g.rect(x,108,10,1,oak[2]);g.rect(x-2,114,14,2,ice[6])
  }
  g.rect(249,101,12,20,oak[1]);g.rect(250,102,10,18,oak[3])
  g.rect(252,104,6,6,brass[4]);g.rect(257,113,2,2,brass[5])
  g.rect(219,90,70,12,oak[1]);g.rect(220,91,68,10,oak[2]);g.rect(221,91,66,1,brass[3])
  let pen=224
  for(const ch of "FREDDIE J'S"){
    letters[ch]?.forEach((row,y)=>{
      for(let j=0;j<5;j++)if(row&(16>>j))g.put(pen+j,93+y,brass[6])
    })
    pen+=ch===' '||ch==="'"?3:6
  }
  for(let i=0;i<12;i++)g.oval(222+rand()*80,121,3+rand()*5,1+rand()*2,ice[5])
  for(let i=0;i<7;i++)g.oval(255+i*3,121+i*2,2+i,1,ice[4])
}


// Set the cabin into a drift on the near ridge, with a short trail to the fire.
function lodge(g:Pixels){
  const rand=random(918)
  const temp=new Pixels(320,146)
  cabin(temp)
  g.oval(74,167,87,16,ice[4]);g.oval(74,160,79,13,ice[5])
  for(let y=0;y<115;y++)for(let x=0;x<145;x++){
    const color=temp.a[(Math.floor(y/1.5)+60)*temp.w+Math.floor(x/1.5)+213]
    if(color)g.put(x+6,y+70,color)
  }
  for(let j=0;j<8;j++)g.oval(79-1.8*j+Math.cos(j*3)*3,179+3.9*j,2,1,ice[3])
  for(const [x,y,h] of [[3,180,124],[17,193,82],[156,166,78],[134,186,72],[200,154,59],
      [223,145,44],[258,131,60],[293,106,57],[315,76,82],[334,53,73]]){
    g.oval(x+6,y-3,h*.26,4,ice[3])
    pine(g,x,y,h,false)
    g.oval(x-3,y,h*.18,2,ice[6])
  }
  // The trees below the exposed lip of the ice make the drop readable.
  for(const [x,y,h] of [[7,437,143],[25,442,85],[12,471,94],[51,494,86],[75,500,58],
    [621,475,91],[633,452,72],[600,488,66],[556,493,62],[487,494,44]]){
    g.oval(x,y,h*.34,8,ice[4]);pine(g,x,y,h,false)
    g.oval(x+1,y,h*.19,3,ice[5])
  }
  for(let i=0;i<48;i++){
    const x=rand()*214,y=brink(x)-5-rand()*10
    g.oval(x,y,3+rand()*4,1+rand()*2,rand()>.6?ice[4]:ice[6])
  }
}

function campfire(g:Pixels){
  const rand=random(307)
  g.oval(fireX,fireY+5,36,15,ice[3])
  g.oval(fireX,fireY,34,17,oak[0]);g.oval(fireX,fireY,31,14,oak[2])
  for(let i=0;i<14;i++){
    const x=fireX+Math.cos(i*.449)*32,y=fireY+Math.sin(i*.449)*15
    const size=rand()*2+6
    g.oval(x,y,size+1,size*.65+1,ink)
    g.oval(x,y,size,size*.65,slate[3])
    g.oval(x,y-1,size-1,size*.36,y<fireY?slate[6]:oak[5])
    g.line(p(x-2,y-3),p(x+1,y-2),y<fireY?ice[4]:brass[4])
  }
  for(let i=0;i<90;i++){
    const x=fireX-20+rand()*40,y=fireY-5+rand()*12
    g.oval(x,y,1+rand(),1,flame[i%5])
  }
  for(const [x,y,dx,dy] of [[32,227,33,8],[36,235,34,-10],[62,235,-17,-15],[47,236,20,-12]]){
    const a=p(x,y),b=p(x+dx,y+dy)
    g.line(a,b,ink,10);g.line(a,b,oak[2],7)
    g.line(p(x,y-3),p(x+dx,y+dy-3),flame[2],2)
    g.oval(x,y,4,4,brass[2]);g.oval(x,y,3,3,oak[2]);g.put(x,y,oak[5])
  }
  g.oval(25,272,27,7,ice[3]);g.oval(25,270,23,6,slate[3])
  for(const [x,y] of [[6,272],[18,274],[30,276],[12,264],[23,266],[18,255]]){
    g.line(p(x,y),p(x+17,y-11),oak[0],12)
    g.line(p(x,y-2),p(x+17,y-13),oak[3],5)
    g.oval(x,y,5,5,oak[6]);g.oval(x,y,4,4,oak[4])
    g.arc(x,y,3,3,oak[2]);g.oval(x,y,1,1,oak[2])
  }
}

// One loose high-top, partly sunk into the snow at the end of the tracks.
function lostShoe(g:Pixels){
  const at=(x:number,y:number)=>p(51+x,313+y)
  const red=colors('551633 9d2538 e84038 ff8161')
  g.oval(53,318,19,4,ice[3])
  g.oval(52,317,16,3,ice[1])
  g.poly([at(-15,-10),at(-11,-12),at(-6,-10),at(-1,-13),at(6,-4),at(14,-2),
    at(17,1),at(16,5),at(6,7),at(-14,4)],ink)
  g.poly([at(-14,-9),at(-5,-8),at(-1,-11),at(6,-3),at(13,-1),at(16,2),
    at(6,4),at(-13,1)],red[1])
  g.poly([at(-13,-7),at(-6,-6),at(-2,-9),at(6,-2),at(12,0),at(8,2),at(-13,0)],red[2])
  g.line(at(-14,2),at(6,5),ice[5],2);g.line(at(6,5),at(15,3),ice[5],2)
  g.line(at(-12,-10),at(-7,-9),red[3])
  g.oval(41,309,2,2,ice[6]);g.put(41,309,red[0])
  for(let j=0;j<3;j++)g.line(at(-4+j*3,-5+j*2),at(j*3,-8+j*2),ice[6])
  g.line(at(6,-2),at(11,-1),ice[6],2)
  g.oval(44,318,10,1,ice[6]);g.oval(63,319,7,1,ice[6])
}

export function paintTitans(g:Pixels){
  skyline(g)
  snowfield(g)
  lodge(g)
  campfire(g)
  lostShoe(g)
  sideline(g)
}

const flakes=(()=>{
  const rnd=random(840)
  return Array.from({length:143},()=>[rnd()*339,rnd()*158,rnd()*.5+.6])
})()
export function animateTitans(g:Pixels,tick:number,cheer:number,state?:CrowdState){
  const t=tick/120
  summitFan(g,tick,cheer,state)
  // Wisps of mist moving through the mountain passes behind the pines.
  for(let i=0;i<11;i++){
    const xx=93+((t*4+71*i)%208),yy=83+16*Math.cos(i*83+t*.2)
    g.filterOval(xx,yy,28,4,(col,x,y)=>{
      if(x<153||x>290)return col
      const shape=clamp(1-Math.hypot((x-xx)/28,(y-yy)/4))
      return tint(col,ice[5],shape*.57*clamp((x-153)/22))
    })
  }
  for(let i=0;i<14;i++){
    const a=(i/14+t*.26)%1,x=117+17*a+Math.sin(6*a+t)*a*6,y=69-45*a
    g.filterOval(x,y,2+8*a,2+4*a,col=>tint(col,ice[5],.19*(1-a)))
  }
  for(const [sx,sy,speed] of flakes){
    const x=Math.round(sx+4*Math.sin(sy+t*speed)),y=Math.round((sy+t*speed*15)%158)
    if(y>ridgeY(x)||x>23&&x<119&&y>108&&y<140)continue
    g.put(x,y,ice[6])
    if(speed>1)g.put(x,y-1,ice[5])
  }
  summitBirds(g,tick)
  const pulse=1+.09*Math.sin(t*18)+.05*Math.sin(t*27)+.28*cheer
  g.filterOval(fireX,fireY,37,25,(col,x,y)=>{
    const u=Math.hypot((x-fireX)/39,(y-fireY)/24)
    return tint(col,fire,clamp(1-u)*.49*pulse)
  })
  for(let i=0;i<7;i++){
    const root=fireX-14+i*4.6,phase=t*(6.4+(i%3)) +i*3.66
    const across=1-Math.abs(i-3)/5
    const h=Math.round((27+8*Math.sin(phase)+6*Math.cos(phase*2.3))*across*pulse)
    for(let j=h;j>=0;j--){
      const a=j/h
      const x=root+Math.sin(phase+a*4)*(.8+a*3)+a*Math.sin(phase*.45)*3+a*3
      const y=fireY-5-j+Math.round(Math.cos(i)*3)
      const w=(4+Math.sin(phase+2*a))*(1-a)**.72
      g.span(x-w,x+w,y,flame[1+Math.floor((1-a)*2)])
      g.span(x-w*.64,x+w*.64,y,flame[2+Math.floor((1-a)*4)])
      if(a<.42)g.span(x-w*.37,x+w*.37,y,flame[6])
    }
  }
  for(let i=0;i<9+cheer*17;i++){
    const a=(i*.382+t*(.7+i%4*.11))%1
    const x=fireX+Math.cos(i*3.8)*14+6*Math.sin(i+8*a)+a*7
    const y=fireY-9-a*(39+cheer*10)
    g.rect(x,y,1,1+(i%2),flame[4-Math.floor(a*4)])
  }
}
