import { Pixels, point, c as color } from '../art/pixels.ts'
import type { Team } from '../shared.ts'
import { box, P, print, width } from './pixel.ts'
import type { Ctx } from './pixel.ts'

// The captain's C follows the club's jersey even when starters are swapped.
export function rosterName(c:Ctx,team:Team,number:number,name:string,x:number,y:number,size:number,max:number,ink=P.white,bold=false){
  const captain=team.captainNumber===number
  const space=captain?max-18:max
  print(c,name,x,y,size,ink,'left',space,bold)
  if(!captain)return
  const left=x+Math.min(space,width(name,size))+5,top=y+Math.round((size*7-14)/2)
  box(c,left-1,top-1,15,16,P.night)
  box(c,left,top,13,14,P.yellow)
  print(c,'C',left+3,top+2,1.4,P.night)
}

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
  if(team.logo==='mice'||team.logo==='mice25'){
    if(team.logo==='mice25'){
      g.oval(24,20,20,20,navy);g.oval(24,20,18,18,gold);g.oval(24,20,16,16,primary)
    }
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
    if(team.logo==='mice25'){
      // The throwback Mice wear a gold headband and burgundy ear patch.
      g.oval(14,13,4,4,primary)
      stroke(navy,5,20,9,26,8,33,10,36,12)
      stroke(gold,3,20,9,26,8,33,10,36,12)
      stroke(white,1,21,8,26,7,32,9)
    }
  } else if(team.logo==='reapers'){
    // Backlit hood and angular skull.
    poly(navy,1,33,9,20,14,7,24,1,35,6,39,18,47,33,35,29,24,39,13,30)
    poly(primary,5,30,11,20,16,8,24,3,33,8,37,20,43,30,34,26,24,36,14,26)
    poly(accent,9,26,17,10,24,5,31,10,39,26,32,23,24,34,15,23)
    poly(navy,10,30,14,17,24,8,34,17,38,30,33,28,24,36,15,28)
    poly(ice,15,19,24,12,33,19,32,25,29,26,28,31,20,31,19,26,16,25)
    poly(white,15,19,24,12,29,16,28,25,25,29,21,29,20,24,17,24)
    for(const side of [-1,1]){
      poly(navy,24+side,21,24+side*8,18,24+side*6,24,24+side*2,24)
      stroke(primary,1,24+side*3,22,24+side*6,21)
      stroke(primary,2,24+side*10,30,24+side*16,34)
    }
    poly(navy,24,24,26,27,22,27)
    for(const x of [22,25])g.rect(x,28,1,4,navy)
  } else if(team.logo==='jackracker'){
    // Windswept ears, cyan cheek flashes and a single buck tooth.
    poly(navy,1,4,11,3,21,7,27,14,36,14,41,22,47,26,45,32,38,33,36,38,21,38,11,30,4,30,11,24,2,22,17,17)
    poly(primary,4,5,11,5,21,9,26,16,21,17,13,13)
    poly(navy,12,1,23,2,30,7,33,16,24,18)
    poly(ice,16,3,23,4,29,9,31,16,26,16)
    poly(accent,19,5,26,8,29,15)
    poly(primary,8,22,22,16,34,15,39,23,32,29,33,36,23,36,14,29,10,29,18,23)
    poly(white,23,20,29,16,35,16,39,23,44,26,41,31,34,31,30,34,21,31,26,26,18,26)
    poly(navy,26,19,36,22,32,25,30,22)
    g.oval(43,26,3,2,navy);g.put(43,25,ice)
    stroke(navy,2,27,27,30,30,39,31)
    g.rect(34,32,3,4,white)
    stroke(accent,2,13,27,21,23)
    stroke(white,1,14,31,18,31)
  } else if(team.logo==='bobblers'){
    // Two pins behind a bowling ball with three finger holes.
    for(const side of [-1,1]){
      const pin=(col:number,...xy:number[])=>poly(col,...xy.map((n,i)=>i%2?n:24+side*n))
      pin(navy,3,28,6,13,11,9,13,2,19,1,22,6,17,13,17,21,11,33)
      pin(white,5,27,8,14,13,10,15,4,18,3,20,6,15,12,15,20,11,29)
      pin(red,10,12,13,9,16,12,15,15)
      pin(red,8,15,10,14,15,17,15,19)
    }
    g.oval(24,23,16,16,navy);g.oval(24,23,14,14,primary)
    g.oval(24,23,12,12,accent)
    g.arc(24,23,11,11,white,2,3.42,4.72)
    g.arc(24,23,10,10,primary,2,.28,1.51)
    for(const [x,y] of [[22,18],[29,19],[24,25]]){
      g.oval(x,y+1,2,2,primary);g.oval(x,y,2,2,navy)
    }
    stroke(white,1,34,9,34,17);stroke(white,1,30,13,38,13)
    stroke(gold,2,2,27,12,30);stroke(primary,2,6,33,18,35)
  } else if(team.logo==='vatos'){
    // Double chevron and wings
    for(const side of [-1,1]){
      const wing=(ink:number,...xy:number[])=>poly(ink,...xy.map((n,i)=>i%2?n:24+side*n))
      wing(navy,0,39,23,6,15,2,0,20)
      wing(primary,0,35,20,6,15,5,0,24)
      for(let i=0;i<3;i++)wing(i===0?gold:white,8+i*4,17-i*5,23,12+i*5,20-i,16+i*5,5+i*3,22-i*3)
    }
    poly(accent,24,30,10,9,18,10,24,19,30,10,38,9)
    poly(gold,24,16,19,9,24,3,29,9)
  } else if(team.logo==='sharks'){
    poly(navy,1,8,13,15,20,12,15,2,26,4,33,11,46,19,42,23,34,24,39,31,27,33,15,25,3,30,7,20)
    poly(primary,4,12,13,18,23,13,19,5,25,7,32,13,44,19,31,21,35,29,18,23,7,26,10,20)
    poly(white,14,21,29,18,43,20,31,22,37,30,26,29)
    poly(navy,25,22,42,21,31,28)
    for(const x of [30,34,38])poly(white,x-2,22,x+1,22,x,25)
    stroke(accent,2,18,17,23,15,30,14)
    stroke(navy,3,30,15,36,17);g.put(33,16,white)
    stroke(accent,3,4,34,15,31,25,36,43,33)
  } else if(team.logo==='berries'){
    poly(color('5bca4d'),22,14,6,9,5,3,16,4,23,9,31,1,42,2,36,10)
    stroke(white,1,24,12,34,5)
    for(const [x,y] of [[17,17],[31,17],[24,29]]){
      g.oval(x,y,10,10,navy);g.oval(x,y,8,8,primary)
      g.arc(x,y,6,6,accent,2,3.3,5.1);g.rect(x-4,y-4,3,3,white)
      stroke(navy,2,x+2,y+2,x+5,y+3)
    }
  } else if(team.logo==='hoppers'){
    stroke(primary,2,32,14,44,3,46,5);stroke(white,1,32,13,35,3,39,1)
    poly(accent,2,16,29,13,38,25,22,28)
    poly(primary,2,15,27,16,31,22,19,22)
    g.oval(34,17,9,10,accent);g.oval(35,17,7,8,primary)
    g.oval(37,15,4,4,white);g.oval(39,15,2,2,navy)
    stroke(primary,3,30,24,38,34,45,34)
    stroke(accent,6,24,26,12,8,5,33,16,33)
    stroke(primary,3,24,26,12,8,5,33,16,33)
    stroke(white,1,23,23,13,9)
  } else if(team.logo==='kruck'){
    poly(primary,4,3,44,3,41,26,24,39,7,26)
    g.rect(2,12,44,15,navy);g.rect(7,8,34,23,accent);g.rect(10,11,28,17,navy)
    for(const x of [5,43])g.oval(x,19,2,2,white)
    stroke(white,4,18,13,18,26);stroke(white,4,29,13,19,20,29,26)
    stroke(gold,2,35,19,42,19)
  } else if(team.logo==='scooters'){
    for(const x of [10,38]){
      g.oval(x,30,9,9,navy);g.oval(x,30,7,7,primary);g.oval(x,30,4,4,accent);g.rect(x-1,29,3,3,white)
    }
    stroke(primary,4,9,29,26,29,34,21)
    stroke(white,3,38,29,31,5,21,5)
    poly(primary,5,9,25,9,15,16,24,16,10,26,13,19,1,19,15,13)
    stroke(ice,1,3,6,16,6)
  } else if(team.logo==='stallions'){
    // Windswept mane behind the arched neck and two pricked ears.
    const amber=color('ffac38'),sun=color('ffe28b'),chestnut=color('cf5627')
    poly(navy,1,12,12,5,22,5,22,0,29,5,34,0,34,7,38,12,39,16,47,23,
      46,28,41,32,36,31,30,26,26,26,27,31,31,40,14,36,2,39,9,30,0,32,8,22,0,23,9,12)
    poly(chestnut,4,10,13,6,21,6,26,9,15,29,4,29,13,18,4,20,14,10)
    poly(amber,4,10,13,6,21,6,25,9,17,10,9,14,14,9)
    poly(amber,4,20,14,11,22,11,16,17)
    poly(amber,3,29,13,19,19,18,14,24)
    stroke(sun,1,8,8,14,6,21,6)
    stroke(sun,1,7,17,15,12,20,11)
    stroke(sun,1,7,25,12,20)
    poly(navy,2,24,12,17,18,16,13,20)
    poly(navy,15,10,20,9,18,11,9,14)
    stroke(chestnut,1,22,8,19,11)
    poly(ice,6,36,13,26,17,15,24,10,24,4,29,8,32,4,32,9,36,12,37,17,45,24,
      44,27,41,30,37,29,31,23,24,24,23,28,27,37,15,33)
    poly(white,9,33,14,25,19,15,26,10,25,5,30,9,35,11,37,17,45,24,40,25,
      34,19,32,18,30,21,25,22,22,20,18,27,24,35,15,31)
    poly(navy,24,6,28,10,25,9)
    poly(navy,10,35,18,24,17,29,23,34,15,32)
    poly(navy,24,14,23,18,25,21,30,21,27,23,23,22,21,19,21,17)
    poly(navy,28,11,36,14,33,17,30,16)
    stroke(amber,1,31,14,34,14)
    g.put(32,14,sun)
    poly(navy,39,24,41,22,43,23,42,24)
    stroke(navy,1,34,23,39,27,44,27)
    stroke(white,1,38,28,42,28)
  } else if(team.logo==='bobcats'){
    const pine=color('14594f'),copper=color('f68d40'),rust=color('ba4924'),cream=color('fff4d6')
    // Mirror a single tufted ear, cheek ruff and half of the muzzle.
    poly(navy,3,0,8,4,7,0,17,8,21,6,24,6,24,40,20,40,13,35,9,36,10,32,
      2,31,6,27,0,26,6,20,3,20,7,15)
    poly(pine,5,3,10,7,9,4,16,10,10,17,8,13)
    poly(copper,7,6,15,11,10,16)
    poly(cream,8,8,13,12,10,14)
    poly(pine,3,25,10,16,24,10,24,38,21,38,13,32,11,34,12,31,5,30,9,26)
    poly(cream,5,25,11,18,21,26,16,32,12,33,13,30,7,30,12,25)
    poly(rust,7,22,12,12,20,8,24,8,24,28,18,27,14,24)
    poly(copper,9,19,14,12,21,8,24,8,24,26,17,23)
    poly(navy,16,9,19,8,21,15)
    poly(pine,22,8,24,8,24,16)
    poly(navy,7,17,12,16,19,19,22,23,17,25,11,22)
    poly(cream,10,15,15,14,21,19,16,17)
    poly(gold,11,18,19,21,17,23,13,22)
    stroke(navy,1,16,19,16,21)
    g.put(14,19,cream)
    poly(navy,7,23,15,25,12,26)
    poly(pine,11,28,17,27,15,29)
    poly(navy,14,31,18,26,24,25,24,38,20,37)
    poly(cream,15,31,17,27,21,25,23,28,22,31,18,32)
    g.put(18,28,rust);g.put(20,29,rust)
    poly(navy,20,25,24,25,24,30)
    stroke(rust,1,22,26,23,26)
    poly(cream,19,34,23,33,24,33,24,36,21,36)
    for(let y=0;y<g.h;y++)for(let x=0;x<24;x++)g.put(47-x,y,g.a[y*g.w+x])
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
