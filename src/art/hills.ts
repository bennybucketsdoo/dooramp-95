import { Pixels, c, colors, point as p, tint, clamp, random } from './pixels.ts'
import type { Color } from './pixels.ts'
import { field } from './yard.ts'
import type { CrowdState } from '../game/atmosphere.ts'

const grass=colors('102338 133441 174547 20584d 356c50 518454 789559 9fab60 bfc36c e1d781 ffe79a')
const needles=colors('0a192d 0d2a39 133c41 14594f 347859 659451 bbb75d')
const mist=c('ffe9c2')

// A low sun in the saddle. The distant ridges pick up more of the sky
// colour than the two slopes that run down into the clearing.
function valley(g:Pixels){
  const sky=colors('527aa7 a89db6 fab195 ffdb90 fff1b2'),sun=c('ffffd6')
  const rnd=random(834)
  for(let y=0;y<90;y++){
    const t=y/23,i=Math.floor(t)
    g.span(0,g.w,y,tint(sky[i],sky[i+1],Math.floor((t-i)*7)/7))
  }
  for(const [x,y,w] of [[84,18,55],[237,14,62],[283,32,42],[146,40,30],[200,51,19]]){
    for(let j=0;j<10;j++){
      const dx=(rnd()-.5)*w*2,l=rnd()*w*.45
      const h=(1-Math.abs(dx)/w)*w*.14
      g.oval(x+dx,y-h*.5,l,h*.7,c('ffc296'))
      g.span(x+dx-l,x+dx+l,y+h*.18,c('ffdf9d'))
    }
  }
  g.filterOval(178,59,81,66,(base,x,y)=>{
    const glow=clamp(1-Math.hypot((x-178)/81,(y-59)/66))
    return tint(base,sun,Math.floor(glow*glow*10)/10)
  })
  g.oval(178,59,13,13,sun)
  g.span(153,173,63,c('ffeaab'))
  g.span(185,215,66,c('fff1b2'))
  const hills=[
    {crest:(x:number)=>77+6*Math.sin(x*.037)+3*Math.cos(x*.086),top:'cb9288',base:'ffdeb2',trees:0},
    {crest:(x:number)=>85+9*Math.sin(x*.044+1),top:'986f7c',base:'ffd197',trees:4},
    {crest:(x:number)=>45+67*(1-Math.cos((x-68)*.021))*.5,top:'426965',base:'bfb58a',trees:7},
    {crest:(x:number)=>50+67*(1-Math.cos((x-284)*.021))*.5,top:'295c62',base:'89a88a',trees:11},
  ]
  const gold=c('ffd07b')
  for(const [j,{crest,top,base,trees}] of hills.entries()){
    const shade=c(top),light=c(base)
    for(let x=0;x<g.w;x++){
      const y0=Math.round(crest(x)),glow=clamp(1-Math.abs(x-178)/113)
      const edge=tint(shade,gold,glow*glow*.65)
      const h=trees*rnd()
      for(let y=y0-Math.round(h);y<181;y++){
        const depth=clamp((y-y0)/(32+j*5))
        const col=tint(edge,light,Math.floor(depth*8)/8)
        if(y<y0)g.span(x-(y-y0+h)*.22,x+(y-y0+h)*.22,y,col)
        else g.put(x,y,col)
      }
    }
  }
}

