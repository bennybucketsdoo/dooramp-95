import {HZ} from '../preset.ts'

/** DOORAMP's original five-column bitmap alphabet. Text metrics stay fixed
 * across Windows, macOS, Linux and machines without any system fonts. */
export type Ctx = CanvasRenderingContext2D
export const P={
  black:'#020714',night:'#07132d',navy:'#0c2148',steel:'#17386a',blue:'#235ab7',
  bright:'#407bdb',edge:'#6791ce',ice:'#a7cff5',muted:'#93afd2',white:'#fff8df',
  silver:'#d7e5ec',yellow:'#ffca36',orange:'#ed7f1e',red:'#dc3846',mint:'#6bf7b4',cyan:'#5fe8ff',
}
const glyphs: Record<string,number[]>={
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],
  J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
  0:[14,17,17,17,17,17,14],1:[4,12,4,4,4,4,14],2:[30,1,1,14,16,16,31],
  3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14],'-':[0,0,0,14,0,0,0],'.':[0,0,0,0,0,12,12],
  ',':[0,0,0,0,4,4,8],':':[0,12,12,0,12,12,0],'!':[4,4,4,4,4,0,4],
  '?':[14,17,1,6,4,0,4],'+':[0,4,4,31,4,4,0],'/':[1,1,2,4,8,16,16],
  "'":[12,12,8,0,0,0,0],'"':[10,10,10,0,0,0,0],'%':[17,1,2,4,8,16,17],
  '#':[10,10,31,10,31,10,10],'•':[0,0,14,14,14,0,0],'=':[0,0,31,0,31,0,0],
  '<':[2,4,8,16,8,4,2],'>':[8,4,2,1,2,4,8],'(':[2,4,8,8,8,4,2],')':[8,4,2,2,2,4,8],
  '[':[14,8,8,8,8,8,14],']':[14,2,2,2,2,2,14],'_':[0,0,0,0,0,0,31],
  '↑':[4,14,31,4,4,4,4],'↓':[4,4,4,4,31,14,4],'←':[0,4,8,31,8,4,0],'→':[0,4,2,31,2,4,0],
  '*':[0,21,14,31,14,21,0],'&':[12,18,20,8,21,18,13],'|':[4,4,4,4,4,4,4],'@':[14,17,23,21,23,16,14],
}
const runs:Record<string,number[][]>={}
for(const [k,rows] of Object.entries(glyphs)){
  const parts:number[][]=[]
  for(let y=0;y<7;y++){
    let x=0
    while(x<5){
      if(!(rows[y] & (16>>x))){x++;continue}
      const start=x++
      while(x<5 && (rows[y] & (16>>x))) x++
      parts.push([start,y,x-start])
    }
  }
  runs[k]=parts
}
export function glyphRuns(letter:string){return runs[letter]??[]}
/** Reuse the scoreboard alphabet at device resolution on the touch keys. */
export function glyphPath(text:string){
  let d=''
  for(let i=0;i<text.length;i++){
    for(const [x,y,w] of runs[text[i]]??[]) d+='M'+(6*i+x)+' '+y+'h'+w+'v1h-'+w+'z'
  }
  return d
}
type Align='left'|'right'|'center'
export function box(c:Ctx,x:number,y:number,w:number,h:number,color:string){
  c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
export function width(text:string,size=2,tracking=0){
  return Math.ceil(text.length*(6*size+tracking)-size-tracking)
}
export function print(c:Ctx,str:string|number,x:number,y:number,size=2,color=P.white,align:Align='left',
    max=640,bold=false,italic=false,tracking=0) {
  const text=String(str).toUpperCase().replace(/[’‘]/g,"'").replace(/[–—]/g,'-').replace(/·/g,'•')
  if(!text) return
  const sx=Math.min(size,(max-tracking*(text.length-1))/(text.length*6-1))
  // Preserve a full pixel between adjacent letters, even on a narrow label.
  const weight=bold && sx>=1.95?1:0
  const w=width(text,sx,tracking)
  let origin=Math.round(x-(align==='left'?0:align==='right'?w:w/2))
  y=Math.round(y)
  c.fillStyle=color
  for(let i=0;i<text.length;i++){
    const glyph=runs[text[i]]
    if(!glyph) continue
    const start=origin+i*(6*sx+tracking)
    for(const [u,v,n] of glyph) {
      const xx=start+(italic?(6-v)*size*.26:0)
      const left=Math.round(xx+u*sx)
      c.fillRect(left,y+Math.round(v*size),Math.max(1,Math.round(xx+(u+n)*sx)-left+weight),
        Math.max(1,Math.round((v+1)*size)-Math.round(v*size)))
    }
  }
}
export function shadow(c:Ctx,str:string|number,x:number,y:number,size=2,col=P.white,
    align:Align='left',max=620,bold=false,italic=false) {
  print(c,str,x+2,y+2,size,P.black,align,max,bold,italic)
  print(c,str,x,y,size,col,align,max,bold,italic)
}
export function panel(c:Ctx,x:number,y:number,w:number,h:number,color=P.navy,edge=P.edge) {
  box(c,x,y,w,h,P.black)
  box(c,x+1,y+1,w-3,h-3,edge)
  box(c,x+2,y+3,w-4,h-5,color)
  box(c,x+2,y+h-4,w-4,2,P.night)
  box(c,x+w-4,y+3,2,h-5,P.night)
}
export function bevel(c:Ctx,x:number,y:number,w:number,h:number,selected=false) {
  const a=selected?['#8e400d','#ffef9f','#ffca36','#f7a424','#c56118']:
    ['#06132e','#5f8bc6','#264c87','#1f4074','#102954']
  box(c,x,y,w,h,P.black);box(c,x+1,y+1,w-3,h-3,a[0])
  box(c,x+1,y+1,w-4,h-5,a[1]);box(c,x+3,y+3,w-6,h-7,a[2])
  box(c,x+3,y+(h>>1),w-6,(h>>1)-4,a[3]);box(c,x+2,y+h-4,w-5,2,a[4])
}
export function chevron(c:Ctx,x:number,y:number,dir:number,ink=P.yellow,h=6) {
  for(let j=-h;j<=h;j++){
    const w=h+1-Math.abs(j)
    box(c,x+(dir<0?-w:0),y+j,w,1,ink)
  }
}
export function stripe(c:Ctx,x:number,y:number,w:number,h:number,col:string,slant=.4) {
  for(let i=0;i<h;i++) box(c,x+(h-1-i)*slant,y+i,w,1,col)
}
export function dim(c:Ctx,opacity=.66) {
  c.save();c.globalAlpha=opacity;box(c,0,0,640,480,P.black);c.restore()
}
export function clockText(ticks:number) {
  const s=Math.max(0,Math.ceil(ticks/HZ))
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
export function periodText(n:number) {return n<=4?'Q'+n:'OT'+(n-4)}
