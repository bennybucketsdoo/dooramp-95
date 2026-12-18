import { Pixels, c, colors, clamp, point as p, random, tau, tint, tones } from './pixels.ts'
import type { Color, Pt } from './pixels.ts'
import { bush, field, turf } from './yard.ts'
import { reaction } from './crowd.ts'
import type { CrowdState } from '../game/atmosphere.ts'

const dark=c('101d34'),sunlight=c('fff6c4'),white=c('fffce4')
const pine=colors('122639 133b44 185047 2d6c4c 498457 6d9d55 9abb55 ced871')
const rock=colors('192944 31475a 4b6777 738789 979d93 c4c3a8 e1d7a7')
const wood=colors('382031 573036 844637 a25f3d b67c44 d79553 ecbd72 f7d896')
const river=colors('112d4c 12415e 145778 166a86 18829b 269ea8 44b7b1 71cbc0 9cdfcb b4e7d8 d9f5dc')
const gold=colors('7b3f2d b96b2a eca139 ffd357 fff289')
const teal=colors('092d3c 105056 106f76 1a998f 62c4a7 abe5af')
const horizon=86
const farBank=(x:number)=>horizon+Math.sin(x*.036)*2
const nearBank=(x:number)=>Math.max(121,Math.min(314-.534*x,Math.max(257-.51*x,188-.134*x)))

function peaks(g:Pixels){
  const noise=field(117)
  const sky=colors('3482b4 479ec8 59b7db 79cdea 91dce9 b5ecea bdf1df')
  const whitecaps=colors('436394 6a87a0 90adc3 d6e4dc fff5d6')
  const ranges=colors('335478 3d698e 567c9d 6e96ad 90afb8')
  for(let x=0;x<g.w;x++){
    const rise=noise(x/45,.12)+noise(x/12,.8)*.23+noise(x/3,1)*.12
    const far=51-31*rise-17*Math.sin(x*.035)
    const hills=68+rise*21+6*Math.sin(x*.056)
    for(let y=0;y<96;y++){
      const w=noise(x/30,y/5)+noise(x/10,y/3)*.28
      const tone=sky[clamp(Math.floor(y/14+Math.sin(x*y)*.15),0,6)]
      let col=w>.2?tint(tone,sunlight,clamp((w-.2)*3)):tone
      if(y>far)col=ranges[y>far+8?3:4]
      if(y>hills)col=ranges[2]
      g.put(x,y,col)
    }
  }
  // Steep ridges pick up light on their right-hand faces. Break the
  // snowline into bands and isolated patches along the folds.
  for(const [cx,y0,w,h] of [[32,15,128,75],[112,41,103,53],[297,5,122,84],[215,26,104,63]]){
    for(let x=Math.max(0,cx-w);x<Math.min(g.w,cx+w);x++){
      const u=(x-cx)/w
      const slope=y0+h*Math.abs(u)+noise(x/17,0)*13+noise(x/3,1)*5
      for(let y=Math.ceil(slope);y<=91;y++){
        const depth=(y-y0)/h,t=(x-cx)/(y-y0+12)
        const band=noise(t*13+noise(x/17,y/9)*.65,depth*3)
        const lit=band+.19*t+noise(x/6,y/7)*.45
        const snow=depth<.43+band*.37+noise(x/5,y/8)*.21
        const idx=clamp(Math.floor(lit*4+2),0,4)
        g.put(x,y,tint((snow?whitecaps:ranges)[idx],sky[5],.29*depth))
      }
    }
  }
}

