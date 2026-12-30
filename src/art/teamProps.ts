import { vec } from '../shared.ts'
import type { Vec } from '../shared.ts'
import type { Act } from './afterPlay.ts'
import type { Stage } from './celebrationProps.ts'
import { clamp, colors, mix, tau } from './pixels.ts'
import type { Color } from './pixels.ts'
import type { Rig } from './rig.ts'
import { catchAt, swipes, teamMove, toss } from './teamMoves.ts'

const [outline,bronze,crownGold,light,white,blue,ice,red]=colors('24152a ae5821 f5b323 ffe668 fffbea 075bd4 55ebff d42537')
const palette=[outline,bronze,crownGold,light,white,blue,ice,...colors('b885ef f0d9f9')]
const crown=[
  '.........000.........',
  '.000.....040.....000.',
  '.040....03230....030.',
  '.0320..0332300..0320.',
  '..032003322120003210.',
  '..03332332122232210..',
  '..03222200500222210..',
  '..01111006550011110..',
  '..04333300500333220..',
  '...000000000000000...',
]
const bell=['.000.','04320','03210','02210','00100','..0..']
const horn=['.......0','......04','.....044','...00448','.0044487','04444887','0448877.','.87777..','.777....']

function accessories(g:Stage,s:Rig,act:Act) {
  const t=act.t,show=clamp((t-.09)/.06)*clamp((.92-t)/.07)
  if(!show)return
  const a=s.project(s.arms[0].palm),b=s.project(s.arms[1].palm)
  const stamp=(rows:string[],x:number,y:number,z:number,scale=show,side=1)=>{
    for(const [j,row] of rows.entries())for(let i=0;i<row.length;i++){
      if(row[i]!=='.')g.paint(x+(i-(row.length-1)/2)*scale*side,y+(j-rows.length+1)*scale,z,palette[Number(row[i])])
    }
  }
  if(act.kind==='freak'){
    const flash=clamp((t-.31)/.07)*clamp((.75-t)/.07)
    if(!flash)return
    stamp(horn,a.x+flash,a.y,a.z+1,flash)
    stamp(horn,b.x-flash,b.y,b.z+1,flash,-1)
    return
  }
  if(act.kind==='crown'){
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2+3,z=(a.z+b.z)/2+2
    stamp(crown,x,y,z)
    const gleam=Math.round(3*clamp(1-Math.abs(t-.61)/.065))
    for(let i=-gleam;i<=gleam&&gleam>0;i++){
      g.paint(x-8+i,y-7,z+1,white)
      g.paint(x-8,y-7+i,z+1,white)
    }
    return
  }

  // A loop of scarlet reins trails the hands. The bells swing a fraction
  // later than the pulls, even when the celebration is replayed in reverse.
  const slack=show*(15+4*Math.sin(tau*(t-.25)*2.8))
  for(let i=0;i<=60;i++){
    const u=i/60,bend=4*u*(1-u)
    const x=a.x+(b.x-a.x)*u
    const y=a.y+(b.y-a.y)*u+slack*bend
    const z=a.z+(b.z-a.z)*u+1+11*bend
    g.paint(x,y-1,z,outline)
    g.paint(x,y+1,z,outline)
    g.paint(x,y,z+1,red)
    if(i===10||i===30||i===50)stamp(bell,x,y+5*show,z+3)
  }
}

const [rim,steel,chrome,gold,fruit,pink,leaf,lime,orange,cream]=colors(
  '0c1930 526884 cce8ff ffcf36 a42b70 ff83c7 187752 9ada51 f57132 fff4d6')

function disc(g:Stage,p:Vec,r:number,ink:Color,layer=0){
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)
    if(i*i+j*j<=r*r)g.paint(p.x+i,p.y+j,p.z+layer,ink)
}

