import { P, box, chevron, print, shadow, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import { area } from './view.ts'
import { releaseLabel } from './updates.ts'
import type { View } from './view.ts'

// Cut lettering and a two-tone enamel finish for the front of the box.
const face:Record<string,number[]>={
  D:[252,254,255,231,231,231,231,231,255,254,252],
  O:[126,255,255,231,231,231,231,231,255,255,126],
  R:[252,254,255,231,231,254,252,238,239,231,231],
  A:[60,126,126,231,231,231,255,255,231,231,231],
  M:[195,231,255,255,255,219,219,195,195,195,195],
  P:[254,255,255,231,231,255,254,224,224,224,224],
  "'":[224,224,224,96,192,0,0,0,0,0,0],
  9:[126,255,255,231,231,255,127,7,255,255,126],
  5:[255,255,255,224,254,255,7,7,255,255,254],
}
function logoPart(c:Ctx,text:string,x:number,y:number,sx:number,sy:number,gold:boolean){
  const band=gold?['#ffed9f','#ffda50','#ffcc30','#ffc026','#ffb41d','#e77c17','#f18919','#ff9812','#ffac1b','#ffbc28','#ffdb53']:
    ['#fffff9','#fffbee','#fff9e9','#fff5e3','#f1edde','#9faac2','#b1bdd4','#c9d6e3','#dee6ed','#edf6fe','#ffffff']
  function paint(dx:number,dy:number,stroke:number,solid?:string){
    let x0=x+dx
    for(const letter of text) {
      const rows=face[letter]
      for(let row=0;row<11;row++){
        const mask=rows[row]
        for(let col=0;col<8;col++){
          if(!(mask & (128>>col)))continue
          const start=col
          while(col+1<8 && (mask&(128>>(col+1)))) col++
          for(let j=0;j<sy;j++){
            const yy=row*sy+j
            const slant=Math.round((sy*11-yy)*.255)
            box(c,x0+start*sx+slant-stroke,y+dy+yy-stroke,(col-start+1)*sx+2*stroke,1+stroke*2,solid??band[row])
          }
        }
      }
      x0+=sx*(letter==="'"?4:9)
    }
  }
  paint(3,6,3,'#020818');paint(2,4,2,gold?'#86251c':'#304783')
  paint(0,0,2,'#050e29');paint(0,1,0,gold?'#b6420b':'#6780af');paint(0,0,0)
}
function surface(w:number,h:number){
  const b=document.createElement('canvas');b.width=w;b.height=h;return b
}
let logo:HTMLCanvasElement|undefined
export function wordmark(c:Ctx,x:number,y:number,w=268){
  if(!logo){
    logo=surface(276,130)
    const g=logo.getContext('2d')!
    for(let i=0;i<3;i++){
      stripe(g,3+i*24,74+i*11,222-i*31,7,['#f03936','#c02738','#852039'][i])
    }
    logoPart(g,'DOORAMP',5,7,4,5,false)
    logoPart(g,"'95",126,63,6,5,true)
  }
  c.imageSmoothingEnabled=false
  c.drawImage(logo,Math.round(x),Math.round(y),w,Math.round(w*130/276))
}
let background:HTMLCanvasElement|undefined
function backplate() {
  if(background)return background
  const b=surface(640,480), c=b.getContext('2d')!
  const gradient=c.createLinearGradient(0,32,430,502)
  gradient.addColorStop(0,'#224781');gradient.addColorStop(.54,'#102a55');gradient.addColorStop(1,'#060f2a')
  c.fillStyle=gradient;c.fillRect(0,0,640,480)
  c.save()
  for(let d=-300;d<880;d+=103) {
    c.globalAlpha=.13
    stripe(c,d+4,0,47,480,'#427ec5',.65)
    stripe(c,d+54,0,3,480,'#528cdb',.65)
    c.globalAlpha=.055
    stripe(c,d+58,0,11,480,'#6596d5',.65)
  }
  c.globalAlpha=.2
  for(let i=1;i<480;i+=3)box(c,0,i,640,1,'#040f27')
  c.globalAlpha=.17
  for(let x=0;x<640;x+=5) for(let y=1;y<480;y+=5) {
    if(x+y<245 || x+y>890) box(c,x,y,2,2,P.ice)
  }
  c.restore()
  background=b
  return b
}
export function mast(c:Ctx,title:string){
  c.drawImage(backplate(),0,0)
  box(c,0,0,640,70,P.night)
  for(let j=0;j<15;j++) stripe(c,165+32*j,0,17,69,j%2===0?'#10254c':'#0b1e42',.65)
  stripe(c,-40,0,213,69,'#081937',.65)
  stripe(c,169,0,6,70,P.red,.65)
  stripe(c,179,0,2,70,'#853341',.65)
  box(c,0,67,640,3,P.edge);box(c,0,70,640,3,P.black)
  wordmark(c,22,0,142)
  shadow(c,title,607,23,3.7,P.white,'right',364,true,true)
  stripe(c,615,18,7,35,P.red)
}
export function footer(v:View,text:string,back=true){
  const c=v.ctx
  box(c,0,447,640,33,P.black);box(c,0,447,640,1,P.edge)
  const pad=v.input.device==='pad'
  const touch=v.input.device==='touch'
  const str=touch?text.replace(/CLICK OR ENTER|ENTER/g,'TAP').replace(/F4 PLAN/,'PLAN').replace(/R  FULL VIEW/,'TOUR')
    .replace(/TAB  DEVICE/,'← →  DEVICE').replace(/ESC  CANCEL/,'BACK  CANCEL'):
    pad?text.replaceAll('ENTER','A').replaceAll('ESC','B').replaceAll('TAB','RB').replaceAll('ARROWS','D-PAD'):text
  print(c,str,back?21:320,459,1.5,P.ice,back?'left':'center',back?490:600)
  if(back){
    print(c,touch?'BACK':pad?'B BACK':'ESC BACK',615,459,1.5,P.yellow,'right',112,true)
    area(v,-1,515,448,125,32,'back')
  }
}
export const homes=['QUICK GAME','ONLINE','PRACTICE','REPLAY BOOTH','FRANCHISE MODE','CONTROLS','OPTIONS']
// Scale the illustration once per cover instead of every menu frame.
const covers=new WeakMap<HTMLImageElement,HTMLCanvasElement>()
function titleArt(image:HTMLImageElement){
  if(!image.complete||!image.naturalWidth)return backplate()
  let art=covers.get(image)
  if(!art){
    art=surface(640,480)
    art.getContext('2d')!.drawImage(image,0,0,640,480)
    covers.set(image,art)
  }
  return art
}
// Sparks follow the four bursts in the 640 x 480 New Year's illustration.
// The still cover remains visible when motion is reduced.
const bursts=[
  [394,60,90,0,'#ffb22d'],
  [568,56,63,1230,'#ff435a'],
  [292,124,31,2280,'#4ae9ff'],
  [615,116,35,2890,'#4ae9ff'],
] as const
let reducedMotion:MediaQueryList|undefined
function fireworks(c:Ctx,now:number){
  reducedMotion??=window.matchMedia('(prefers-reduced-motion: reduce)')
  if(reducedMotion.matches)return
  c.save()
  for(const [x,y,r,start,color] of bursts){
    const age=(now+4100-start)%4100/1000
    if(age>1.55)continue
    const rays=r>50?42:21
    for(let i=0;i<rays;i++){
      const angle=i*2.4,life=1+(i%6)*.1
      if(age>life)continue
      const power=r*(.72+.28*(i%7)/6)
      for(let trail=0;trail<4;trail++){
        const t=age-.026*trail
        if(t<0)continue
        const travel=power*(1-Math.exp(-2.45*t))
        const px=x+Math.cos(angle)*travel,py=y+Math.sin(angle)*travel+16*t*t
        // Keep particles above the raised hand and outside the portrait.
        if(px<269 || px>=439 && px<555 && py>63 ||
          px>=555 && px<575 && py>85 || px<439 && px>321 && py>109)continue
        c.globalAlpha=(1-age/life)*(1-trail/4)
        const size=trail===0?2:1
        box(c,px,py,size,size,trail?color:P.white)
      }
    }
  }
  c.restore()
}
export function titleScreen(v:View) {
  const c=v.ctx
  c.drawImage(titleArt(v.cover),0,0)
  if(v.cover.naturalWidth)fireworks(c,v.now)
  c.imageSmoothingEnabled=false
  const delay=Math.max(0,1-v.intro)
  const x=23-Math.floor(280*delay**3)
  stripe(c,x+11,30,52,18,P.red)
  print(c,'NDL',x+20,33,1.85,P.white,'left',36,true,true)
  print(c,'NATIONAL DOORAMP LEAGUE',x+74,35,1.4,P.ice,'left',169,false,true)
  wordmark(c,x-4,59,254)
  for(let i=0;i<homes.length;i++){
    const active=v.layer.row===i, y=198+i*35
    const off=delay?Math.floor((delay**2)*270*(1+.23*i)):0
    const xx=22-off
    const franchise=homes[i]==='FRANCHISE MODE',w=franchise?244:218
    if(active){
      stripe(c,xx-4,y+3,w,33,P.black)
      stripe(c,xx-5,y+1,w,31,P.orange)
      stripe(c,xx-4,y,w,28,P.yellow)
      stripe(c,xx+4,y,w-1,2,'#fff1a2')
      stripe(c,xx+w+2,y,6,31,P.orange)
      stripe(c,xx+w+11,y,3,31,P.red)
      chevron(c,xx+8,y+15,1,P.night,6)
      print(c,homes[i],xx+27,y+7,2.5,P.night,'left',franchise?166:173,true,true)
    } else {
      shadow(c,homes[i],xx+27,y+8,2.3,P.white,'left',franchise?166:178,true,true)
      stripe(c,xx+10,y+11,4,10,P.bright)
    }
    if(homes[i]==='ONLINE'){
      stripe(c,xx+w-52,y+6,43,17,P.red)
      print(c,'NEW',xx+w-28,y+9,1.55,P.white,'center',34,true,true)
    }
    area(v,i,xx-5,y-3,w+17,35)
  }
  box(c,0,449,640,31,P.black);box(c,0,449,640,1,P.edge)
  if(v.input.device==='touch')print(c,'TAP TO PLAY    •    D-PAD',22,461,1.4,P.ice)
  else if(v.input.device==='pad')print(c,'D-PAD  MOVE      A  SELECT',22,461,1.4,P.ice)
  else print(c,'↑ ↓  MOVE     ENTER  SELECT',22,461,1.4,P.ice)
  stripe(c,262,454,161,21,P.blue)
  stripe(c,263,454,29,21,P.red)
  print(c,v.input.device==='touch'?'→':v.input.device==='pad'?'Y':'R',282,458,1.75,P.white,'center',20,true)
  print(c,"WHAT'S NEW",359,458,1.72,P.white,'center',116,true,true)
  area(v,-2,258,450,176,30,'view')
  stripe(c,454,457,4,16,P.red)
  stripe(c,462,457,2,16,P.red)
  print(c,releaseLabel,616,458,1.95,P.yellow,'right',140,true,true)
}