// Tiers of drooping boughs, with broken strips of light on the side
// facing the pass. Vary the widths and the gaps between each tier.
function pine(g:Pixels,x:number,y:number,h:number,palette:Color[],seed:number){
  const rnd=random(seed),tip=y-h,side=x<178?1:-1
  const r=h*(.13+rnd()*.065),lean=h*(rnd()-.5)*.043
  const trunk=h*.014
  g.poly([p(x+lean,tip),p(x-trunk,y),p(x+trunk,y)],palette[0])
  g.line(p(x+lean,tip+2),p(x+side*trunk,y-2),palette[2])
  for(let t=.79;t>.025;t-=.038+rnd()*.04){
    const u=x+lean*(1-t),v=tip+h*t
    for(const d of [-1,1]){
      const width=Math.max(2,r*(.13+t)*(.68+rnd()*.64))
      const drop=width*(.28+rnd()*.41),thick=width*.31+1
      const lit=d===side
      g.poly([p(u-d, v-thick),p(u+d*width,v+drop),p(u,v+thick)],palette[1])
      for(let k=0;k<=width;k++){
        const a=k/width,xx=u+k*d
        const yy=v+drop*a*(1.48-.48*a)
        const size=thick*(1.1-.66*a)
        const top=yy-size*(.57+rnd()*.58)
        const end=yy+size*(.4+rnd()*.9)
        const value=Math.floor(a*2+rnd()+Number(lit))
        g.line(p(xx,yy),p(xx+d*size*.5,end),palette[value>>1])
        g.line(p(xx,top),p(xx+d*size*.25,yy),palette[value])
        if(rnd()<.67)g.span(xx-1,xx+1,top,palette[value+(lit?2:1)])
        if(lit&&a>.75&&rnd()<.21)g.put(xx+d,top-1,palette[6])
      }
    }
  }
}

function woods(g:Pixels){
  const rnd=random(1073)
  for(const [row,fog] of colors('ecd2a7 c4d0b0 91b3a0').entries()){
    const palette=needles.map(col=>tint(col,fog,.61-row*.19))
    for(let x=-5;x<g.w;x+=4+rnd()*8){
      const distance=clamp(Math.abs(x-175)/148)
      const h=(13+distance*58)*(1+rnd()*.6)+rnd()*18
      pine(g,x,136+row*16-clamp((x-330)/80)*102,h,palette,rnd()*1e6)
    }
    for(let y=101+row*16;y<136+row*16;y++){
      const k=(y-101-row*16)/35
      for(let x=0;x<358;x++){
        const i=y*g.w+x
        g.a[i]=tint(g.a[i],fog,k*.72)
      }
    }
  }
}

function clearing(g:Pixels){
  const noise=field(291),rnd=random(231)
  for(let x=0;x<g.w;x++){
    const lip=clamp((x-312)/114)
    const bank=157+(Math.min(x,430)-220)**2*.00038-139*lip+noise(x/19,0)*8
    for(let y=Math.max(0,Math.round(bank));y<g.h;y++){
      const broad=noise(x/60,y/31),tuft=noise(x/5,y/2.7)
      const light=clamp(1.45-Math.abs(x-.32*y-124)/165)
      const shade=clamp((y-377)/103+Math.abs(x-270)/337-1)+clamp((y-278)/245)
      const edge=clamp(1-(y-bank)/44)
      // The long shadows fan out from the pass and break into patches of light.
      const ray=(x-178)/(y+120),gap=noise(ray*19,y/79)+noise(ray*36,y/32)*.46
      const patches=clamp((gap+.22)*2.5)*clamp(.45+edge+.6*(1-light))
      const value=6.8+1.9*light-3*shade-3.4*edge-2*patches+broad*2+tuft*1.55+rnd()
      g.a[y*g.w+x]=grass[clamp(Math.floor(value),0,10)]
    }
  }
  for(let j=0;j<11000;j++){
    const x=rnd()*g.w|0,y=rnd()*g.h|0,k=grass.indexOf(g.a[y*g.w+x])
    if(k<0)continue
    g.span(x-1,x+rnd()*2,y,grass[Math.max(0,k-1)])
    if(j%3===0){
      const light=grass[Math.min(k+1,10)]
      g.span(x,x+1,y-1,light)
      g.put(x+2,y-2,light)
    }
  }
}

