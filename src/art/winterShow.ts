import type { Snapshot } from '../shared.ts'
import { glyphRuns, periodText, clockText } from '../ui/pixel.ts'
import { HZ, WINTER_BEAT } from '../preset.ts'
import { c, clamp, colors, lerp, mix, Pixels, point, random, tau, tint, tones } from './pixels.ts'
import type { Color, Pt } from './pixels.ts'
import { animateWinterdome, paintWinterdome } from './winterdome.ts'

// The same troupe works the sideline and the illuminated halftime stage.
// Positions and accents are sampled from ticks so replays can seek freely.
const [ink,night,navy,blue,aqua,sky,ice,white,gold,lemon,amber,pink]=
  colors('070919 101434 192b60 2754c5 27d9ec 56aeff b9eaff fffbe8 ffbb35 fff49c c36621 ff589c')
// Replace the marquee's idle graphics only when we have a match frame.
// The board belongs behind the players, including in replays and cutaways.
export function winterScore(g:Pixels,s:Snapshot){
  const cx=295,top=107
  g.rect(cx-81,top,163,23,ink)
  const led=(text:string,center:number,y:number,col:Color,size=1)=>{
    let x=cx+center-Math.floor((text.length*6-1)*size/2)
    for(const letter of text){
      for(const [colX,row,w] of glyphRuns(letter))g.rect(x+colX*size,top+y+row*size,w*size,size,col)
      x+=6*size
    }
  }
  for(const side of [0,1] as const){
    const x=side?67:-67,team=s.teams[side],score=String(s.score[side])
    const kit=c(team.color)
    g.rect(cx+x-13,top+1,27,21,tint(ink,kit,.58))
    g.rect(cx+x-13,top+1,27,2,tint(kit,white,.48))
    led(team.short.slice(0,4),x,8,white)
    if(s.possession===side)g.rect(cx+x-6,top+18,13,2,gold)
    const size=score.length>2?1:2
    led(score,side?38:-38,size===1?8:5,lemon,size)
  }
  g.rect(cx-21,top+1,43,21,night)
  const final=s.phase==='final',classic=s.mode==='classic'
  led(final?'FINAL':classic?'CLASSIC':periodText(s.period),0,3,sky)
  led(final||classic?'NDL':clockText(s.clock),0,13,final||s.clock>10*HZ?white:gold)
}

const skin=colors('bd6f46 f5b589 9e573c e79562 f4bc95 8b4635').map(col=>tones(col))
const hair=colors('352038 eea743 21172c 7d3429 39212a 211428').map(col=>tones(col))
const side=[-1,1]
const smooth=(x:number)=>clamp(x)**2*(3-2*clamp(x))
const glow=(g:Pixels,x:number,y:number,r:number,color:Color)=>{
  g.filterOval(x,y,r,r,(c,i,j)=>tint(c,color,.68*(1-((i-x)**2+(j-y)**2)/(r*r))**2))
  g.rect(x-1,y-1,3,3,white)
}

function pom(g:Pixels,p:Pt,r:number,tick:number,warm:boolean){
  const base=warm?gold:aqua,shade=warm?amber:blue,light=warm?lemon:ice
  g.oval(p.x,p.y,r*.94,r*.94,ink)
  g.oval(p.x,p.y,r*.8,r*.8,shade)
  // A fringe of foil strips with a changing highlight.
  for(let i=0;i<24;i++){
    const angle=i*tau/24+Math.sin(tick*.27)*.13
    const l=r*(.85+.24*Math.sin(i*11+Math.floor(tick/6)))
    const dx=Math.cos(angle)*l,dy=Math.sin(angle)*l
    const tip=point(p.x+dx,p.y+dy)
    const col=i%4===2?shade:i%3?base:light
    g.line(p,tip,col,Math.max(1,Math.round(r*.18)))
    if(i%4===0)g.line(lerp(p,tip,.6),point(tip.x-dy*.32,tip.y+dx*.32),white)
  }
  g.line(point(p.x-r*.32,p.y+r*.15),point(p.x+r*.15,p.y-r*.44),white)
}

