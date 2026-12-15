import { Pixels, point, c as color } from '../art/pixels.ts'
import type { Team } from '../shared.ts'
import { print } from './pixel.ts'
import type { Ctx } from './pixel.ts'

const badges=new Map<string,HTMLCanvasElement>()
/** Each badge lives on a transparent 48×40 uniform patch. */
function patch(team:Team) {
  const key=team.logo+team.color
  if(badges.has(key))return badges.get(key)!
  const canvas=document.createElement('canvas')
  canvas.width=48;canvas.height=40
  const context=canvas.getContext('2d')!
  const image=context.createImageData(48,40)
  const g=new Pixels(48,40,new Uint32Array(image.data.buffer))
  const navy=color('060f28'),white=color('fff9df'),ice=color('a1c4df'),gold=color('ffcb36'),red=color('e74b3d')
  const primary=color(team.color),accent=color(team.trim)
  const poly=(col:number,...coords:number[])=>{
    const points=[]
    for(let i=0;i<coords.length;i+=2)points.push(point(coords[i],coords[i+1]))
    g.poly(points,col)
  }
  const stroke=(col:number,width:number,...coords:number[])=>{
    for(let i=2;i<coords.length;i+=2)g.line(point(coords[i-2],coords[i-1]),point(coords[i],coords[i+1]),col,width)
  }
  if(team.logo==='mice'){
    poly(navy,1,20,12,10,26,15,19,23,36,24,7,37,14,26,4,26,14,20)
    poly(primary,4,19,13,12,23,17,17,25,30,25,11,33,17,24,7,24,16,19)
    g.oval(28,9,8,8,navy);g.oval(28,9,6,6,white)
    poly(navy,15,18,25,7,35,11,37,18,46,23,45,30,39,30,35,36,19,34,11,26)
    poly(ice,17,18,26,9,34,13,35,19,44,24,41,29,30,29,34,33,20,32,13,26)
    poly(white,22,13,29,11,33,13,34,19,41,24,34,27,25,21)
    g.oval(14,13,10,10,navy);g.oval(14,13,8,8,white);g.oval(14,13,6,6,ice)
    g.oval(14,13,4,4,red)
    poly(navy,24,13,32,17,31,21,28,20)
    g.oval(42,24,4,3,navy);g.put(42,23,white)
    stroke(navy,2,25,25,31,28,40,27)
    stroke(navy,1,23,23,9,22);stroke(navy,1,23,25,8,29)
    g.rect(35,29,3,4,white)
    stroke(gold,2,20,33,30,35,34,34)
  } else if(team.logo==='titans'){
    poly(navy,4,27,5,15,12,5,23,1,37,2,46,11,33,16,24,12,14,27,11,38)
    poly(primary,6,26,8,15,14,6,24,3,36,4,43,10,32,14,24,10,13,24,11,33)
    for(let i=0;i<4;i++)stroke(accent,1,12+i*6,10-i*2,17+i*4,14)
    poly(navy,11,23,20,11,29,8,37,12,41,20,39,26,42,32,37,31,37,38,28,34,15,37)
    poly(ice,14,23,22,13,29,10,36,13,39,20,35,25,39,30,35,29,35,35,29,32,18,34)
    poly(white,17,21,24,13,29,11,36,14,38,19,29,18)
    poly(primary,17,25,21,20,28,20,25,26,25,31,18,32)
    poly(navy,24,19,38,22,34,26,30,26,32,33,27,30,27,24)
    stroke(gold,1,31,23,35,23)
    stroke(white,1,19,31,20,26,23,22)
  } else if(team.logo==='kings'){
    poly(navy,2,8,15,14,24,2,33,14,46,8,39,31,26,38,9,33)
    poly(gold,5,11,16,17,24,5,32,17,43,11,37,28,10,28)
    poly(primary,10,17,18,21,24,13,30,21,38,17,35,25,13,25)
    poly(white,20,22,24,17,28,22,24,26)
    for(const x of [5,24,43])g.oval(x,x===24?4:10,2,2,white)
    for(let y=0;y<2;y++){
      const yy=28+y*6
      stroke(y?accent:white,3,4,yy+1,13,yy-2,25,yy+1,35,yy-2,43,yy)
      stroke(primary,2,4,yy+3,13,yy,25,yy+3,35,yy,43,yy+2)
    }
  } else if(team.logo==='fredholers'){
    const plum=color('4e2583'),lilac=color('bd82ff'),ivory=color(team.ink)
    poly(navy,7,13,13,8,18,7,25,2,24,6,31,4,30,7,36,9,41,14,40,25,34,33,24,39,13,34,8,27)
    poly(plum,9,14,18,9,24,8,31,9,38,14,38,25,33,31,24,37,14,32,10,26)
    poly(primary,9,14,18,9,22,6,21,9,28,7,27,9,36,12,38,23,30,30,23,35,12,28)
    poly(lilac,10,14,17,10,22,8,20,11,26,9,22,14,15,12)
    for(const side of [-1,1]){
      const half=(col:number,...coords:number[])=>poly(col,...coords.map((v,i)=>i%2?v:24+side*v))
      // Swept horns, flared ears and a low, angular brow.
      half(navy,8,9,15,6,20,1,20,10,16,15,23,12,21,21,15,26,12,20)
      half(ivory,11,10,18,5,17,10,14,13)
      half(lilac,11,10,16,9,14,13)
      half(primary,13,16,21,15,18,21,14,24)
      half(plum,15,18,20,16,15,22)
      half(navy,1,16,15,11,13,18,10,21,5,21,1,19)
      half(accent,3,17,13,14,10,19,6,19)
      g.rect(24+side*8-1,15,2,3,navy)
      g.put(24+side*10,16,white)
    }
    poly(plum,20,21,24,22,28,21,24,24)
    poly(navy,10,21,22,24,31,23,39,19,34,28,27,33,20,33,13,28)
    poly(ivory,13,23,23,26,31,25,35,23,30,30,29,27,19,28,17,31)
    stroke(navy,1,20,26,20,28);stroke(navy,1,26,26,26,28)
    poly(ivory,20,30,28,29,26,31,22,31)
    stroke(lilac,1,15,31,21,34,25,34)
  } else {
    poly(navy,7,5,42,5,47,12,44,25,24,39,3,25,2,12)
    poly(accent,9,7,40,7,45,13,41,24,24,36,6,24,4,13)
    for(let row=0;row<4;row++)for(let k=0;k<3;k++)g.rect(7+3*(row%2)+k*11,8+row*5,10,4,primary)
    for(let i=0;i<5;i++)stroke(white,1,20+i,30-i,24,32-i,28-i,30-i)
    poly(navy,3,13,45,13,41,26,1,26)
  }
  context.putImageData(image,0,0)
  if(team.logo==='bdt') print(context,'BDT',23,15,1.35,'#fff6d8','center',35,true,true)
  badges.set(key,canvas)
  return canvas
}
export function badge(c:Ctx,team:Team,x:number,y:number,size=2){
  c.imageSmoothingEnabled=false
  const img=patch(team)
  c.drawImage(img,Math.round(x-24*size),Math.round(y-20*size),48*size,40*size)
}
