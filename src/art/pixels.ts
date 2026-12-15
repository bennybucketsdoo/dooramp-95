/** Integer, unfiltered sprite drawing. Colors are packed in RGBA byte order
 * to let the final canvas use the same storage as the software frame. */
export type Color = number
export type Pt = {x:number; y:number}
export const point = (x:number,y:number):Pt => ({x,y})
export const tau = Math.PI * 2
export const clamp = (v:number, lo=0, hi=1) => Math.max(lo,Math.min(hi,v))
export const mix = (a:number,b:number,t:number) => a+(b-a)*t
export const lerp = (a:Pt,b:Pt,t:number):Pt => point(mix(a.x,b.x,t),mix(a.y,b.y,t))
export const rgb = (r:number,g:number,b:number):Color => (0xff000000|(b<<16)|(g<<8)|r)>>>0
export function c(s:string):Color {
  const h=parseInt(s.startsWith('#') ? s.slice(1) : s,16)
  return rgb(h>>16,(h>>8)&255,h&255)
}
export const colors = (s:string) => s.trim().split(/\s+/).map(c)
export function tint(a:Color,b:Color,t:number):Color {
  const u=1-t
  return rgb((a&255)*u+(b&255)*t,((a>>8)&255)*u+((b>>8)&255)*t,((a>>16)&255)*u+((b>>16)&255)*t)
}
export function tones(base:Color,shade=c('160e28'),light=c('fff6cf')) {
  return [tint(base,shade,.72),tint(base,shade,.48),tint(base,shade,.23),base,
    tint(base,light,.23),tint(base,light,.53)]
}
export function random(seed:number) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}

export class Pixels {
  w:number
  h:number
  a:Uint32Array
  constructor(w=640,h=480,a?:Uint32Array) {
    this.w=w; this.h=h
    this.a=a??new Uint32Array(w*h)
  }
  copy() { return new Pixels(this.w,this.h,this.a.slice()) }
  put(x:number,y:number,col:Color) {
    x=Math.round(x); y=Math.round(y)
    if(x>=0&&y>=0&&x<this.w&&y<this.h)this.a[y*this.w+x]=col
  }
  span(x1:number,x2:number,y:number,col:Color) {
    y=Math.round(y)
    if(y<0||y>=this.h)return
    const a=Math.max(0,Math.round(x1)), b=Math.min(this.w-1,Math.round(x2))
    if(a>b)return
    const i=y*this.w
    if(b-a<20){
      for(let x=i+a;x<=i+b;x++)this.a[x]=col
    } else this.a.fill(col,i+a,i+b+1)
  }
  rect(x:number,y:number,w:number,h:number,col:Color) {
    for(let j=0;j<h;j++)this.span(x,x+w-1,y+j,col)
  }
  oval(x:number,y:number,rx:number,ry:number,col:Color) {
    x=Math.round(x); y=Math.round(y)
    if(rx<=.5||ry<=.5){
      this.span(x-rx,x+rx,y,col); return
    }
    for(let j=-Math.floor(ry);j<=ry;j++){
      const span=rx*Math.sqrt(1-j*j/(ry*ry))
      this.span(x-span,x+span,y+j,col)
    }
  }
  /** Apply a paint function to the existing color inside an ellipse. */
  filterOval(x:number,y:number,rx:number,ry:number,fn:(col:Color,i:number,j:number)=>Color) {
    const y0=Math.max(0,Math.ceil(y-ry)),y1=Math.min(this.h-1,Math.floor(y+ry))
    for(let j=y0;j<=y1;j++){
      const span=rx*Math.sqrt(Math.max(0,1-(j-y)*(j-y)/(ry*ry)))
      const x0=Math.max(0,Math.ceil(x-span)),x1=Math.min(this.w-1,Math.floor(x+span))
      let i=j*this.w+x0
      for(let u=x0;u<=x1;u++,i++)this.a[i]=fn(this.a[i],u,j)
    }
  }
  line(a:Pt,b:Pt,col:Color,width=1) {
    const dx=b.x-a.x, dy=b.y-a.y
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))))
    if(width<=1){
      for(let i=0;i<=n;i++)this.put(a.x+dx*i/n,a.y+dy*i/n,col)
    }else{
      const ox=width%2?0:.5,wide=Math.abs(dx)>Math.abs(dy)
      // Draw contiguous spans across the minor axis for an unbroken diagonal.
      const r=Math.max(0,(width*Math.hypot(dx,dy)/n-1)/2)
      for(let i=0;i<=n;i++) {
        const x=Math.round(a.x+dx*i/n),y=Math.round(a.y+dy*i/n)
        if(wide) {
          for(let j=Math.round(-r+ox);j<=Math.round(r+ox);j++)this.put(x,y+j,col)
        }else this.span(x-r+ox,x+r+ox,y,col)
      }
    }
  }
  arc(x:number,y:number,rx:number,ry:number,col:Color,width=1,start=0,end=tau) {
    const n=Math.max(2,Math.ceil(Math.abs(end-start)*Math.max(rx,ry)*.45))
    let p=point(x+Math.cos(start)*rx,y+Math.sin(start)*ry)
    for(let i=1;i<=n;i++){
      const t=mix(start,end,i/n),q=point(x+Math.cos(t)*rx,y+Math.sin(t)*ry)
      this.line(p,q,col,width)
      p=q
    }
  }
  poly(vertices:Pt[],col:Color) {
    let top=this.h,bot=0
    for(const p of vertices){top=Math.min(top,p.y);bot=Math.max(bot,p.y)}
    const cuts:number[]=[]
    for(let y=Math.max(0,Math.ceil(top));y<bot&&y<this.h;y++){
      cuts.length=0
      let v=vertices[vertices.length-1]
      for(const u of vertices){
        if((u.y>y)!==(v.y>y))cuts.push(u.x+(v.x-u.x)*(y-u.y)/(v.y-u.y))
        v=u
      }
      if(cuts.length>2)cuts.sort((l,r)=>l-r)
      for(let i=1;i<cuts.length;i+=2)this.span(Math.min(cuts[i-1],cuts[i]),Math.max(cuts[i-1],cuts[i]),y,col)
    }
  }
}