// Local performer units are measured up from the floor. A planted foot
// stays fixed on the surface as the knee bends into each landing.
function performer(g:Pixels,id:number,x:number,y:number,k:number,beat:number,tick:number,drum:boolean,jump:number){
  const shade=skin[id%skin.length],locks=hair[id%hair.length]
  const time=beat*tau,hit=(1-Math.cos(time))*.5,roll=Math.sin(time/2)
  const bend=(drum?1.1:2.1)*hit*(1-jump)
  const lean=(drum?.35:1.25)*roll
  const floor=y-jump*11*k
  const pivot=(u:number,v:number)=>point(x+k*(u+lean*clamp(v/30)),floor+k*(bend*clamp(v/18)-v))
  const line=(a:Pt,b:Pt,col:Color,w=1)=>g.line(a,b,col,Math.max(1,Math.round(w*k)))
  const oval=(p:Pt,u:number,v:number,col:Color)=>g.oval(p.x,p.y,k*u,k*v,col)
  const poly=(coords:number[][],color:Color)=>g.poly(coords.map(([u,v])=>pivot(u,v)),color)
  const body=drum?navy:blue,ribbon=drum?gold:aqua
  oval(point(x,y+1),9-jump*2,2.3,ink)
  oval(point(x,y+1),7-jump*2,1.4,navy)
  for(const d of side){
    const march=drum?Math.max(0,d*roll):0
    const ankle=pivot(d*(4+3*jump),1.4+2.6*march+1.3*jump)
    const knee=pivot(d*(4.2+bend*.8+2.4*jump),9+march*1.7)
    const hip=pivot(d*2.45,17.3)
    line(hip,knee,ink,5.4);line(knee,ankle,ink,4.2)
    line(hip,knee,navy,3.8);line(knee,ankle,navy,2.8)
    line(pivot(d*3.7,16),point(knee.x+d*k,knee.y),ribbon,.95)
    const toe=point(ankle.x+d*2.4*k,ankle.y+.45*k)
    line(ankle,toe,ink,3.6);line(ankle,toe,ice,2.3)
    line(ankle,point(ankle.x,ankle.y-2*k),white,2.6)
  }
  if(!drum){
    // Bow and ponytail follow the landing a few frames after the head.
    const knot=pivot(-3,36),tip=pivot(-7.1+roll,31.5+jump*2.6+Math.sin(time-.6))
    line(knot,tip,ink,4.3);line(knot,tip,locks[3],3)
    line(knot,pivot(-6,38.5),pink,2);line(knot,pivot(-5.5,34.5),pink,2)
    poly([[-4,21],[4,21],[7.7,14.8],[0,14],[-7.7,14.8]],ink)
    poly([[-3.8,20],[3.8,20],[6.6,15.6],[0,15],[-6.6,15.6]],blue)
    for(const d of side){
      line(pivot(d*2,20),pivot(d*4,15.8),sky)
      line(pivot(d*6.5,16.3),pivot(0,15.6),white)
    }
  }
  poly([[-5,29],[5,29],[4.4,18],[-4.4,18]],ink)
  poly([[-4,28],[4,28],[3.3,19],[-3.3,19]],body)
  line(pivot(-3.7,20),pivot(3.7,20),gold,1.7)
  line(pivot(0,28),pivot(0,31),shade[2],3.8)
  for(const d of side){
    line(pivot(d*4,27),pivot(0,24),white,1.5)
    line(pivot(d*3.5,25),pivot(0,22.5),ribbon,1.3)
  }
  // Front-lit face and swept hairline.
  oval(pivot(0,33),4.5,5.3,ink)
  oval(pivot(0,33),4,4.6,locks[3])
  oval(pivot(.3,32),3.4,3.55,shade[2])
  oval(pivot(0,32.6),2.9,3,shade[4])
  line(pivot(-3.2,34.2),pivot(.5,35.6),locks[3],1.6)
  for(const d of side)line(pivot(.3+d*1.5,32.8),pivot(.3+d*1.5,32.2),ink,1.1)
  line(pivot(-.7,30.6),pivot(1,30.6),drum?shade[1]:white)
  if(drum){
    line(pivot(0,40),pivot(0,44+Math.sin(time)),aqua,2)
    line(pivot(-.8,41),pivot(-1,43+Math.sin(time)),white)
    poly([[-4,41],[4,41],[3.5,35],[-3.5,35]],navy)
    line(pivot(-4,39.8),pivot(4,39.8),sky)
    line(pivot(-4,36),pivot(4,36),gold,1.45)
    line(pivot(-4.5,34.9),pivot(4.5,34.9),ink,1.4)
    oval(pivot(0,37.4),1.15,1.4,lemon)
    for(const d of side){
      const elbow=pivot(d*7.8,22)
      line(pivot(d*4,27),elbow,ink,5)
      line(pivot(d*4,27),elbow,blue,3.4)
      line(pivot(d*3.7,27),pivot(d*5.6,26),gold,2)
    }
    // Metal snare shell, tension rods, and two alternating stick strokes.
    poly([[-7,20],[7,20],[6.5,12],[0,11],[-6.5,12]],ink)
    poly([[-6,19],[6,19],[5.7,13],[0,12.2],[-5.7,13]],blue)
    for(let i=-5;i<=5;i+=2)line(pivot(i,18.5),pivot(i,13),i%3?ice:sky,.6)
    oval(pivot(0,19.5),7,2.4,ink);oval(pivot(0,19.7),6.5,1.9,gold);oval(pivot(0,20.1),5.6,1.3,white)
    for(const d of side){
      const stroke=(1+d*Math.cos(time))*.5
      const hand=pivot(d*6.6,21+stroke*2.5)
      line(pivot(d*7.8,22),hand,white,2.6)
      const tip=pivot(d*1.3,20+stroke*8)
      line(hand,tip,ink,1.8);line(hand,tip,lemon,.9)
      if(stroke<.08)g.put(tip.x,tip.y-2*k,white)
    }
  }else{
    for(const d of side){
      const v=(Math.cos(time*.25)+1)*.5
      const lift=mix(.24+.56*v+.21*d*roll,1,jump)
      const angle=mix(-.99,.94,lift)
      const shoulder=pivot(d*4,26.8)
      const elbow=pivot(d*(4+5*Math.cos(angle-.26)),26.8+5*Math.sin(angle-.26))
      const wrist=pivot(d*(4+10.8*Math.cos(angle)),26.8+10.8*Math.sin(angle))
      line(shoulder,elbow,ink,4.8);line(elbow,wrist,ink,4)
      line(shoulder,elbow,body,3.4);line(elbow,wrist,ice,2.6)
      line(shoulder,lerp(shoulder,elbow,.36),aqua,3.1)
      line(lerp(elbow,wrist,.55),wrist,gold,1.7)
      pom(g,wrist,k*4.55,tick+id*11+d*3,d>0)
    }
  }
}

