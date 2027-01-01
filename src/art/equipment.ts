import { COURT, HZ } from '../preset.ts'
import { dome } from './dome.ts'
import type { Court } from '../courts.ts'
import type { Player } from '../shared.ts'
import { CX, CY, SX, SY, SZ, depth, world } from './projection.ts'
import { Pixels, c, colors, lerp, random, clamp, mix, tint, point, tau } from './pixels.ts'
import type { Color, Pt } from './pixels.ts'

const ink=c('0c1426')
const pad=colors('101b33 10294a 174062 205e82 2d80a0 58a3ae 98c3bd')
const steel=colors('101a2b 293951 50637b 738698 9cb4be d0dfd5 f9f6d7')
const pine=colors('061c1b 082522 0b2f28 0f382f 133e32 19493b 255444 376952')
const berry=colors('2d102c 70173b b42b56 dc3770 fa6291 f895ae fff1ee')
const purple=colors('180d2d 301657 553190 7544ba 9862d8 d69dff fff3ff')
const cyan=colors('0c233e 064468 147388 29b5c7 4adfed 9ff6fb effeff')
const cloth=colors('101827 162030 192334 1d2838 222d3d 283445 333f4c 45535d')
const red=colors('671d2b a62431 d32d35 fb453a ff7a51 ffaf69 fff0b3')
const gold=colors('88342d b75822 e9921b ffc229 ffe15b fff599 fffad4')
const orange=colors('8e2d23 c64821 e96620 ff8224 ffa346 ffcc70 fff3b4')
// Each set shares the original post geometry and anchor points. The towels
// frame the same opening on every court, with dark cloth behind for contrast.
const blue=colors('091737 10337a 1d54a4 267cd3 489df5 8dd4ff eefbff')
const teal=colors('072231 09514d 067674 169993 49d0b5 75ebd0 e0ffcf')
const green=colors('061e21 0c3e39 1c6753 2b815e 51ab73 94d987 e2fdb1')
const rust=colors('221726 592f27 844325 a45928 db8034 efb965 ffdf90')
const lime=colors('163325 376321 6a9d29 9cd534 c8f060 e1fa96 fbffd6')
const graphite=colors('0b1326 222737 303846 49505e 717986 a9b0b8 dfe0ce')
// Enamel on the climbing frame, with blue uprights and seafoam hoops.
const mint=colors('0b2932 095557 168984 34bca9 6edde0 a1ffe7 d2ffef')
const lake=colors('08203b 0c4771 166e9f 299ecc 53c4e8 8ce4f6 c3f5ff')
const indigo=colors('111537 1c255d 303f96 475ac3 647be0 9dafff e5e6ff')
const frames={
  titans:{rim:green,rails:[steel,green],wraps:[gold,blue,gold],back:green},
  graveyard:{rim:purple,rails:[graphite,purple],wraps:[lime,teal,lime],back:purple},
  alley:{rim:berry,rails:[cyan,berry],wraps:[gold,orange,gold],back:purple},
  sharks:{rim:cyan,rails:[steel,teal],wraps:[orange,gold,gold],back:teal},
  farm:{rim:berry,rails:[red,green],wraps:[gold,red,gold],back:berry},
  junkyard:{rim:orange,rails:[graphite,gold],wraps:[orange,gold,gold],back:graphite},
  school:{rim:indigo,rails:[indigo,orange],wraps:[gold,orange,gold],back:indigo},
  winterdome:{rim:cyan,rails:[gold,blue],wraps:[gold,cyan,gold],back:indigo},
  hills:{rim:teal,rails:[orange,teal],wraps:[teal,orange,gold],back:teal},
  mice:{rim:blue,rails:[blue,red],wraps:[graphite,graphite,steel],back:graphite},
  bdt:{rim:steel,rails:[mint,lake],wraps:[blue,blue,teal],back:blue},
  cutters:{rim:graphite,rails:[mint,lake],wraps:[green,green,steel],back:green},
  sewer:{rim:teal,rails:[pad,rust],wraps:[orange,rust,lime],back:null},
  river:{rim:teal,rails:[teal,steel],wraps:[gold,orange,gold],back:teal},
  vatos:{rim:red,rails:[graphite,steel],wraps:[teal,red,steel],back:graphite},
  mill:{rim:green,rails:[rust,steel],wraps:[lime,gold,gold],back:green},
  christmas:{rim:red,rails:[green,red],wraps:[red,green,gold],back:green},
}
const radial=(r:number,a:number)=>point(CX+Math.cos(a)*SX*r,CY+Math.sin(a)*SY*r)
const rx=COURT.black*SX,ry=COURT.black*SY

