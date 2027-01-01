import { footer, mast } from './brand.ts'
import { picture } from './newsArt.ts'
import { bevel, box, chevron, panel, print, stripe, P } from './pixel.ts'
import { newsPages, updates, updatesLabel } from './updates.ts'
import { area, type View } from './view.ts'

export function news(v:View){
  const {ctx:c,layer:{newsPage=0}}=v
  const [heading,...stories]=updates[newsPage]
  mast(c,"WHAT'S NEW")
  panel(c,15,81,610,41,P.night)
  stripe(c,19,85,94,32,P.red)
  print(c,updatesLabel(newsPage),71,93,2.25,P.white,'center',80,true,true)
  print(c,heading,137,92,2.45,P.white,'left',319,true,true)
  const count=String(newsPage+1).padStart(2,'0')+'/'+newsPages
  print(c,count,545,94,2,P.yellow,'center',62,true)
  for(const side of [-1,1]){
    const x=545+side*55
    bevel(c,x-19,85,38,33)
    chevron(c,x+side*3,101,side,P.yellow,6)
    area(v,-2,x-23,79,46,45,side<0?'prev':'next')
  }

  c.imageSmoothingEnabled=false
  stories.forEach(([title,...lines],i)=>{
    const y=128+105*i
    panel(c,15,y,610,100,P.night)
    c.drawImage(picture(title,v.cover),20,y+5)
    box(c,184,y+4,436,26,P.steel)
    stripe(c,185,y+4,6,26,P.red,.24)
    print(c,title,203,y+9,2.2,P.yellow,'left',408,true,true)
    lines.forEach((line,j)=>print(c,line,201,y+36+(3-lines.length)*10+j*20,2,P.white,'left',408))
  })
  footer(v,v.input.device==='touch'?'← →  PAGE     TAP NEXT':'← →  PAGE     ENTER  NEXT')
}
