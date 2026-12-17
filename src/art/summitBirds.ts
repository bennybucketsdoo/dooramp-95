import { clamp, colors, point as p, tau, tint } from './pixels.ts'
import type { Pixels } from './pixels.ts'

const plumage=colors('17162a 302331 4a302e 70422d 97593a c58851')
const white=colors('8a9daa d5dedd fffbec')
const gold=colors('b9551b ffa824 ffef79')
const flockInk=colors('152840 284464 365276')
const ink=plumage[0]
const smooth=(v:number)=>clamp(v)**2*(3-2*clamp(v))

// A staggered V above the cabin. The leader and its followers have their
// own wing rhythms, but keep formation as they descend over the far ridge.
function flock(g:Pixels,t:number){
  const lead=320-(t*34+216)%408
  for(let i=0;i<5;i++){
    const rank=Math.ceil(i/2),side=i%2?1:-1
    const x=lead+rank*17+Math.sin(t*2+i)*2
    if(x>320)continue
    const y=62+rank*side*4.7+Math.sin(t*1.6+i)*1.6-98*smooth((x-227)/90)
    const beat=Math.sin(t*(12+i*.48)+i*1.3)
    const col=flockInk[rank]
    g.span(x-2,x+1,y,col)
    g.put(x,y+1,col)
    for(const s of [-1,1]){
      const elbow=p(x+s*2.6,y-1.5+beat)
      g.line(p(x,y),elbow,col)
      g.line(elbow,p(x+s*5,y-1+beat*2.8),col)
    }
  }
}

// A three-quarter view from above. The wrists lead the tips through each
// stroke, then lock into a glide as the eagle crosses the snowfield.
function eagle(g:Pixels,t:number){
  const progress=(t+2.4)%12
  const x=347-progress*43
  if(x< -40)return
  const approach=smooth((322-x)/74),rise=smooth((216-x)/73)
  const y=-45+approach*184-rise*57+Math.sin(t*2.4)*2
  const scale=.53+approach*.62-rise*.34
  const bank=.21+.23*Math.sin(t*1.68+.6)
  const amplitude=.12+.88*smooth((Math.sin(t*2.4-1.9)+.5)/1.4)
  const phase=t*tau*2.12
  const at=(u:number,v:number)=>p(x+u*scale,y+v*scale)
  if(x>151&&x<298){
    const opacity=.23*Math.sin(Math.PI*(x-151)/147)
    g.filterOval(x+10,171,26,4,(col,a,b)=>tint(col,ink,
      opacity*clamp(1-Math.hypot((a-x-10)/26,(b-171)/4))))
  }

  function wing(side:number){
    const feather=(d:number,h:number)=>{
      const lift=amplitude*Math.cos(phase-d*.047)
      const sweep=side*d*(1-.09*lift*lift)
      return at(sweep+h*.52,sweep*bank-h*.84-d*(.16+.46*lift))
    }
    const edge=(d:number,h:number)=>feather(d,h+2.9)
    const outline=[feather(0,-4),feather(8,-2),feather(15,-4),feather(20,-4),
      feather(22,1),feather(18,5),feather(11,7),feather(2,5)]
    g.poly(outline,ink)
    for(let i=0;i<6;i++){
      const root=feather(15,i*1.65-2.5)
      const tip=feather(26+2*Math.sin(i*.83)-i*.99,i*2.6-4)
      g.line(root,tip,ink,2)
      g.line(root,tip,plumage[1])
    }
    g.poly([feather(1,-3),feather(8,-1),feather(16,-3),feather(20,-3),edge(17,0),
      edge(11,3),edge(2,1)],plumage[2])
    for(let d=5;d<=16;d+=2){
      const a=feather(d,0),b=edge(d+1,2-(d-7)*.14)
      g.line(a,b,plumage[d%4===1?1:3])
    }
    g.poly([feather(1,-3),feather(9,-1),feather(18,-3),feather(14,0),edge(8,0),
      feather(0,2)],plumage[4])
    g.line(feather(9,-1),feather(17,-3),plumage[5])
    g.line(feather(2,-3),feather(8,-1),plumage[5])
  }

  wing(-1)
  // White, fanned tail and a russet mantle.
  g.poly([at(1,-3),at(5,-13),at(13,-8),at(6,0)],ink)
  g.poly([at(2,-4),at(6,-11),at(11,-8),at(6,-1)],white[2])
  g.line(at(6,-4),at(9,-9),white[0])
  g.line(at(-4,2),at(4,-4),ink,9)
  g.line(at(-4,1),at(4,-4),plumage[2],7)
  g.line(at(-3,0),at(3,-4),plumage[4],4)
  wing(1)
  // White head, black eye and hooked yellow beak facing left.
  const head=at(-5,3)
  g.oval(head.x,head.y,5*scale,4.7*scale,ink)
  g.oval(head.x,head.y,4.1*scale,3.9*scale,white[1])
  g.poly([at(-9,3),at(-7,0),at(-2,0),at(0,3),at(-3,2),at(-1,5),at(-6,4)],white[2])
  g.line(at(-8,2),at(-6,3),ink)
  g.poly([at(-9,3),at(-6,5),at(-11,7),at(-12,5)],ink)
  g.line(at(-8,4),at(-11,5),gold[1],2)
  g.line(at(-11,5),at(-11,7),gold[0])
  g.line(at(-8,4),at(-10,4),gold[2])
}

export function summitBirds(g:Pixels,tick:number){
  const t=tick/120
  flock(g,t)
  eagle(g,t)
}