/** A worn, screened-on D. The emblem sits on the fabric and deforms with it. */
function insignia(g:Pixels,fabric:Color[]) {
  const logo=new Pixels(122,50)
  const p=(x:number,y:number)=>point(x+10-y*.37,y)
  const outer=[p(38,4),p(84,4),p(100,10),p(107,16),p(107,31),p(99,38),p(85,44),p(38,44)]
  const inner=[p(59,13),p(79,13),p(87,17),p(87,29),p(79,34),p(59,34)]
  logo.poly(outer,fabric[6]);logo.poly(inner,0)
  logo.poly([p(44,9),p(43,37),p(50,26),p(56,9)],fabric[5])
  for(let j=0;j<3;j++){
    const y=10+j*8
    logo.poly([p(3+j*8,y),p(31,y),p(31,y+5),p(10+j*8,y+5)],fabric[6])
  }
  const rnd=random(550)
  for(let y=0;y<logo.h;y++)for(let x=0;x<logo.w;x++) {
    const color=logo.a[y*logo.w+x]
    if(!color||rnd()<.11)continue
    g.put(CX+x-57,CY+y-24,rnd()<.16?fabric[5]:color)
  }
}

function mat(g:Pixels,fabric:Color[]) {
  const rnd=random(76591)
  for(let y=Math.floor(CY-ry);y<=CY+ry;y++)for(let x=Math.floor(CX-rx);x<=CX+rx;x++){
    const u=(x-CX)/rx,v=(y-CY)/ry,r=Math.hypot(u,v)
    if(r>1)continue
    const sheen=.31*Math.sin(x*.04+y*.064)+.24*Math.sin(y*.07-x*.03)
    const edge=clamp((r-.81)*5)
    const weave=(x+y)%2?.17:-.17
    const value=3.9-1.29*r-.42*v+sheen+weave-1.55*edge+rnd()*.97
    g.put(x,y,fabric[clamp(value|0,0,5)])
  }
  // Small scuffs run across the weave, outside the printed mark too.
  for(let j=0;j<180;j++){
    const a=rnd()*tau,r=rnd()**.5*COURT.black*.88,p=radial(r,a)
    const col=fabric[2+(rnd()*3|0)]
    const len=1+rnd()*8
    g.line(p,point(p.x+len,p.y-len*.28),col)
  }
  insignia(g,fabric)
  g.arc(CX,CY,rx-4,ry-3,fabric[1],2)
  g.arc(CX,CY,rx-6,ry-4,fabric[5])
  for(let j=0;j<180;j++){
    const a=j*tau/180
    g.line(radial(COURT.black-.14,a),radial(COURT.black-.14,a+.015),j%3?fabric[6]:fabric[5])
  }
}

/** The dark recess behind the springs is what keeps the individual coils legible. */
function trampoline(g:Pixels,pad:Color[],fabric:Color[]) {
  const ring=COURT.ring,springs=COURT.springs
  const rand=random(440)
  g.filterOval(CX+4,CY+6,ring*SX+4,ring*SY+2,col=>tint(col,ink,.53))
  g.oval(CX,CY+3,ring*SX+3,ring*SY+2,ink)
  g.oval(CX,CY,ring*SX+2,ring*SY+1,pad[2])
  g.oval(CX,CY-1,ring*SX+1,ring*SY+1,pad[4])
  g.arc(CX,CY-1,ring*SX,ring*SY,pad[6],1,Math.PI*.99,Math.PI*1.96)
  g.arc(CX,CY,ring*SX,ring*SY,pad[1],1,.03,Math.PI)
  g.arc(CX,CY-1,(ring-.12)*SX,(ring-.12)*SY,pad[5],2)
  g.oval(CX,CY,(springs-.1)*SX,(springs-.1)*SY,pad[1])
  g.oval(CX,CY+1,(springs-.14)*SX,(springs-.14)*SY,ink)
  for(let i=0;i<20;i++) {
    const t=i*tau/20
    g.line(radial(ring,t),radial(springs-.09,t),pad[1],2)
    g.line(radial(ring,t+.018),radial(springs-.08,t+.018),pad[6])
  }
  for(let i=0;i<120;i++) {
    const t=rand()*tau,r=ring-.05-rand()*.2
    g.line(radial(r,t),radial(r,t+rand()*.05),pad[rand()>.62?3:4])
  }
  for(let i=0;i<108;i++) {
    const t=i*tau/108
    const r0=COURT.black-.015,r1=springs-.11
    const a=radial(r0,t),b=radial(r1,t)
    g.line(a,b,steel[2],3);g.line(a,b,steel[5])
    for(let j=0;j<4;j++) {
      const r=mix(r0,r1,(j+.65)/4)
      g.line(radial(r-.02,t-.011),radial(r+.03,t+.011),steel[j%2?4:3],2)
      g.line(radial(r-.02,t-.011),radial(r,t),steel[j%2?5:6])
    }
    g.put(a.x,a.y,steel[4])
  }
  mat(g,fabric)
  // Leave the goal-facing rim bare between the regular pad seams.
  for(let i=0;i<3;i++){
    const angle=Math.atan2(COURT.sin,COURT.cos)+i*Math.PI/2
    const stripe=(a:number,b:number,col:Color)=>g.poly([radial(springs-.12,a),radial(ring,a),radial(ring,b),radial(springs-.12,b)],col)
    stripe(angle-.055,angle+.055,ink)
    stripe(angle-.041,angle+.041,steel[5])
    stripe(angle-.005,angle+.005,pad[3])
  }
}