function fir(g:Pixels,x:number,y:number,h:number,seed:number,far=false) {
  const rand=random(seed),w=h*.205
  if(h>24){
    g.rect(x-h*.023,y-h*.87,h*.046,h*.87,wood[0])
    g.rect(x,y-h*.82,h*.016,h*.82,wood[2])
  }
  const shade=(n:number)=>far?tint(pine[n],river[7],.28):pine[n]
  for(let i=0;i<10;i++){
    const t=(10-i)/10,y0=y-h*(1-t*.91)
    const size=t*w*(1.14+rand()*.4)
    for(const d of [-1,1]){
      const tip=p(x+d*size,y0)
      g.poly([p(x,y0-h*.3),tip,p(x,y0-h*.05)],shade(d<0?1:3))
      for(let j=0;j<size*1.5;j++){
        const k=rand(),v=y0-h*.15*(1-k)-rand()*h*.043
        const color=shade((d<0?1:3)+(rand()*3|0))
        g.line(p(x+d*k*size,v),p(x+d*k*size*1.24,v+rand()*h*.072),color,h>40?2:1)
        if(h>40)g.span(x+d*k*size-2,x+d*k*size+2,v,color)
      }
    }
  }
}

function forest(g:Pixels){
  const rand=random(417)
  for(let x=0;x<g.w;x+=1.2){
    const h=5+rand()*16+Math.sin(x*.042)*5
    fir(g,x,farBank(x),h,x*9734,true)
  }
  for(let x=0;x<g.w;x+=4){
    const h=4+rand()*12+Math.cos(x*.045)*6
    fir(g,x,farBank(x),h,x+1934)
  }
  for(const [x,h] of [[2,68],[21,42],[39,24],[86,38],[128,29],[271,33],[299,21],[343,48],[360,67],[370,58]]) {
    fir(g,x,farBank(x),h,x*7)
  }
  for(let x=0;x<g.w;x++){
    g.rect(x,farBank(x)-2,1,4,pine[1+(rand()*4|0)])
    if(rand()<.36)g.span(x,x+rand()*5,farBank(x),rock[1+(rand()*4|0)])
  }
}

function boulder(g:Pixels,x:number,y:number,r:number){
  const v=(u:number,w:number)=>p(x+u*r,y+w*r)
  g.oval(x,y,r*1.12,r*.32,rock[0])
  g.poly([v(-1,0),v(-.72,-.62),v(-.04,-.95),v(.72,-.65),v(1,0),v(.22,.23)],rock[2])
  g.poly([v(-.34,-.22),v(.72,-.65),v(1,0),v(.13,.13)],rock[4])
  g.poly([v(-.72,-.63),v(-.04,-.95),v(.72,-.65),v(-.25,-.39)],rock[5])
  g.line(v(-.02,-.95),v(.72,-.65),rock[6])
}

function stream(g:Pixels){
  const noise=field(8382),rand=random(472)
  for(let x=0;x<g.w;x++){
    const start=farBank(x),end=nearBank(x)+noise(x/21,0)*9
    for(let y=Math.floor(start);y<end;y++){
      const u=(y-start)/(end-start)
      const wave=noise(x/30,y/5)+noise(x/10,y/2)*.7+noise(x/3,y/2)*.25
      const value=wave*2.85+3+u*2.5+Math.cos(x*.05+u)*.53
      let col=river[clamp(Math.floor(value),1,8)]
      const reflected=g.a[Math.floor(start-(y-start)*.78)*g.w+clamp(Math.round(x+wave*8),0,g.w-1)]
      if(u<.62)col=tint(col,reflected,clamp(.77-u*1.6+wave*.3))
      if(end-y<4)col=tint(col,river[0],.31)
      if(end-y<1)col=river[8]
      g.put(x,y,col)
    }
  }
  for(let i=0;i<470;i++){
    const x=rand()*g.w,y=farBank(x)+3+rand()*(nearBank(x)-farBank(x)-8)
    const v=rand()
    g.span(x,x+rand()*(v>.75?4:12),y,river[v>.96?9:2+(v*6|0)])
  }
  for(let x=0;x<g.w;x+=3){
    const y=nearBank(x)+noise(x/21,0)*9
    g.oval(x,y+2,4,3,wood[3+(rand()*4|0)])
    if(rand()<.45)boulder(g,x,y+1,2+rand()*4)
    for(let i=0;i<3;i++){
      const t=rand()*8
      g.line(p(x+i,y+6),p(x+i+t*.5,y+5-t),pine[2+(rand()*6|0)])
    }
  }
}

