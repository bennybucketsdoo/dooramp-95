import { Pixels, c, colors, point, clamp, tint, lerp, tones } from './pixels.ts'
import { patioRail } from './patio.ts'
import type { Color, Pt } from './pixels.ts'
import type { Snapshot } from '../shared.ts'

const metal=colors('182538 40516a 86969b bdcbc0 eee3ba')
const shoes=colors('172034 45536b 73828d b9bfb5 dddac5 eae6d4')
const jeans=colors('18233d 273654 354b6d 4b6984 7394a6 98b4bf')
const caps=colors('b33f39 205071 e8c067 f7e4b0')
const ink=c('161f31')

// The audience stays behind the playable yard. Positions, kit combinations and
// delays are fixed, so revisiting a replay gives the same crowd on the same beat.
const fans=[
  // x, y, chair, jersey, skin, hair, height factor
  [244,99,1,'bf5343','f2b37b','473238',.93],
  [211,120,0,'2d777b','984f30','241d2b',.94],
  [184,143,0,'e5d3ad','d08856','583127',.89],
  [155,169,1,'547b9f','9b593c','241d2b',1],
  [520,284,0,'bb6854','cd8754','34202d',.90],
  [551,317,1,'48778f','76432e','201c28',1],
  [570,360,0,'b4a783','f2b684','714133',.92],
  [607,389,1,'267676','ae6341','2e232c',1],
] as const

type Fan=typeof fans[number]
const kits=fans.map(f=>({
  shirt:tones(c(f[3])),skin:tones(c(f[4]),c('371d29'),c('f3bb7c')),
  hair:tones(c(f[5]),c('161425'),c('a4764c')),
}))

/** A shaded stroke, built with hard stops rather than canvas antialiasing. */
export function pipe(g:Pixels,a:Pt,b:Pt,pal:Color[],r:number) {
  const w=Math.round(r)
  const x=Math.abs(a.y-b.y)>Math.abs(a.x-b.x)?1:0,y=1-x
  g.line(a,b,pal[0],w+2)
  g.oval(a.x,a.y,(w+1)/2,(w+1)/2,pal[0])
  g.oval(b.x,b.y,(w+1)/2,(w+1)/2,pal[0])
  g.line(a,b,pal[2],w)
  g.oval(a.x,a.y,w/2,w/2,pal[3])
  g.oval(b.x,b.y,w/2,w/2,pal[3])
  g.line(point(a.x-x,a.y-y),point(b.x-x,b.y-y),pal[3],Math.max(1,w-2))
  if(w>=3)g.line(point(a.x-x*2,a.y-y*2),point(b.x-x*2,b.y-y*2),pal[4])
}

export function chair(g:Pixels,at:(x:number,y:number)=>Pt,web:Color[]) {
  // Crossed aluminum feet, striped canvas back, and the forward edge of the seat.
  for(const side of [-1,1]){
    pipe(g,at(side*12,-1),at(-side*12,-21),metal,2)
    pipe(g,at(-side*12,-20),at(-side*15,-39),metal,2)
  }
  for(let i=0;i<6;i++){
    const x=-15+i*5
    g.poly([at(x,-39),at(x+5,-39),at((x+5)*.82,-19),at(x*.82,-19)],i%2?web[2]:shoes[3])
  }
  pipe(g,at(-15,-39),at(15,-39),metal,2)
  pipe(g,at(-13,-19),at(15,-19),web,3)
  pipe(g,at(-14,-26),at(-12,-20),metal,2)
}