function forestFloor(g:Pixels){
  const rnd=random(731)
  const rock=colors('15283a 263c48 405156 5c6962 938a6b c5ac72')
  const petals=colors('de5732 f68d40 ffd670 fff4d6')
  for(const [x,y,r] of [[44,213,17],[23,217,9],[69,189,9],[279,161,10],[316,170,13],
    [346,158,6],[8,366,27],[31,374,12],[603,426,12],[628,412,18],[139,466,13]]){
    g.filterOval(x-2,y,r*1.6,r*.41,col=>tint(col,rock[0],.63))
    const pt=(dx:number,dy:number)=>p(x+(x<178?dx:-dx)*r,y+dy*r)
    const top=pt(-.31,-.98),back=pt(.55,-.85),front=pt(-.85,-.56)
    const ridge=pt(.36,-.52),corner=pt(.84,-.38)
    g.poly([top,back,corner,pt(1,0),pt(-.4,.16),pt(-1,-.1),front],rock[1])
    g.poly([front,ridge,pt(.61,.06),pt(-.22,.09)],rock[2])
    g.poly([ridge,back,corner,pt(1,0),pt(.61,.06)],rock[3])
    g.poly([top,back,ridge,front],rock[4])
    g.line(top,back,rock[5])
    for(let k=0;k<r*2;k++){
      const u=Math.round(x+(rnd()-.5)*r*1.6),v=Math.round(y-r*rnd())
      if(u<0||u>=g.w)continue
      const value=rock.indexOf(g.a[v*g.w+u])
      if(value>0&&value<5)g.span(u,u+rnd()*2,v,rock[value+(k%3?1:-1)])
    }
  }
  for(const [x,y,w] of [[35,220,42],[86,181,36],[238,165,27],[311,170,52],
    [18,374,35],[46,414,51],[124,469,48],[602,432,58],[525,466,32]]){
    for(let j=0;j<w*2;j++){
      const u=x+(rnd()-.5)*w*2,v=y+(rnd()-.5)*17,h=3+rnd()*6
      const k=rnd()*4|0
      g.line(p(u,v),p(u-3,v-h*.7),grass[k+1])
      g.line(p(u,v),p(u+1,v-h),grass[k+3])
      g.line(p(u,v),p(u+4,v-h*.6),grass[k+2])
      if(rnd()<.23){
        g.span(u,u+2,v-h,petals[j%2])
        g.put(u+1,v-h-1,petals[2+j%2])
      }
    }
  }
}

export function paintHills(g:Pixels){
  valley(g)
  woods(g)
  clearing(g)
  for(const [x,y,h] of [[103,166,67],[270,158,94],[74,180,128],[296,161,131],
    [348,125,171],[619,47,150],[554,40,128],[471,34,89],[405,63,126],
    [328,156,205],[14,225,245],[43,202,184]]){
    g.filterOval(x,y,h*.13,h*.033,col=>tint(col,needles[0],.66))
    pine(g,x,y,h,needles,x*53)
  }
  forestFloor(g)
  for(const [x,y,h] of [[86,538,117],[42,552,184],[6,513,210],[-35,545,326],
    [669,557,260],[615,545,152],[554,542,103]]){
    pine(g,x,y,h,needles,x*99)
  }
}

export function animateHills(g:Pixels,tick:number,cheer:number,state?:CrowdState){
  // Thin bands of mist drift at different rates through the trees.
  for(let i=0;i<9;i++){
    const x=115+i*16+Math.sin(tick*(.002+i*.0003)+i*2.5)*25
    const y=113+(i*11)%32+Math.sin(tick*.006+i)*3
    const w=37+(i*21)%27,h=3+i%6
    g.filterOval(x,y,w,h,(col,u,v)=>{
      const opacity=1-((u-x)/w)**2-((v-y)/h)**2
      return tint(col,mist,clamp(opacity)*.29)
    })
  }
  if(!cheer)return
  // Startle a flock out of the trees. Use the recorded age for replays.
  const age=state?.age??tick%178,wing=tint(c('263448'),mist,.42*(1-cheer))
  for(let i=0;i<5;i++){
    const t=age-i*4
    if(t<0)continue
    const x=155+i*12+t*.61,y=125-(i%3)*5-t*.84
    const flap=Math.sin(t*.24+i*2.6)
    for(const d of [-1,1]){
      const bend=p(x+d*2,y-1+flap)
      g.line(p(x,y),bend,wing)
      g.line(bend,p(x+d*4,y-1+flap*2),wing)
    }
    g.put(x,y+1,wing)
  }
}