function dock(g:Pixels){
  const rand=random(721)
  // Long tongue of timber, aligned with the trampoline's projection.
  const deck=(u:number,v:number)=>p(-29+u+v,204+u*.47+v*-.48)
  const a=deck(0,-19),b=deck(116,-19),d=deck(116,28)
  g.filterOval(36,278,62,18,v=>tint(v,pine[0],.6))
  for(const u of [56,105]){
    const post=deck(u,-19)
    g.oval(post.x,post.y+18,15,4,pine[1])
    g.rect(post.x-6,post.y,13,19,wood[0])
    g.rect(post.x-4,post.y,9,18,wood[2])
    g.rect(post.x+1,post.y,3,18,wood[4])
    g.rect(post.x-5,post.y+12,10,2,wood[1])
  }
  g.line(p(a.x,a.y+3),p(b.x,b.y+3),wood[0],15)
  g.line(p(b.x,b.y+3),p(d.x,d.y+3),wood[1],15)
  g.line(p(a.x,a.y+6),p(b.x,b.y+6),wood[2])
  g.line(p(b.x,b.y+6),p(d.x,d.y+6),wood[3])
  g.line(p(b.x,b.y+2),p(d.x,d.y+2),wood[4])
  for(let row=0;row<11;row++){
    const u=row*10.5,col=wood[4+(rand()*3|0)]
    g.poly([deck(u,-19),deck(u,28),deck(u+10,28),deck(u+10,-19)],col)
    g.line(deck(u,-19),deck(u,28),wood[1])
    g.line(deck(u+1,-19),deck(u+1,28),wood[7])
    for(let j=0;j<15;j++){
      const k=u+2+rand()*7,v=rand()*39-18
      g.line(deck(k,v),deck(k,v+rand()*6),wood[3+(rand()*4|0)])
    }
    for(const v of [-15,23]){
      const q=deck(u+5,v)
      g.oval(q.x,q.y,1.4,1,dark)
    }
  }
  for(const [u,v] of [[28,27],[105,27],[56,-18],[106,-18]]){
    const q=deck(u,v)
    g.rect(q.x-6,q.y-18,13,23,wood[0])
    g.rect(q.x-4,q.y-18,10,22,wood[3])
    g.rect(q.x+2,q.y-18,3,22,wood[5])
    g.oval(q.x,q.y-18,7,4,wood[1])
    g.oval(q.x,q.y-18,6,3,wood[6])
    g.arc(q.x,q.y-18,3,1,wood[4])
    for(let i=0;i<3;i++){
      g.line(p(q.x-6,q.y-8-i*3),p(q.x+6,q.y-6-i*3),wood[6],2)
      g.put(q.x-1,q.y-7-i*3,wood[7])
    }
  }
  // An orange life ring lashed to the dock.
  const ring=(x:number,y:number,r:number,col:Color,w:number,t=0,end=tau)=>g.arc(x,y,r,r*.64,col,w,t,end)
  ring(41,229,15,dark,9)
  ring(41,228,15,c('ae342f'),7)
  ring(41,226,15,c('ed5931'),6)
  for(let i=0;i<4;i++)ring(41,226,15,white,6,i*tau/4-.23,i*tau/4+.23)
  ring(41,225,17,wood[7],1,3.1,5)
}