function pole(g:Pixels,a:Pt,b:Pt,near:boolean,paint:Color[]) {
  const vertical=Math.abs(b.y-a.y)>Math.abs(b.x-a.x)
  const lit=(p:Pt)=>point(p.x-(vertical?1:0),p.y-(vertical?0:1))
  g.line(a,b,paint[0],near?5:3)
  g.line(a,b,paint[near?3:2],near?3:1)
  g.line(lit(a),lit(b),paint[near?4:3])
  if(near){
    g.line(lerp(lit(a),lit(b),.12),lerp(lit(a),lit(b),.77),paint[5])
    g.line(lerp(a,b,.01),lerp(a,b,.09),paint[2],2)
    g.line(lerp(a,b,.9),lerp(a,b,.99),paint[2],2)
  }
}

// Black molded caps and a recessed silver bolt at each tube connection.
function cap(g:Pixels,p:Pt,r:number) {
  const {x,y}=p
  g.oval(x,y+1,r,r-1,ink)
  g.oval(x,y-1,r-1,r-2,graphite[3])
  g.oval(x,y,r-1,r-2,graphite[1])
  if(r>3){
    g.rect(x-1,y-1,3,3,steel[3])
    g.rect(x-1,y-1,2,2,steel[5])
  }
  g.put(x,y,steel[6])
}

// The left towel is almost edge-on. The wider one folds over the diagonal
// tube, then falls vertically behind the lower row of poles.
function hangingTowels(g:Pixels,left:Color[],right:Color[]){
  const {l,r,low}=dome.opening
  const corner=point(low.x-7,low.y+38),join=point(low.x+3,low.y+43)
  const side=point(l.x-7,l.y+6)
  g.poly([l,side,corner,join,low],left[1])
  g.line(side,corner,ink,2)
  g.line(corner,join,ink,2)
  g.line(point(side.x+1,side.y),point(corner.x+1,corner.y-2),left[4])
  g.line(lerp(side,l,.43),lerp(corner,join,.45),left[3],2)
  g.line(lerp(side,corner,.96),lerp(low,join,.93),left[4])

  // The uneven, stitched hem follows the folds of the fabric.
  const hem=(u:number)=>point(mix(low.x-1,r.x-6,u),
    low.y+43+u*9+1.1*Math.sin(15*u)+.55*Math.sin(37*u))
  const at=(u:number,v:number)=>lerp(lerp(low,r,u),hem(u),v)
  const width=Math.ceil(r.x-low.x)
  for(let j=0;j<width;j++){
    const u=j/width,next=(j+1)/width
    const fold=.72*Math.cos(u*25)+.38*Math.cos(u*52+.6)
    const tone=clamp(Math.round(3.1+fold+.5*Math.sin(u*5)),2,4)
    const base=tint(right[tone],right[3],.54)
    const a=at(u,0),b=hem(u),end=hem(next)
    g.poly([a,at(next,0),end,b],base)
    // A faint staggered weave picks up light across the hanging folds.
    const thread=tint(base,right[5],.16)
    for(let y=Math.ceil(a.y)+3+j%2;y<b.y-5;y+=3)
      g.put(mix(a.x,b.x,(y-a.y)/(b.y-a.y)),y,thread)
    g.line(b,end,ink,2)
    g.line(point(b.x,b.y-2),point(end.x,end.y-2),right[2])
    if(j%3)g.put(b.x,b.y-3,right[4])
  }
  g.line(low,hem(0),right[1],2)
  g.line(r,hem(1),ink,2)
  g.line(at(.97,.17),at(.97,.98),right[4])
  // A turned-back corner and a few tension lines gather at the high tie.
  g.poly([low,r,at(.68,.35),at(.26,.34)],right[2])
  g.poly([low,r,at(.68,.29),at(.26,.31)],right[4])
  g.poly([low,at(.87,.08),at(.33,.23)],right[3])
  g.line(at(.12,.15),at(.81,.12),right[5])
  g.line(at(.26,.32),at(.68,.30),right[3])
  g.line(at(.68,.3),r,right[5])
  g.poly([r,at(.82,.57),at(.71,.59)],right[2])
  g.line(lerp(r,at(.7,.59),.26),at(.7,.59),right[4])
}