function fan(g:Pixels,f:Fan,index:number,tick:number,score:number,clatter:number,x:number=f[0],y:number=f[1],holiday=false,rail?:number) {
  const [,,seated,,,,scale]=f
  const {skin,shirt,hair}=kits[index]
  const dir=x<320?1:-1
  const at=(a:number,b:number)=>point(x+a*scale*dir,y+b*scale)
  const delay=14+(index*19)%29,t=score-delay
  const cheer=clamp(t/11)*clamp((138-t)/35)
  const clap=clamp(clatter/9)*clamp((35-clatter)/14)
  const bounce=Math.abs(Math.sin(.093*tick+2.5*index))
  const bob=Math.round(.75*Math.sin(.045*tick+index*2))
  const rise=seated?0:cheer*bounce*8
  const sit=seated?clamp(1-cheer*1.15):0
  const waist=-35+16*sit-rise
  g.filterOval(x+6,y+2,19,6,col=>tint(col,ink,.52))
  if(seated)chair(g,at,index%2?tones(c('9d4643')):tones(c('4f8891')))
  for(const side of [-1,1]){
    const hip=at(side*4,waist),knee=at(side*7+sit*7,waist+15-15*sit)
    const ankle=at(side*8+sit*8,-3-rise)
    pipe(g,knee,ankle,index%3===0?skin:jeans,5)
    pipe(g,hip,knee,index%3===0||index===4?jeans:shirt,7)
    pipe(g,ankle,at(side*8+sit*8+5,-2-rise),shoes,4)
  }
  const shoulderY=waist-19+Math.min(0,bob)-clap*2
  const shoulders=at(sit*3,shoulderY)
  const hips=at(0,waist-1)
  g.poly([at(-7,waist+1),at(-10,shoulderY),at(10,shoulderY),at(8,waist+1)],shirt[0])
  pipe(g,hips,shoulders,shirt,15)
  // Striped polo, tank or sun-faded tee.
  if(index===2||index===5) {
    for(let k=0;k<3;k++){
      const h=shoulderY+5+k*4
      g.line(at(-6,h),at(8,h+1),index===2?jeans[3]:shoes[3],2)
    }
  }else g.line(at(-6,waist-2),at(6,waist-2),shirt[2],2)
  const head=at(3+sit*2,shoulderY-8+bob)
  const face=(a:number,b:number)=>point(head.x+a*dir,head.y+b)
  const long=index===1||index===4||index===7
  if(long) {
    const lock=face(-8,9)
    pipe(g,face(-3,0),lock,hair,6)
    g.line(lock,face(-9,12),hair[2],3)
  }
  pipe(g,face(0,-1),face(.5,3),skin,9)
  g.oval(head.x,head.y-2,6,5,hair[0])
  g.oval(head.x-1,head.y-3,5,4,hair[3])
  g.oval(head.x-3*dir,head.y+1,2,4,hair[2])
  g.put(head.x+4*dir,head.y+1,ink);g.put(head.x+3*dir,head.y+4,skin[1])
  if(index===2||index===4||index===7)g.line(face(-1,1),face(5,1),ink,2)
  if(holiday){
    const scarlet=c('dd2635'),snow=c('fffae8')
    const top=face(-1,-15),tip=face(-10,-9),seam=face(-7,-5)
    g.poly([face(-6,-3),face(7,-3),face(3,-13),top,tip,seam],c('8a1d31'))
    g.poly([face(-2,-5),face(6,-4),face(2,-13),top,tip,face(-3,-10)],scarlet)
    g.oval(tip.x,tip.y,3,3,snow)
    g.line(face(-6,-4),face(6,-4),shoes[3],5)
    g.line(face(-6,-5),face(6,-5),snow,3)
  }else if(index===0||index===3||index===5||index===6) {
    const cap=caps[(index+1)%4]
    g.oval(head.x,head.y-4,6,4,cap)
    g.line(face(-5,-2),face(9,-2),ink,2)
    g.line(face(-5,-3),face(9,-3),tint(cap,shoes[5],.28),2)
    g.rect(head.x+2*dir,head.y-7,2,3,shoes[4])
  }
  for(const side of [1,-1]){
    const shoulder=at(side*8+sit*2,shoulderY+1)
    const wave=Math.cos(tick*.16+index+side*2)*3
    const start=at(side*5+sit*6,waist-3-clap*13)
    const up=at(side*(11+wave),shoulderY-16+wave*.8)
    const grip=x+9*side
    const hand=rail==null?lerp(start,up,cheer):point(grip,patioRail(grip,tick,rail)-2)
    const elbow=rail==null?at(side*(11+6*cheer),shoulderY+11-18*cheer-4*clap):
      point(x+13*side,Math.min(y-14,hand.y-5))
    pipe(g,shoulder,elbow,skin,4)
    pipe(g,elbow,hand,skin,4)
    if(index!==1&&index!==7)pipe(g,shoulder,lerp(shoulder,elbow,.49),shirt,6)
    if(index===6&&side===-1) {
      const tip=point(hand.x+wave*.9,hand.y-26)
      g.line(hand,tip,metal[4],2)
      g.poly([tip,point(tip.x+15,tip.y+7+wave),point(tip.x,tip.y+12)],caps[0])
      g.line(tip,point(tip.x+15,tip.y+7+wave),shoes[3])
    }
  }
}

export function drawCrowd(g:Pixels,s:Snapshot,cheer=0) {
  let score=500,clatter=500
  for(const e of s.events)if(e.kind==='score'&&s.tick>=e.tick)score=s.tick-e.tick
  for(const e of s.contacts)if(e.surface==='bar'||e.action==='block')clatter=s.tick-e.tick-10
  const court=s.court??'original'
  // Keep the water channel and house façades clear.
  if(court==='mice'||court==='bdt'||court==='cutters'){
    const mice=court==='mice'
    fan(g,fans[1],1,s.tick,score,clatter,mice?83:207,mice?218:173)
    fan(g,fans[2],2,s.tick,score,clatter,mice?52:178,mice?232:187)
  }
  if(court==='original'){
    for(let i=0;i<4;i++)fan(g,fans[i],i,s.tick,score,clatter)
  }
  // Keep spectators behind the two rows of folding chairs. The Summit's
  // own fan and cooler and the graveyard's lanterns occupy this space.
  if(court==='vatos'){
    fan(g,fans[4],4,s.tick,score,clatter,507,266,false,cheer)
    fan(g,fans[7],7,s.tick,score,clatter,628,392,false,cheer)
  }else if(court!=='titans' && court!=='graveyard'){
    fan(g,fans[4],4,s.tick,score,clatter,556,277,court==='christmas')
    if(court!=='junkyard' && court!=='original')
      fan(g,fans[6],6,s.tick,score,clatter,601,306,court==='christmas')
  }
}
