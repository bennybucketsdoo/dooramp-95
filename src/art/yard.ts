import { Pixels, c, colors, point, random, clamp, tint, tau, mix } from './pixels.ts'
import { fromScreen } from './projection.ts'

// The sunny and shaded parts of the lawn share a single palette. Small runs of
// adjacent pixels are preferred over single-pixel noise, like a painted DOS map.
const green=colors('213e43 285449 356748 4b7947 638e49 7aa04b 93af52 aabe5c c1cc67 d8d976 e6df89')
const clay=colors('644b3b 876441 a17b49 bc934c cfa754 dbba63 e3c970 e8d885')
const leaves=colors('101f34 173649 1b4e4d 27624c 3b794d 589644 86ad49 b0c652 d4d96a')
const shade=c('132442')

export function field(seed:number) {
  const rnd=random(seed),data=Float32Array.from({length:65536},()=>rnd()-.5)
  return (x:number,y:number)=>{
    const i=Math.floor(x),j=Math.floor(y)
    const a=i&255,b=(i+1)&255,v=(j&255)<<8,w=((j+1)&255)<<8
    const tx=x-i,ty=y-j
    return mix(mix(data[v+a],data[v+b],tx),mix(data[w+a],data[w+b],tx),ty)
  }
}

export function turf(g:Pixels) {
  const rnd=random(31791),noise=field(42091)
  for(let y=0;y<g.h;y++){
    let i=y*g.w
    for(let x=0;x<g.w;x++,i++) {
      const broad=noise(x/60,y/38),small=noise(x/13,y/8),tuft=noise(x/4,y/2)
      const p=fromScreen(x,y),r=Math.hypot(p.x,p.y)
      const shade=clamp((y-288+.5*(x-600))/140)*2.8+clamp((110-x-.32*y)/52)*2.2
      const stripe=Math.sin((p.x+.11*p.y)*1.58)>0?.15:-.16
      const value=6.5+broad*2.1+small*1.45+tuft*1.1+(rnd()-.5)*1.12+stripe-shade
      const wear=Math.max(.66-Math.abs(r-7.5),.92-Math.abs(p.x)/4-Math.abs(p.y-11)/4,
        .77-Math.hypot(p.x+.8,p.y+7.6)/2.1, .45-Math.abs(p.x+9)/2)
      const dust=wear+small*.85+tuft*.44+rnd()*.36
      g.a[i]=dust>.91?clay[clamp(Math.floor(value-1),0,7)]:green[clamp(Math.floor(value+(dust>.7?1.2:0)),0,10)]
    }
  }
  for(let i=0;i<14600;i++){
    const x=rnd()*g.w|0,y=rnd()*g.h|0
    const col=g.a[y*g.w+x],level=green.indexOf(col)
    if(level<0){g.span(x,x+1,y,clay[2+(rnd()*5|0)]);continue}
    const light=green[Math.min(10,level+1+(rnd()>.64?1:0))]
    const dark=green[Math.max(0,level-1-(rnd()>.65?1:0))]
    g.span(x-1,x+(rnd()*3|0),y,dark)
    if(i%3===1) {
      g.put(x-1,y-1,dark);g.put(x,y,light)
      g.span(x+1,x+2,y-1,light)
      if(i%4===1)g.put(x+3,y-2,light)
    }
    if(i%25===0) {
      g.put(x+2,y-1,green[9]);g.put(x-2,y-2,green[10])
      g.line(point(x-1,y+1),point(x-4,y-1),light)
    }
  }
}

export function bush(g:Pixels,x:number,y:number,w:number,h:number,seed:number,brightness:number) {
  const rnd=random(seed)
  const leaf=(v:number)=>leaves[clamp(Math.floor(brightness+v),0,leaves.length-1)]
  g.oval(x,y,w*.88,h*.89,leaf(0))
  for(let i=0;i<47;i++){
    const t=i/47*tau
    const u=x+w*Math.cos(t)*.81,v=y+h*Math.sin(t)*.78,r=.15+rnd()*.14
    g.oval(u,v,w*r,h*r,leaf(.5+rnd()*.7))
  }
  for(let k=0;k<5;k++){
    for(let j=0;j<20;j++){
      const t=rnd()*tau,r=rnd()*.7+.12
      const u=x+w*r*Math.cos(t)-w*k*.034,v=y+h*r*Math.sin(t)-h*k*.056
      const l=leaf(k+rnd()*.8)
      for(let m=0;m<20;m++){
        const a=u+(rnd()-.5)*w*.35,b=v+(rnd()-.5)*h*.34
        g.span(a,a+1+rnd()*4,b,l)
        g.span(a+1,a+2+rnd()*3,b-1,l)
        if(m%4===0)g.span(a-2,a,b-2,leaf(k+1))
      }
    }
  }
  for(let i=0;i<w*h*.17;i++) {
    const a=rnd()*tau,t=Math.sqrt(rnd())
    const u=x+w*Math.cos(a)*t,v=y+h*Math.sin(a)*t
    const k=3.5-(u-x)/w-2*(v-y)/h+rnd()*2.3
    const col=leaf(k)
    g.span(u,u+2,v,col); g.span(u+2,u+3,v-1,col)
    if(i%4===0)g.put(u+3,v-2,leaf(k+1))
  }
}

/** Scattered light through the tree at the edge of the yard. */
export function canopy(g:Pixels) {
  const noise=field(95)
  for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++){
    const edge=Math.min(Math.hypot(x*.72,y-267)-52,Math.hypot((x-632)*.72,y-436)-124,
      Math.hypot((x-12)*.61,y-455)-79)
    if(edge>70)continue
    const scatter=noise(x/27,y/18)*80+noise(x/7,y/4)*42+noise(x/3,y/2)*15
    const t=edge+scatter
    if(t<5){
      const i=y*g.w+x
      g.a[i]=tint(g.a[i],shade,t<-49?.54:t<-25?.4:t<-9?.32:.16)
    }
  }
}