const front=dome.rails.filter(({a,b})=>{
  const {l,r,low}=dome.opening,{belt}=dome
  return a===l && b===belt[9] || a===r && b===belt[1] ||
    a===low && b===belt[1] || a===belt[9] && b===low
})
const nearRails=dome.rails.filter(e=>e.depth>=.6&&!e.wrapped&&!front.includes(e))
const nearHubs=[...dome.feet,...dome.belt].filter(h=>h.depth>=.5&&h!==dome.opening.low)

// Cast the actual truss onto the ground, including the open triangles
// between feet. The ground texture and venue lighting show through.
export function paintDome(g:Pixels,court:Court) {
  const {origin:p,radius,feet,belt,crown,top,rails:edges}=dome
  const {l,r,low}=dome.opening
  const {rails,back}=frames[court]
  const shade=c('121930')
  g.filterOval(p.x,p.y,radius.x,radius.y,(col,x,y)=>{
    const d=((x-p.x)/radius.x)**2+((y-p.y)/radius.y)**2
    return tint(col,shade,.30*clamp((1-d)*2.4))
  })
  const shadows=new Pixels(g.w,g.h)
  for(const {a,b,wrapped} of edges)shadows.line(a.shadow,b.shadow,1,wrapped?5:2)
  for(let y=p.y-radius.y;y<=p.y+radius.y+3;y++){
    for(let x=p.x-radius.x-2;x<g.w;x++){
      const i=y*g.w+x
      if(shadows.a[i])g.a[i]=tint(g.a[i],ink,.32)
    }
  }
  for(const foot of feet){
    const {x,y}=foot
    g.filterOval(x,y,10,4,(col,u,v)=>tint(col,ink,.74*clamp(1-((u-x)/10)**2-((v-y)/4)**2)))
  }
  // Dim the far tubes and draw them before the near tubes.
  // This keeps the overlapping triangles legible against the lawn.
  const far=rails.map(palette=>palette.map(col=>tint(col,shade,.28)))
  const hubs=[...feet,...belt,...crown,top]
  // Keep the rear metalwork behind the fabric, even on open-backed goals.
  for(const near of [false,true]){
    for(const edge of edges){
      const {a,b,depth,hoop}=edge
      if(edge.wrapped||front.includes(edge)||nearRails.includes(edge)||(depth>=0)!==near)continue
      const palette=(near?rails:far)[hoop||a===top?0:rails.length-1]
      pole(g,a,b,near,palette)
    }
  }
  // Draw all of the fasteners after the struts so the joints on
  // the silhouette stay visible even at a shallow viewing angle.
  for(const node of hubs){
    if(node!==l&&node!==r&&node!==low&&!nearHubs.includes(node))cap(g,node,node.depth<-.42?3:4)
  }
  if(back){
    const high=lerp(l,r,.5)
    g.poly([l,r,low],back[0])
    for(let j=0;j<91;j++){
      const along=j/90, start=lerp(l,r,along)
      const end=lerp(start,low,.88+.06*Math.cos(j*.28))
      const tone=1+Math.floor(1.45+.8*Math.cos(j*.52)+.42*Math.cos(j*1.3))
      g.line(start,end,tint(back[tone],ink,.42))
    }
    g.line(lerp(high,low,.2),low,back[1])
  }
  drawDomeFront(g,court)
}