// The three performers get larger toward the near sideline. Leave room
// for the raised pom-poms below the scoreboard and beside the mat.
export function winterCheer(g:Pixels,tick:number,cheer:number){
  const spots=[[156,250,1.40],[112,301,1.5],[93,358,1.62]]
  for(const [i,[x,y,k]] of spots.entries()){
    const beat=tick/76-i*.19
    const rise=clamp(Math.sin(tau*(beat-.23)))
    performer(g,i,x,y,k,beat,tick,false,cheer*rise*(2-rise)*.66)
  }
}

// A wide, front-on show deck is rolled out over the bed for the TV cutaway.
// Cache the static risers and arena. No live match frame or RNG is touched.
let plate:Pixels|undefined
function stage(){
  const g=new Pixels()
  paintWinterdome(g)
  for(let i=0;i<g.a.length;i++)g.a[i]=tint(g.a[i],night,.38)
  const tiers=[[177,66,237,39],[251,38,387,5]]
  for(const [top,a,bottom,b] of tiers){
    const depth=bottom-top
    for(let y=top;y<=bottom;y++){
      const t=(y-top)/depth,w=mix(a,b,t)
      g.span(w,639-w,y,tint(night,navy,t))
    }
    for(let i=-5;i<=5;i++){
      g.line(point(320+i*(320-a)/5,top),point(320+i*(320-b)/5,bottom),blue)
    }
    for(let i=0;i<=4;i++){
      const f=i/4,w=mix(a,b,f)
      g.span(w,639-w,top+depth*f,i?blue:ice)
    }
    for(const d of side){
      const p=point(320+d*(320-a),top),q=point(320+d*(320-b),bottom)
      g.line(p,q,ink,9);g.line(p,q,aqua,3)
    }
    g.rect(b-2,bottom,644-2*b,15,ink)
    g.rect(b-2,bottom,644-2*b,2,ice)
    g.rect(b-2,bottom+2,644-2*b,2,blue)
    for(let j=b;j<638-b;j+=7)g.rect(j,bottom+7,4,4,sky)
  }
  // Solid truss towers, cabinets and arrays of gold chaser bulbs.
  for(const d of side){
    for(const k of [0,1]){
      const x=320+d*(265+26*k)
      g.rect(x-12,136+17*k,25,89,ink)
      for(let j=0;j<3;j++){
        const y=151+j*29+17*k
        g.oval(x,y,11,12,navy);g.arc(x,y,9,10,sky)
        g.oval(x,y,7,8,night);g.oval(x,y,4,4,blue)
        g.put(x-2,y-2,ice)
      }
      g.rect(x-11,138+17*k,22,2,gold)
    }
  }
  // Frost star in perspective on the runway.
  for(let i=0;i<8;i++){
    const a=tau*i/8
    const radial=(r:number,b=0)=>point(320+r*Math.cos(a+b),313+r*.37*Math.sin(a+b))
    g.line(radial(0),radial(160),sky,2)
    for(const d of side)g.line(radial(97),radial(130,.26*d),sky,2)
  }
  return g
}

