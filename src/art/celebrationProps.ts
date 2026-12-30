import type { Vec } from '../shared.ts'
import { vec } from '../shared.ts'
import type { Rig } from './rig.ts'
import type { Act } from './afterPlay.ts'
import { flourish } from './celebrations.ts'
import { teamProps } from './teamProps.ts'
import { babyOil } from './babyOil.ts'
import { colors, tau } from './pixels.ts'
import type { Color } from './pixels.ts'

export interface Stage {
  triangle(a:Vec,b:Vec,c:Vec,ink:Color):void
  paint(x:number,y:number,z:number,ink:Color):void
}

const [rim,dark,metal,silver,white,red,gold,orange]=colors('090f20 27304a 63819c b2dcf5 fffceb d03546 ffdb42 ff7a25')

// Each silhouette turns about the projected palm. Keep the grip behind
// the fingers and use the player's depth buffer so other limbs can cross it.
export function celebrationProp(g:Stage,s:Rig,act:Act){
  if(act.kind==='babyOil')return babyOil(g,s,act.t,act.side??1)
  if(act.kind!=='vatos'&&act.kind!=='fnphtw')return teamProps(g,s,act)
  const {visible,raised,wave,kick,age}=flourish(act.t)
  if(!visible)return
  const side=act.side??1
  const palm=s.project(s.arms[side>0?1:0].palm)
  const blade=act.kind==='vatos'
  const angle=blade?.12+raised*(.14+.65*Math.sin(wave-.93)):.24+.06*(1-raised)-.18*kick
  const ux=-side*Math.sin(angle),uy=-Math.cos(angle)
  const at=(x:number,y:number)=>vec(palm.x+ux*y*visible-side*uy*x,palm.y+uy*y*visible+side*ux*x,palm.z+1)
  const patch=(ink:Color,x:number,y:number,u:number,v:number)=>{
    const a=at(x,y),b=at(u,y),c=at(u,v),d=at(x,v)
    g.triangle(a,b,c,ink);g.triangle(a,c,d,ink)
  }
  const star=(p:Vec,r:number,ink:Color)=>{
    for(let j=0;j<8;j++){
      const end=(i:number)=>{
        const d=r*(i%2?.38:1)
        return vec(p.x+Math.cos(i*tau/8)*d,p.y+Math.sin(i*tau/8)*d,p.z)
      }
      g.triangle(p,end(j),end(j+1),ink)
    }
  }
  patch(rim,-1.5,-4,1.5,6)
  if(blade){
    patch(red,-1.1,-3,1,4)
    patch(dark,-3,3,3,5)
    patch(gold,-2.5,3,2.5,4)
    const tip=at(1.5,18)
    g.triangle(at(-2.5,5),at(2,5),tip,silver)
    g.triangle(at(-2.5,5),at(0,5),tip,metal)
    g.triangle(at(.65,5),at(2,5),tip,white)
    const gleam=Math.max(0,Math.cos(wave*2))**8*raised
    if(gleam>.18)star(at(1,14),3.3*gleam,white)
    return
  }
  // A short arcade burst fades above the prop. Nothing enters the playfield.
  patch(rim,-4.5,0,6,5)
  patch(dark,-4,1,5,4)
  patch(rim,-5.5,3,0,15)
  patch(metal,-5,4,-3,14)
  patch(silver,-5,5,-4,13)
  patch(gold,-5.5,13.5,0,15)
  if(age<0||age>.108)return
  const tip=at(-2.75,15)
  const flare=Math.max(0,1-age/.062)
  if(flare>0){
    const center=at(-2.75,18)
    star(center,7.4*flare,orange)
    star(center,5.6*flare,gold)
    star(center,3.4*flare,white)
  }
  const t=age/.108
  for(let i=-2;i<=2;i++){
    if(t>.84&&i%2)continue
    const x=tip.x+i*(1+4*t),y=tip.y-2-(12-i*i)*t
    g.paint(x,y,tip.z,t<.48?white:gold)
    if(t<.64)g.paint(x,y+1,tip.z,orange)
  }
}