// A ball dropping inside the cage passes behind the hanging fabric and
// front supports. Leave the opening itself clear until the wraps go on.
export function drawDomeFront(g:Pixels,court:Court){
  const {belt}=dome
  const {rails,wraps}=frames[court]
  hangingTowels(g,wraps[0],wraps[1])
  for(const {a,b,hoop} of nearRails)pole(g,a,b,true,rails[hoop?0:rails.length-1])
  for(const node of nearHubs)cap(g,node,4)
  for(const {a,b,hoop} of front)pole(g,a,b,true,rails[hoop?0:rails.length-1])
  for(const node of [belt[9],belt[1]])cap(g,node,4)
}

function wrap(g:Pixels,a:Pt,b:Pt,color:Color[]) {
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
  const side=dy>dx?-1:1,nx=side*dy/len,ny=-side*dx/len
  const q=(t:number,s:number)=>point(a.x+t*dx+nx*s,a.y+t*dy+ny*s)
  g.line(a,b,ink,9)
  g.line(a,b,color[0],7)
  for(let j=-2;j<=3;j++){
    const col=color[j+3]
    g.line(q(.03,j),q(.97,j),col,2)
  }
  // Thick folds, a narrow contrast hem, and frayed stitching.
  const count=Math.floor(len/12)
  for(let i=1;i<count;i++){
    const t=i/count
    g.line(q(t-.02,3),q(t+.04,-2),color[2])
    g.line(q(t,3),q(t+.03,1),color[5])
  }
  for(const t of [.07,.86]){
    g.line(q(t,-2),q(t+.03,3),color[0],2)
    g.line(q(t+.035,-2),q(t+.065,3),color[6],2)
  }
}

function tassel(g:Pixels,a:Pt,color:Color[],wave:number,dir:number){
  // Hang inside the folds. The right support leans farther into the fabric.
  const knot=point(a.x-(dir>0?7:2),a.y+5)
  const end=point(a.x-(dir>0?14:5)-wave,a.y+15+wave)
  g.line(knot,end,ink,4);g.line(knot,end,color[2],2)
  g.line(point(knot.x-1,knot.y),point(end.x-1,end.y),color[5])
}

export function drawTowels(g:Pixels,tick:number,shake=0,court:Court='mice') {
  const [left,right,top]=frames[court].wraps
  const {l:a,r:b,low:tip}=dome.opening
  const wave=Math.sin(tick*.04)+shake*Math.sin(tick*.64)*1.8
  wrap(g,a,tip,left);wrap(g,tip,b,right);wrap(g,a,b,top)
  tassel(g,a,left,wave,-1);tassel(g,b,right,-wave,1)
  // Exposed mounting bolts sit on top of the wraps when they flutter.
  for(const tie of [a,b,tip])cap(g,tie,5)
}

export function paintEquipment(g:Pixels,court:Court='mice') {
  paintDome(g,court);trampoline(g,frames[court].rim,court==='titans'?pine:cloth)
}

// Leave the double stitched edge and steel spring tips fixed.
const matRadius2=(COURT.black-.3)**2
const folds=[0.23,.6,1.18,1.35,2.11,2.62,2.93,3.68,4.15,4.5,5.1,5.49,5.86]
  .map((a,i)=>({dx:Math.cos(a)*SX,dy:Math.sin(a)*SY,start:.79+i%4*.1,length:.47+(i*3)%7*.14}))
const recoilTicks=28
const clothLight=c('8197b2'),pineLight=c('76afa2'),clothShadow=c('020816')

/** Use the actual stroke for the three-foot depression in matHeight. Once the
 * shoes leave, the centre recoils and a ridge runs out from the launch point.
 * Nothing is integrated frame-to-frame, including in slow motion or replay. */