function landingSign(g:Pixels){
  // Stencilled block letters, with two planks cut from the same cedar.
  const letters:Record<string,number[]>={
    R:[30,17,17,30,20,18,17],I:[31,4,4,4,4,4,31],V:[17,17,17,17,10,10,4],
    E:[31,16,16,30,16,16,31],K:[17,18,20,24,20,18,17],N:[17,25,25,21,19,19,17],
    G:[15,16,16,23,17,17,15],S:[15,16,16,14,1,1,30],
  }
  const rand=random(72191)
  g.filterOval(38,347,47,9,v=>tint(v,dark,.54))
  for(const x of [12,57]){
    g.rect(x,296,11,53,wood[0])
    g.rect(x+1,296,8,52,wood[3])
    g.rect(x+7,296,2,52,wood[5])
    g.rect(x+1,296,9,1,wood[7])
  }
  for(const [row,word] of ['RIVER','KINGS'].entries()){
    const y=299+row*19
    g.rect(2,y,76,21,wood[0])
    g.rect(3,y+1,73,18,wood[4])
    g.rect(3,y,73,1,wood[7])
    g.rect(5,y+2,69,16,teal[1])
    for(let k=0;k<55;k++){
      const x=5+rand()*59
      g.span(x,x+rand()*9,y+2+rand()*14,rand()>.45?teal[0]:teal[2])
    }
    for(const x of [7,72])g.oval(x,y+9,1,1,rock[5])
    for(const [i,letter] of Array.from(word).entries()){
      letters[letter].forEach((bits,j)=>{
        for(let k=0;k<5;k++)if(bits&(16>>k)){
          const a=11+i*12+k*2,b=y+3+j*2
          g.rect(a+1,b+1,2,2,dark)
          g.rect(a,b,2,2,row?gold[j<3?4:3]:white)
        }
      })
    }
  }
  reeds(g,16,353,17)
  reeds(g,58,351,14)
}

function banner(g:Pixels,x:number,y:number){
  g.oval(x+5,y,10,3,pine[1])
  g.rect(x-2,y-81,5,81,wood[0])
  g.rect(x,y-81,2,81,wood[5])
  g.oval(x,y-83,4,4,gold[0])
  g.oval(x,y-84,3,3,gold[3])
  const shape=(dx:number,dy:number)=>p(x+dx*.58,y+dy*.7-78)
  g.poly([shape(-1,0),shape(-45,-6),shape(-45,29),shape(-1,34)],dark)
  g.poly([shape(-2,2),shape(-43,-4),shape(-43,28),shape(-2,31)],gold[3])
  g.poly([shape(-2,4),shape(-41,-2),shape(-41,26),shape(-2,29)],teal[2])
  g.poly([shape(-36,6),shape(-28,12),shape(-24,5),shape(-19,13),shape(-11,9),shape(-14,21),shape(-32,19)],gold[3])
  g.line(shape(-32,21),shape(-14,23),gold[4],2)
  for(const [dx,dy] of [[-36,5],[-24,4],[-11,8]]){
    const tip=shape(dx,dy)
    g.oval(tip.x,tip.y,1,1,white)
  }
}

function reeds(g:Pixels,x:number,y:number,r:number) {
  const rand=random(x*782)
  for(let i=0;i<48;i++){
    const dx=(rand()-.5)*r*2,v=y+rand()*8,h=rand()*r*.7
    const tip=p(x+dx*1.4,v-h)
    g.line(p(x+dx,v),tip,pine[1+(rand()*6|0)],1+Math.floor(rand()*2))
    if(i%9===0){
      g.rect(tip.x-1,tip.y-10,3,11,wood[0])
      g.rect(tip.x,tip.y-9,1,8,wood[4])
    }
  }
}

export function paintRiver(g:Pixels) {
  turf(g)
  // The river turns away from the lawn behind two pines. The shoreline
  // slopes back to the left at the bend, leaving dry turf beyond it.
  const landscape=new Pixels(350,272)
  peaks(landscape);forest(landscape);stream(landscape)
  for(let y=0;y<landscape.h;y++){
    const width=landscape.w-Math.round(y*.1)
    for(let x=0;x<width;x++){
      const col=landscape.a[y*landscape.w+x]
      if(col)g.put(x,y,col)
    }
  }
  fir(g,338,87,112,44)
  fir(g,343,119,103,43)
  bush(g,347,120,24,17,86,0)
  bush(g,643,260,21,50,491,0)
  bush(g,612,479,68,34,4,0)
  bush(g,3,457,61,48,197,1)
  for(const [x,y,r] of [[14,390,31],[48,417,21],[579,455,27],[622,438,19]])boulder(g,x,y,r)
  reeds(g,39,432,39);reeds(g,618,456,42);reeds(g,17,376,24)
  dock(g)
  landingSign(g)
  banner(g,636,346)
}