function beam(g:Pixels,x:number,target:number,y:number,color:Color){
  const top=44
  for(let i=0;i<y-top;i++){
    const t=i/(y-top),cx=mix(x,target,t),w=3+38*t
    const start=Math.max(0,Math.ceil(cx-w)),end=Math.min(639,Math.floor(cx+w))
    let idx=(i+top)*g.w+start
    for(let u=start;u<=end;u++,idx++)
      g.a[idx]=tint(g.a[idx],color,(.5-t*.32)*(1-Math.abs(u-cx)/w*.54))
  }
  g.filterOval(target,y,40,10,(col,i,j)=>tint(col,color,.48*(1-(i-target)**2/1600-(j-y)**2/100)))
  glow(g,x,top,12,color)
}

function fountain(g:Pixels,x:number,t:number){
  if(t<=0||t>160)return
  const rand=random(x)
  for(let i=0;i<65;i++){
    const phase=rand()*60,reach=rand()*58-29,h=70+rand()*91
    if(t<phase||t>=phase+96)continue
    const a=(t-phase)/96
    const p=point(x+reach*a,330-h*4*a*(1-a))
    g.line(p,point(p.x+reach*.04,p.y-h*(1-2*a)*.14),i%2?lemon:white)
    g.put(p.x-1,p.y,gold)
  }
  if(t<64)glow(g,x,328,25,gold)
}