export function compressMat(g:Pixels,base:Pixels,player:Player,tick:number,court:Court='mice') {
  const loaded=player.grounded,age=tick-player.launchTick
  if(!player.active||(loaded?!player.compress:age<=0||age>=recoilTicks))return
  const [left,right]=loaded?player.feet:player.launch
  const x0=loaded?player.p.x:(left.x+right.x)*.5
  const y0=loaded?player.p.y:(left.y+right.y)*.5
  if(x0*x0+y0*y0>COURT.springs**2)return
  const p=world(x0,y0)
  const dip=loaded?clamp(-player.p.z,0,.68)*SZ:0
  if(loaded&&dip===0)return
  // Undo only vertical gravity to recover the speed at push-off. A pumped
  // bounce and a stolen bounce therefore leave different wakes.
  const speed=player.v.z+age*COURT.gravity/HZ
  const recoil=loaded?0:clamp(speed/COURT.launch,0,1.5)*clamp(age/3)*(1-age/recoilTicks)**2
  if(!loaded&&recoil<.018)return // below one visible shade step
  const lift=loaded?0:-4.2*Math.sin(age*.37)*recoil
  const front=.39+age*.121
  const radius=loaded?3:Math.max(1.9,front+.62)
  const light=court==='titans'?pineLight:clothLight
  const dx=(right.x-left.x)*.5,dy=(right.y-left.y)*.5
  const footX=dx*COURT.cos+dy*COURT.sin,footY=depth(dx,dy)
  const axis=footY+.28*footX
  const outside=(x:number,y:number)=>((x-CX)/SX)**2+((y-CY)/SY)**2>=matRadius2
  g.filterOval(p.x,p.y,radius*SX,radius*SY,(col,x,y)=>{
    // Taper to a fixed hem. A stroke on the rim cannot pull a spring
    // into the mat or paint the floor beyond the trampoline.
    const edge=matRadius2-((x-CX)/SX)**2-((y-CY)/SY)**2
    if(edge<=0)return col
    const flex=Math.min(1,edge/COURT.black)
    const u=(x-p.x)/SX,v=(y-p.y)/SY
    let warp:number,shade:number
    if(loaded){
      const bowl=Math.max(0,1-(u*u+v*v)/9)
      // Solve the cloth position back toward the uncompressed weave.
      const z=v-bowl*bowl*dip*flex/SY
      const tension=Math.max(0,1-(u*u+z*z)/9)
      // A pair of softer dimples follows the recorded sole line, even if
      // the jumper turns while the feet are still planted.
      const l=Math.max(0,1-((u+footX)**2+(z+footY)**2)/.44)
      const r=Math.max(0,1-((u-footX)**2+(z-footY)**2)/.44)
      warp=dip*(tension*tension+.05*(l*l+r*r))
      const slope=z+.28*u
      shade=dip*(slope*tension*.035+(.18*slope-.022)*(l+r)+.18*axis*(l-r))
    }else{
      const r2=u*u+v*v,r=Math.sqrt(r2)
      const centre=Math.max(0,1-r2/3.61)
      const crest=(r-front)/.62,trough=crest+.97
      const up=Math.max(0,1-crest*crest),down=Math.max(0,1-trough*trough)
      if(centre+up+down===0)return col
      warp=lift*centre*centre+recoil*(down*down*1.4-up*up*2.9)
      const normal=(v+.28*u)/Math.max(.35,r)
      shade=lift*centre*(v+.28*u)*.088+recoil*(.13*up*up-.58*normal*(crest*up-.54*trough*down))
    }
    warp*=flex
    const sx=Math.round(x+u*warp*.23),sy=Math.round(y-warp)
    const source=(sx===x&&sy===y)||outside(sx,sy)?col:base.a[sy*g.w+sx]
    const value=shade*flex
    if(Math.abs(value)<.008)return source
    return value<0?tint(source,clothShadow,Math.min(.69,-value*1.73)):tint(source,light,Math.min(.41,value))
  })
  // Broken, tapered folds in the taut fabric pick up the raking light.
  const pull=Math.min(1,(dip+Math.abs(lift))*.11)
  if(pull<.14)return
  for(const f of folds){
    const span=f.length*pull
    const vertical=Math.abs(f.dy)>Math.abs(f.dx)
    const ox=vertical?1:0,oy=vertical?0:1
    const step=1/Math.max(Math.abs(f.dx),Math.abs(f.dy))
    for(let i=0;i<span;i+=step){
      const dist=f.start+i,z=(dip+lift)*(1-dist*dist/9)**2
      const x=Math.round(p.x+f.dx*dist),y=Math.round(p.y+f.dy*dist+z)
      if(outside(x,y)||outside(x-ox,y-oy))continue
      const amount=pull*(1-i/span)
      const j=y*g.w+x,k=j-ox-oy*g.w
      g.a[j]=tint(g.a[j],clothShadow,.53*amount)
      g.a[k]=tint(g.a[k],light,.29*amount)
    }
  }
}