const kits=[
  ['ff6c33','199b91','f8bc7f','573837'],
  ['e73478','ffca34','a36545','342335'],
  ['ffe13e','2468c9','d88b5c','301e28'],
  ['25c1bc','e24449','f3b786','a04c34'],
  ['8766e3','28a783','bb7544','392338'],
].map(([tube,shirt,skin,hair])=>({
  tube:tones(c(tube)),shirt:tones(c(shirt)),skin:tones(c(skin),c('311b29'),sunlight),hair:c(hair)
}))

function limb(g:Pixels,a:Pt,b:Pt,pal:Color[],size:number){
  const w=Math.max(1,Math.round(size))
  g.line(a,b,dark,w+2)
  g.oval(b.x,b.y,w*.5+1,w*.5+1,dark)
  g.line(a,b,pal[2],w)
  g.oval(b.x,b.y,w*.5,w*.5,pal[3])
  g.line(p(a.x+1,a.y),p(b.x+1,b.y),pal[4],Math.max(1,w-2))
}

function splash(g:Pixels,x:number,y:number,s:number,tick:number,cheer:number,beat:number) {
  const a=.25+.75*cheer
  for(let i=0;i<6;i++){
    const f=(tick/55+i*.38)%1,side=i%2?1:-1
    const u=x+side*(18+f*14)*s,v=y-(1-f)*f*a*(i*8+22)*s
    g.line(p(u,v),p(u-f*2*side,v+s*a*2),river[10],cheer>.5?2:1)
    if(f>.68)g.span(u-4,u+4,y+1,river[9])
  }
  if(!cheer)return
  // A foot slaps the river just as its side of the tube drops back.
  // Fast spray breaks into separate drops, then little landing rings.
  for(const side of [-1,1]){
    const phase=(beat+.93+side*.055)%1
    const foam=Math.sin(Math.PI*clamp((phase-.04)/.73))*s*cheer
    if(foam>.15){
      const u=x+side*23*s
      g.oval(u,y,9*foam,3*foam,river[6])
      g.oval(u+2*side,y-foam,6*foam,1.8*foam,river[10])
      g.oval(u-2*side,y-3*foam,2.2*foam,1.9*foam,white)
    }
    for(let i=0;i<6;i++){
      const f=(phase+i*.057)%1
      const u=x+side*s*(20+f*(10+i*2))
      const h=(11+(i*17)%25)*cheer*s
      const v=y-4*f*(1-f)*h
      if(f>.8){
        const r=(f-.8)*34*s*cheer
        g.arc(u,y,r,r*.25,river[9])
        continue
      }
      const size=s*cheer*(1-f*.85)
      const tail=p(u-side*4*size,v+size*(8-17*f))
      g.line(tail,p(u,v),river[5],Math.round(5*size))
      g.line(tail,p(u,v),river[9],Math.round(3*size))
      g.oval(u,v,1.8*size,2.5*size,white)
    }
  }
}