function confetti(g:Pixels,t:number){
  const rand=random(99061),palette=[ice,pink,lemon,aqua,gold,white]
  for(let i=0;i<225;i++){
    const x=rand()*700-30,y=-rand()*265,phase=rand()*tau
    const age=t*(.8+rand()*.6)
    const px=x+Math.sin(phase+age*.036)*25,py=y+age*1.62
    if(py<0||py>436)continue
    const a=phase+age*.08
    g.line(point(px,py),point(px+Math.cos(a)*4,py+Math.sin(a)*4),palette[i%6],i%3?2:1)
  }
}

export function drawWinterShow(g:Pixels,tick:number){
  plate??=stage()
  g.a.set(plate.a)
  const ticksPerBeat=WINTER_BEAT*HZ,beat=tick/ticksPerBeat // eight counts per phrase
  const pulse=Math.sin(beat*tau/8),sway=Math.cos(beat*tau/8)
  animateWinterdome(g,tick,.69+.28*sway)
  for(const d of side){
    beam(g,320+d*280,320+d*205*pulse,369,d===1?pink:aqua)
    beam(g,320+d*135,320+d*220*sway,221,d===1?ice:gold)
    // Light the deck in time with each side of the snare line.
    for(let i=0;i<20;i++){
      const x=320+d*(6+12*i)
      const height=Math.floor(3+5*(1+Math.cos(i*.5+beat*Math.PI)))+i%4
      for(let j=0;j<height && (x>302 || x<107 || j<8);j++)g.rect(x-4,174-j*3,8,2,j>11?pink:j>7?gold:j>4?aqua:sky)
    }
  }
  for(const [y,start,count] of [[244,39,80],[394,5,90]]){
    for(let j=0;j<count;j++){
      const x=start+j*7
      g.rect(x,y,4,4,Math.cos(beat*Math.PI*.5-Math.abs(x-320)*.1)>.35?lemon:blue)
    }
  }
  // Tier one marches in pairs from the wings, then snaps into a drum roll.
  for(let i=-2;i<=2;i++){
    const x=320+i*(91+27*(1-smooth(beat/4)))+7*pulse
    const y=223-4*Math.abs(i)
    performer(g,i+2,x,y,1.57,beat*(beat<16?1:2),tick,true,0)
  }
  for(const d of side){
    const x=320+d*279
    g.rect(x-7,328,15,9,ink);g.rect(x-5,329,11,2,blue)
    for(const b of [2,10,17,20])fountain(g,x,tick-b*ticksPerBeat)
  }
  // Cross from a single row to an alternating two-deep formation and
  // finish in a V with a synchronized jump. Feet follow ballistic arcs.
  const split=smooth((beat-7)/2)*(1-smooth((beat-14)/2))
  const finish=smooth((beat-15)/2)
  for(let j=3;j>=0;j--)for(const d of (j?side:[1])){
    const x=320+d*j*(77-8*split)+14*pulse
    const y=341+split*(j%2?-47:16)+finish*(21-j*16)
    const part=beat-(beat<16?j*.25:0)
    const flight=clamp(((part+4)%4-1.2)/1.36)
    const jump=4*flight*(1-flight)
    performer(g,3+d*j,x,y,1.85+(y-314)/250,part,tick,false,jump)
  }
  if(beat>=16)confetti(g,tick-16*ticksPerBeat)
}

const buffers=new WeakMap<CanvasRenderingContext2D,{image:ImageData;pixels:Pixels}>()
export function winterHalftime(ctx:CanvasRenderingContext2D,tick:number){
  let buffer=buffers.get(ctx)
  if(!buffer){
    const image=ctx.createImageData(640,480)
    buffer={image,pixels:new Pixels(640,480,new Uint32Array(image.data.buffer))}
    buffers.set(ctx,buffer)
  }
  drawWinterShow(buffer.pixels,tick)
  ctx.putImageData(buffer.image,0,0)
}