function berries(g:Stage,s:Rig,t:number,side:number){
  if(t<.16||t>.91)return
  const i=side>0?1:0
  let p=s.project(s.arms[t<=toss?i:1-i].palm)
  if(t>toss&&t<catchAt){
    // Both palms reach the same height at the ends of the toss. Anchor
    // the arc to those poses, independent of the arms moving underneath.
    const release=teamMove('harvest',toss,side)
    const a=release.hands[i]
    const b=teamMove('harvest',catchAt,side).hands[1-i]
    const length=(s.hip.z-.22)/(2.4-release.drop)
    const f=(t-toss)/(catchAt-toss)
    p=s.project(vec(mix(a.x,b.x,f)*length,mix(a.y,b.y,f),
      mix(a.z,b.z,f)*length+4*f*(1-f)*1.93))
  }
  const size=clamp((t-.16)*24)*clamp((.91-t)*24)
  const at=(x:number,y:number)=>vec(p.x+x*size,p.y+(y-5)*size,p.z+3)
  g.triangle(at(0,-2),at(-5,-8),at(1,-6),leaf)
  g.triangle(at(0,-2),at(2,-6),at(6,-7),lime)
  for(const x of [-3,3,0]){
    const y=x?-1:2
    const layer=x?.1:.5
    disc(g,at(x,y),Math.round(3*size),rim,layer)
    disc(g,at(x,y),Math.round(2*size),fruit,layer+.1)
    disc(g,at(x-1,y-1),0,pink,layer+.2)
  }
}

function scooter(g:Stage,s:Rig,t:number,side:number){
  const size=clamp((t-.08)*18)*clamp((.93-t)*18)
  if(!size)return
  const a=s.project(s.arms[0].palm),b=s.project(s.arms[1].palm)
  const stem=vec((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
  const wheel=(y:number)=>{
    const p=s.project(vec(-.20*side,y,.08))
    return vec(mix(stem.x,p.x,size),mix(stem.y,p.y,size),p.z)
  }
  const front=wheel(1.36),back=wheel(-.63)
  const bar=(a:Vec,b:Vec,r:number,ink:Color,layer=0)=>{
    const dx=b.x-a.x,dy=b.y-a.y,k=r*size/Math.max(1,Math.hypot(dx,dy))
    const edge=(p:Vec,q:number)=>vec(p.x+dy*k*q,p.y-dx*k*q,p.z+layer)
    const u=edge(a,1),v=edge(a,-1),w=edge(b,-1),x=edge(b,1)
    g.triangle(u,v,w,ink);g.triangle(u,w,x,ink)
  }
  bar(back,front,2.2,rim);bar(back,front,1.2,gold,.2)
  bar(front,stem,2,rim);bar(front,stem,1,chrome,.2)
  bar(a,b,2.3,rim);bar(a,b,1.2,gold,.2)
  for(const p of [back,front]){
    disc(g,p,Math.round(4*size),rim,2)
    disc(g,p,Math.round(2*size),steel,2.1)
    disc(g,p,0,chrome,2.2)
  }
}

function claws(g:Stage,s:Rig,t:number,side:number){
  for(const [i,start] of swipes.entries()){
    const age=t-start
    if(age<=0||age>=.24)continue
    const sign=i?-side:side
    const palm=s.project(s.arms[sign>0?1:0].palm)
    const f=clamp(age/.14),fade=clamp((.24-age)/.1)
    const length=32*f*f*(3-2*f)*fade
    for(const offset of [-5,0,5]){
      const end=vec(palm.x+offset,palm.y-offset*sign,palm.z+1)
      const tip=vec(end.x-sign*length,end.y-length,end.z)
      const edge=(n:number)=>vec(end.x+n,end.y-n*sign,end.z)
      g.triangle(tip,edge(-2),edge(2),orange)
      tip.z+=.2
      end.z+=.2
      g.triangle(tip,edge(-.8),edge(.8),cream)
    }
  }
}

export function teamProps(g:Stage,s:Rig,act:Act){
  const {kind,t,side=1}=act
  if(kind==='crown'||kind==='sleigh'||kind==='freak')return accessories(g,s,act)
  if(kind==='harvest')berries(g,s,t,side)
  if(kind==='scoot')scooter(g,s,t,side)
  if(kind==='claws')claws(g,s,t,side)
}