// Back half of an inflatable, the sitter, then the raised front rim and
// feet. The stripes follow the curvature even when the fan is leaning.
function tube(g:Pixels,x:number,y:number,s:number,i:number,tick:number,cheer:number,state?:CrowdState) {
  const at=(u:number,v:number)=>p(x+u*s,y+v*s)
  const dot=(u:number,v:number,rx:number,ry:number,col:Color)=>{
    g.oval(x+u*s,y+v*s,rx*s,ry*s,col)
  }
  const {tube,shirt,skin,hair}=kits[i]
  const wave=Math.sin(tick*.068+i)
  // Follow position, not the tube index, so the wave always travels
  // upstream even when the first fan wraps around the bend on a replay.
  const beat=(1+(tick*.011-x*.003)%1)%1
  const response=state&&reaction(state,0,Math.max(0,Math.round(x/53)))
  const watch=response?.watch??0
  const gasp=Math.max(response?.gasp??0,response?.shock??0)
  const pulse=response?.wave??0
  if(response)cheer=Math.max(cheer*(1-gasp),response.power,.5*response.applause)
  const surge=Math.max(pulse,.5+.5*Math.cos(beat*tau))
  const join=clamp(cheer/.55)
  const big=clamp((cheer-.55)/.45)
  const waterline=y+9*s
  dot(3,5,28,10,river[2])
  for(let j=0;j<5;j++){
    const t=wave*2+j*1.8
    g.span(x-(21-j*3)*s+t,x+(18-j*4)*s+t,y+(14+j)*s,j%2?river[5]:river[4])
  }
  y-=s*cheer*(surge*7-2)
  dot(0,1,26,12,dark)
  dot(0,0,25,12,tube[1])
  dot(0,-3,25,10,tube[3])
  dot(0,-5,23,8,tube[4])
  dot(0,-4,16,6,tube[1])
  dot(0,-3,14,5,dark)
  const lift=join*(1+surge*(4+big*3))+watch*4-gasp*2
  const shoulder=-17-lift
  for(const side of [-1,1]){
    const idle=clamp((Math.cos(tick*.013+i*2+side*.28)-.65)*3)
    // Crowns raise a wide V, two fans punch one fist up and the green
    // shirt in the violet tube claps both palms above their head.
    const pump=(i===1||i===2)&&side===(i===1?1:-1)
    const up=Math.max(idle*(1-join-watch-gasp),join*(pump?.18+.32*surge:.34+.66*surge),
      watch*(side===1?.64:.29),gasp*.83,pulse)
    const clap=i===4?clamp((up-.67)*4)*join:0
    const elbow=at(side*(13+up*2-4*clap),shoulder+7-17*up)
    const hand=at(side*(20+wave*4*up)*(1-.93*clap-.6*gasp),-5-31*up-lift-up*(3*big+5*clap))
    limb(g,elbow,hand,skin,3.4*s)
    limb(g,at(side*7,shoulder+1),elbow,shirt,4*s)
    if(up>.7&&join>.5){
      g.oval(hand.x,hand.y,3*s,3*s,dark)
      g.oval(hand.x,hand.y,2*s,2*s,skin[4])
    }
  }
  g.poly([at(-11,shoulder),at(7,shoulder-3),at(10,-3),at(-7,1)],dark)
  g.poly([at(-9,shoulder+1),at(6,shoulder-1),at(8,-2),at(-6,0)],shirt[3])
  g.line(at(-7,shoulder+2),at(-5,-2),shirt[1],3*s)
  g.line(at(7,shoulder+2),at(8,-3),shirt[5])
  g.line(at(-3,shoulder+4),at(6,shoulder+3),shirt[5],2*s)
  const head=shoulder-8
  dot(-2,head,7,8,dark)
  dot(-2,head-1,6,6,hair)
  dot(0,head+1,5,6,skin[3])
  dot(1,head+4,2,1+gasp,cheer>.3||gasp>.35||watch>.6?dark:skin[1])
  dot(-5,head-1,2,4,hair)
  if(i%2===0){
    dot(-2,head-5,6,3,shirt[4])
    g.line(at(-7,head-3),at(8,head-4),dark,2*s)
    g.line(at(-7,head-4),at(8,head-5),shirt[4],s)
  } else {
    dot(-7,head-5,4,4,hair)
    dot(-3,head-4,5,2,hair)
  }
  g.line(at(-4,head),at(5,head),dark,2*s)
  dot(2,head-1,1,.5,white)
  // A few River Kings fans wear crowns.
  if(i===0||i===3){
    const pts=[at(-9,head-12),at(-5,head-8),at(-2,head-14),at(2,head-8),at(6,head-12),at(4,head-5),at(-8,head-4)]
    g.poly(pts,gold[3])
    g.line(pts[5],pts[6],gold[1],2*s)
    dot(-2,head-7,1,1,c('bc1534'))
    for(let k=0;k<5;k+=2)g.oval(pts[k].x,pts[k].y,s,s,gold[4])
  }
  const arc=(r:number,v:number,col:Color,w:number,start=0,end=Math.PI)=>{
    g.arc(x,y+v*s,r*s,8*s,col,Math.round(w*s),start,end)
  }
  arc(20,-2,tube[3],9)
  arc(20,-4,tube[4],6)
  arc(21,-6,tube[5],1)
  for(const a of [.25,1.3,2.49]){
    arc(20,-2,tube[5],8,a-.13,a+.13)
    arc(19,-4,white,5,a-.13,a+.13)
  }
  for(const side of [-1,1]){
    const kick=cheer*(.5+.5*Math.cos((beat+side*.12)*tau))
    const knee=at(6+6*side,-4-5*kick)
    const foot=at(10+7*side+8*kick,11+side*wave*2-12*kick)
    limb(g,at(3+4*side,1),knee,shirt,5*s)
    limb(g,knee,foot,skin,3.5*s)
    g.oval(foot.x+2*s,foot.y,3*s,2*s,skin[3])
  }
  splash(g,x,waterline,s,tick+i*27,cheer,beat)
}

function kayak(g:Pixels,x:number,y:number,tick:number) {
  const {tube,skin,shirt}=kits[0]
  const at=(u:number,v:number)=>p(x+u,y+v)
  const a=Math.sin(tick*.027)*.53
  const blade=(u:number)=>at(Math.cos(a)*u,-9+Math.sin(a)*u)
  g.oval(x+2,y+3,34,3,river[2])
  g.poly([at(-36,-5),at(-25,2),at(-12,5),at(24,2),at(35,-5),at(7,-7),at(-16,-6)],tube[1])
  g.poly([at(-36,-5),at(-17,2),at(25,0),at(35,-5),at(8,-7),at(-16,-6)],tube[3])
  g.line(at(-28,-4),at(18,-6),tube[5])
  g.oval(x,y-3,12,3,dark)
  limb(g,at(1,-4),at(-1,-13),shirt,7)
  g.oval(x-2,y-18,4,5,dark)
  g.oval(x-3,y-18,3,3,skin[3])
  g.oval(x-2,y-21,4,2,gold[3])
  g.line(at(-7,-20),at(1,-20),gold[3])
  g.line(blade(-23),blade(23),dark,2)
  for(const side of [-1,1]){
    const v=blade(24*side)
    g.line(blade(17*side),v,gold[2],4)
    g.line(blade(17*side),v,gold[4])
    limb(g,at(side*3,-13),blade(side*7),skin,2)
    if(v.y>=y)g.span(v.x-4,v.x+3,y+2,white)
  }
}

// The river springs from behind a stand of firs at the far bend.
const channel=new Pixels(345,215)
const bend=Array.from({length:channel.h},(_,y)=>
  Math.floor(335+5*Math.sin(y*.49)+4*Math.cos(y*.12)))

export function animateRiver(g:Pixels,tick:number,cheer:number,state?:CrowdState){
  channel.a.fill(0)
  for(let i=0;i<125;i++){
    const x=360-(tick*.22+73*i)%370
    const f=(i*.618)%1,y=91+f*(80-.175*x)
    const v=Math.sin(i+.049*tick)
    channel.span(x,x+4+3*v,y,river[v>.74?10:4+i%4])
  }
  // Keep the paddler in a pocket of open water between two inner tubes.
  const boat=359-(tick*.093+264)%410+Math.sin(tick*.021)*3
  kayak(channel,boat,101+Math.sin(tick*.03),tick)
  for(let i=0;i<5;i++){
    const u=(tick*.093+82*i+305)%410
    const x=359-u
    const y=98+u*.174+Math.sin(tick*.036+i*2)*1.35+i%2*6
    const s=clamp(u/86)*(.51+u*.00197)
    if(s>.1)tube(channel,x,y,s,i,tick,cheer,state)
  }
  for(let y=40;y<channel.h;y++){
    let src=channel.w*y,dst=g.w*y
    for(let x=0;x<bend[y];x++,src++,dst++){
      const col=channel.a[src]
      if(col)g.a[dst]=col
    }
  }
}
