import { COURT, PRESET } from '../preset.ts'
import { appearance, tallHead } from './appearance.ts'
import { markerIndex, seatColors } from './seats.ts'
import { courtWalls, sweepWalls } from '../physics/walls.ts'
import { feetAt, goalBars, matHeight, predictPlayer, projectBall, timeToLand } from '../physics/index.ts'
import type { Feet, Player, SceneOptions, Snapshot } from '../shared.ts'
import { vec } from '../shared.ts'
import { Pixels, c, colors, point, clamp, lerp, mix, tint, tau } from './pixels.ts'
import type { Color, Pt } from './pixels.ts'
import { CX, CY, SX, SY, SZ, world, projectWorld, shotPoint, shotShadow, type goalDrop } from './projection.ts'

type Drop=ReturnType<typeof goalDrop>

const dark=c('080e21'),shadow=c('030919'),white=c('fff8d8')
const amber=c('ffcd39'),blue=c('60edff'),mint=c('80facc'),cream=c('fff9dd')
const seatInks=seatColors.map(hex=>c(hex.slice(1)))
const silver=colors('606781 8c99b0 c0cad6 e4e4dc fbf9e8 fffffd')
const navy=colors('0c1529 0d1a33 182746 24375a 344e6a 617488')

function dotted(g:Pixels,a:Pt,b:Pt,ink:Color,width=1) {
  const count=Math.max(1,Math.floor(Math.hypot(b.x-a.x,b.y-a.y)/9))
  for(let i=0;i<count;i++){
    const p=lerp(a,b,i/count),q=lerp(a,b,(i+.54)/count)
    g.line(p,q,ink,width)
  }
}

function forwardLine(g:Pixels,s:Snapshot){
  const id=s.linePlayer===undefined?s.ball.holder??s.controlled[s.possession]:s.linePlayer
  if(id==null)return
  const p=s.players[id]
  if(!p?.active)return
  let y=s.lines[id]
  const pending=y==null && s.linePending
  if(pending){
    // An airborne reception has no binding line yet. Pale dots predict
    // the next plant without changing the live call or the replay record.
    const at=predictPlayer(p,timeToLand(p))
    const feet=feetAt({p:at,face:p.face,grounded:true})
    y=Math.max(feet[0].y,feet[1].y)
  }
  if(y==null)return
  // Carry the dashes onto the springs. Even a tangent or an outside
  // landing gets a short marker at its measured depth, never a clamped y.
  const x=Math.sqrt(Math.max(2.25,COURT.springs**2-y*y))
  const a=world(-x,y),b=world(x,y)
  if(pending){
    const count=Math.max(1,Math.floor(Math.hypot(b.x-a.x,b.y-a.y)/8))
    for(let i=0;i<=count;i++){
      const pt=lerp(a,b,i/count)
      g.oval(pt.x,pt.y,2,2,dark)
      g.oval(pt.x,pt.y,1,1,cream)
    }
  }else{
    dotted(g,a,b,dark,4)
    dotted(g,a,b,p.team===0?amber:blue,2)
  }
}

/** Take off on the mat behind the amber dashes, land on the grass beyond
 * the mint arc. Only a few pixels are lit so the ball stays conspicuous. */
function freeThrow(g:Pixels) {
  const y=-COURT.black*PRESET.ftRearRatio
  const x=Math.sqrt(COURT.springs**2-y*y)
  dotted(g,world(-x,y),world(x,y),amber,2)
  const start=Math.atan2(COURT.sin,COURT.cos)
  const r=COURT.ring+.33
  for(let i=0;i<32;i++){
    const a=start+Math.PI*i/32
    g.arc(CX,CY,r*SX,r*SY,dark,3,a,a+.056)
    g.arc(CX,CY,r*SX,r*SY,mint,1,a,a+.056)
  }
  for(const x of [-2.7,0,2.7]){
    const tip=world(x,-8.19)
    for(const side of [-1,1]){
      const end=world(x+side*.32,-7.85)
      g.line(tip,end,dark,5);g.line(tip,end,mint,3)
    }
  }
}

function shadowAt(g:Pixels,p:Pt,r:number,h:number,t:number) {
  g.filterOval(p.x,p.y,r,h,v=>tint(v,shadow,t))
}

function marker(g:Pixels,p:Pt,col:Color,active:boolean,ready=false) {
  if(active) {
    g.arc(p.x,p.y,21,8,dark,4)
    g.arc(p.x,p.y,21,8,col,2)
    g.arc(p.x,p.y,21,8,white,1,3.5,4.7)
    const tip=point(p.x,p.y+10)
    g.poly([point(p.x-7,p.y+19),point(p.x+7,p.y+19),tip],dark)
    g.poly([point(p.x-5,p.y+18),point(p.x+5,p.y+18),point(p.x,p.y+12)],col)
  }else{
    for(const t of [-.61,Math.PI-.61]){
      g.arc(p.x,p.y,22,9,dark,ready?4:3,t,t+1.22)
      g.arc(p.x,p.y,22,9,col,ready?2:1,t,t+1.22)
    }
  }
}

/** Keep the two recorded soles at the takeoff location even after a
 * player lands. The heel and toe are separate to keep the tread legible
 * against both the bright springs and the black mat. */
function prints(g:Pixels,feet:Feet,age:number) {
  const [l,r]=feet
  const v=world(l.y-r.y,r.x-l.x)
  const size=Math.hypot(v.x-CX,v.y-CY)||1
  const x=(v.x-CX)/size,y=(v.y-CY)/size
  const fade=clamp((age-53)/32)
  for(const foot of feet){
    if(foot.surface==='air')continue
    const at=projectWorld(foot)
    const q=(u:number,w=0)=>point(at.x+x*u-y*w,at.y+y*u+x*w)
    const color=foot.surface==='mat'?mint:foot.surface==='springs'?blue:amber
    const ink=tint(color,dark,fade*.85)
    g.line(q(-6),q(5),dark,7)
    g.line(q(-5),q(-3),ink,4)
    g.line(q(0),q(4),ink,5)
    g.line(q(5,-1),q(5,1),ink)
    if(color===amber)g.line(q(2,-2),q(2,2),dark)
  }
}

function edgeRecovery(g:Pixels,s:Snapshot){
  for(let i=s.contacts.length-1;i>=0;i--){
    const hit=s.contacts[i],age=s.tick-hit.tick
    if(age>85)break
    if(age<0||hit.player==null)continue
    const feet=hit.feet?.some(f=>f.surface!=='air')?hit.feet:hit.launch
    if(!feet)continue
    const recovery=hit.kind==='catch'||hit.action==='bobble'||hit.action==='explosion'
    if(hit.action==='save'||(recovery&&feet.every(f=>f.surface==='ground'))){
      prints(g,feet,age)
      break
    }
  }
}

/** First surface crossing of this free flight. Recompute after any contact. */
export function landingSpot(s:Snapshot) {
  const b=s.ball
  if(b.holder!=null || (s.phase!=='play'&&s.phase!=='opening'&&s.phase!=='freeThrow'))return
  const time=(z:number)=>(b.v.z+Math.sqrt(b.v.z**2+2*COURT.gravity*Math.max(0,b.p.z-COURT.ball-z)))/COURT.gravity
  let t=time(0)
  if(t<.07 || t>1.45)return
  let p=projectBall(b,t)
  const z=matHeight(s.players,p.x,p.y)
  if(z){ t=time(z);p=projectBall(b,t) }
  if(p.y>=COURT.goalY || Math.hypot(p.x,p.y)>10.6)return
  // A ricochet changes the landing point. Wait for the collision before
  // drawing the next flight instead of pointing through the fence.
  if(sweepWalls(s.court??'mice',b.p,p,.5*COURT.gravity*t*t))return
  return {p:vec(p.x,p.y,z),t}
}

function landingCue(g:Pixels,s:Snapshot,from:Pt){
  const spot=landingSpot(s)
  if(!spot)return
  const at=projectWorld(spot.p),r=9+10*clamp(spot.t)
  const d=Math.hypot(at.x-from.x,at.y-from.y)
  if(d>48)for(const f of [.42,.61,.8]){
    const q=lerp(from,at,f)
    g.oval(q.x,q.y,2,1,dark);g.oval(q.x,q.y,1,1,mint)
  }
  for(let i=0;i<4;i++){
    const angle=i*tau/4
    g.arc(at.x,at.y,r,r*.46,dark,4,angle-.53,angle+.53)
    g.arc(at.x,at.y,r,r*.46,mint,2,angle-.53,angle+.53)
  }
  g.oval(at.x,at.y,3,2,dark);g.oval(at.x,at.y,2,1,cream)
}

// Past a fence the ball can still be visible above its lip, but its
// shadow belongs on the far side. The camera looks down each pixel column.
function wallLip(s:Snapshot,ground:Pt){
  if(s.ball.holder!=null || Math.hypot(s.ball.p.x,s.ball.p.y)<=COURT.ring)return Infinity
  let lip=Infinity
  for(const panel of courtWalls[s.court??'mice']){
    const a=projectWorld(panel.a),b=projectWorld(panel.b)
    const t=(ground.x-a.x)/(b.x-a.x)
    if(t<0||t>1||!Number.isFinite(t))continue
    const base=a.y+t*(b.y-a.y),top=base-mix(panel.topA.z,panel.topB.z,t)*SZ
    if(ground.y<base && ground.y>=top-9)lip=Math.min(lip,top)
  }
  return lip
}

export function drawSurfaceCues(g:Pixels,s:Snapshot,options:SceneOptions,players:Player[],drop?:Drop) {
  if(options.training&&(s.phase==='opening'||s.phase==='freeThrow'))freeThrow(g)
  if(options.training)forwardLine(g,s)
  for(const p of players){
    const seat=markerIndex(s,p.id),color=s.seats?seatInks[seat]:p.team===0?amber:blue
    const ground=world(p.p.x,p.p.y,Math.min(0,p.p.z)),z=Math.max(0,p.p.z)
    const r=clamp(1-z*.08,.6,1)
    shadowAt(g,point(ground.x+9+z*2,ground.y+4+z),22,7,.33*r)
    shadowAt(g,ground,16*r,6*r,.76*r)
    if(options.showMarkers){
      if(seat>=0)marker(g,ground,color,true)
      else if(s.target===p.id&&s.phase!=='opening'&&s.phase!=='freeThrow'){
        const ink=s.ready?tint(mint,cream,.22+.21*Math.sin(s.tick*.11)):cream
        marker(g,ground,ink,false,s.ready)
      }
    }
  }
  const b=s.ball
  const bed=matHeight(s.players,b.p.x,b.p.y)
  const ground=drop?.ground??(b.shotFrom?shotShadow(b.p,bed):world(b.p.x,b.p.y,bed))
  const r=clamp(1-b.p.z*.047,.57,1)
  const visible=wallLip(s,ground)===Infinity
  if(visible){
    shadowAt(g,ground,11*r,5*r,.4*r)
    shadowAt(g,ground,8*r,4*r,.94*r)
  }
  if(!drop && options.showMarkers && options.landing && b.holder==null){
    landingCue(g,s,ground)
    if(visible&&b.p.z>1.4){
      g.arc(ground.x,ground.y,8*r,4*r,amber,1,.22,Math.PI-.22)
      for(let i=1;i<=Math.min(4,Math.floor(b.p.z*1.35)-1);i++)
        g.oval(ground.x,ground.y-i*6,1,1,tint(amber,dark,i*.13))
    }
  }
  if(options.training||options.replay)edgeRecovery(g,s)
}

// Centers of the twelve black panels on a size-3 leather ball. The same
// angular displacement as the physics is used for normal play and replay.
const panels=[vec(0,0,1),vec(0,0,-1)]
for(const s of [-1,1])for(let i=0;i<5;i++){
  const a=tau*i/5
  panels.push(vec(s*Math.cos(a)*2/Math.sqrt(5),s*Math.sin(a)*2/Math.sqrt(5),s/Math.sqrt(5)))
}
const balls=new Map<number,Pixels>()
function leather(spin:number) {
  const index=(Math.round(spin*36/tau)%36+36)%36
  const cached=balls.get(index)
  if(cached)return cached
  const size=Math.round(COURT.ball*SX),m=size+1
  const g=new Pixels(2*m+1,2*m+1)
  const angle=tau*index/36,cos=Math.cos(angle),sin=Math.sin(angle)
  g.oval(m,m,m,m,dark)
  for(let y=-size;y<=size;y++)for(let x=-size;x<=size;x++){
    const a=x/size,b=y/size,r=a*a+b*b
    if(r>1)continue
    const z=Math.sqrt(1-r)
    const nx=a*cos+z*sin,ny=b,nz=z*cos-a*sin
    let nearest=-1,second=-1
    for(const v of panels){
      const d=nx*v.x+ny*v.y+nz*v.z
      if(d>nearest){second=nearest;nearest=d}
      else if(d>second)second=d
    }
    const seam=nearest-second
    const tone=clamp(Math.floor(2.3+2.8*(.72*z-.49*a-.56*b)),0,5)
    const color=seam>.311?navy[tone]:silver[seam<.035?Math.max(0,tone-1):tone]
    g.put(x+m,y+m,color)
  }
  g.span(m-4,m-3,m-5,c('ffffff'));g.put(m-5,m-4,white)
  balls.set(index,g)
  return g
}

export function drawBall(g:Pixels,s:Snapshot,drop?:Drop) {
  const {ball}=s
  const b=drop?.center??shotPoint(ball)
  const sheet=leather(drop?.spin??ball.spin),r=(sheet.w-1)/2
  const speed=Math.hypot(ball.v.x,ball.v.y,ball.v.z)
  const lip=wallLip(s,world(ball.p.x,ball.p.y))
  if(!drop&&speed>15&&ball.holder==null&&b.y+r<lip){
    const next=shotPoint(ball,1/40)
    for(const sign of [-1,1]){
      const p=point(b.x+sign*(next.y-b.y)*.42,b.y-sign*(next.x-b.x)*.42)
      const q=point(p.x+b.x-next.x,p.y+b.y-next.y)
      g.line(lerp(p,q,.63),lerp(p,q,sign===1?1.5:1.05),sign===1?cream:c('e7c887'))
    }
  }
  const x0=Math.round(b.x)-r,y0=Math.round(b.y)-r
  for(let y=0;y<sheet.h;y++)for(let x=0;x<sheet.w;x++){
    const col=sheet.a[y*sheet.w+x]
    if(col&&y0+y<lip)g.put(x0+x,y0+y,col)
  }
  // Leave a dotted locator when the whole ball drops out of sight.
  if(b.y-r>=lip)for(let i=0;i<8;i++)g.arc(b.x,b.y,8,8,amber,1,i*tau/8,i*tau/8+.36)
  // To the right of the scoreboard, high shots stay visible all the way
  // to the top of the screen, including the left end of the crossbar.
  const ceiling=b.x<420?54:12
  if(b.y<ceiling||b.y>450||b.x<10||b.x>630){
    const x=clamp(b.x,13,627),y=clamp(b.y,ceiling,446)
    const theta=Math.atan2(b.y-y,b.x-x),sin=Math.sin(theta),cos=Math.cos(theta)
    const corner=(u:number,v:number)=>point(x+u*cos-v*sin,y+u*sin+v*cos)
    g.poly([corner(4,0),corner(-6,-8),corner(-6,8)],dark)
    g.poly([corner(2,0),corner(-5,-6),corner(-5,6)],amber)
  }
}

/** A very small four-corner locator for aerial duels and obscured rebounds. */
export function locate(g:Pixels,s:Snapshot,players:Player[]) {
  const b=shotPoint(s.ball)
  const crowded=players.some(p=>{
    const a=projectWorld(p.p)
    return Math.abs(a.x-b.x)<23&&a.y-b.y>=-5&&a.y-b.y<=102&&p.id!==s.ball.holder
  })
  if(crowded){
    for(const u of [-1,1])for(const v of [-1,1]){
      const a=point(b.x+u*10,b.y+v*10)
      g.line(a,point(a.x-3*u,a.y),white);g.line(a,point(a.x,a.y-v*3),white)
    }
  }
}

export function chevron(g:Pixels,s:Snapshot,p:Player,head:Pt) {
  const seat=markerIndex(s,p.id)
  if(seat<0||p.grounded||p.p.z<.68)return
  const tall=tallHead(appearance(p,s.teams[p.team]))
  const ball=shotPoint(s.ball),x=head.x,y=Math.max(54,head.y-(tall?24:18))
  if(tall&&y>head.y-23)return
  if(Math.hypot(ball.x-x,ball.y-y)<18)return
  for(let i=0;i<5;i++)g.span(x-6+i,x+6-i,y+i,dark)
  for(let i=0;i<4;i++)g.span(x-4+i,x+4-i,y+i,s.seats?seatInks[seat]:p.team===0?amber:blue)
  g.span(x-3,x+3,y,cream)
}

function burst(g:Pixels,p:Pt,age:number,count:number,radius:number,color:Color) {
  if(age<0||age>1)return
  const near=8+radius*age*.8,far=near+1+(1-age)*radius*.55
  for(let i=0;i<count;i++){
    const a=i*tau/count+.31
    const x=Math.cos(a),y=Math.sin(a)
    const u=point(p.x+x*near,p.y+y*near),v=point(p.x+x*far,p.y+y*far)
    g.line(u,v,i%2?color:cream,age<.5?2:1)
  }
}

function goalFlash(g:Pixels,t:number) {
  // A make lights the whole opening. A glancing rebound only sparks at the
  // impact point, so the two are distinguishable even in a muted replay.
  const corners=[goalBars[0].a,goalBars[0].b,goalBars[1].b].map(projectWorld)
  const center=point((corners[0].x+corners[1].x+corners[2].x)/3,(corners[0].y+corners[1].y+corners[2].y)/3)
  for(let i=0;i<3;i++){
    const a=corners[i],b=corners[(i+1)%3]
    const expand=-.17-.35*t
    const u=lerp(a,center,expand),v=lerp(b,center,expand)
    g.line(u,v,t<.48?mint:cream,t<.35?2:1)
    if(t<.55)g.line(a,b,cream,2)
    const radius=8-t*5
    g.line(point(a.x-radius,a.y),point(a.x+radius,a.y),white,2)
    g.line(point(a.x,a.y-radius),point(a.x,a.y+radius),white,2)
    for(let j=0;j<4;j++){
      const d=tau*(j+i*.65)/4,r=11+21*t
      const x=a.x+r*Math.cos(d),y=a.y+r*Math.sin(d)+t*t*16
      g.rect(x,y,2,j%2?2:4,j%2?amber:cream)
    }
  }
}

export function drawImpacts(g:Pixels,s:Snapshot) {
  for(const hit of s.contacts){
    const age=s.tick-hit.tick
    if(age<0||age>36)continue
    const p=hit.kind==='goal'&&s.ball.shotFrom
      ?shotPoint({...s.ball,p:hit.p,v:hit.before}):projectWorld(hit.p)
    if(hit.kind==='bounce'&&(hit.surface==='bar'||hit.surface==='dome')){
      burst(g,p,age/29,11,22,amber)
      if(age<9){g.arc(p.x,p.y,9+age,9+age,white,2)}
    }else if(hit.kind==='bounce'&&hit.surface==='wall'){
      burst(g,p,age/18,6,15,cream)
    }else if(hit.kind==='goal'){
      if(s.events.some(e=>e.kind==='score'&&e.tick>=hit.tick&&e.tick<=hit.tick+4)){
        goalFlash(g,age/36)
        burst(g,p,age/36,6,17,mint)
      }else burst(g,p,age/22,5,11,white)
    }else if(hit.action==='save'){
      burst(g,p,age/14,5,8,mint)
    }else if(hit.action==='header'||hit.action==='pop'||hit.action==='block'||hit.action==='kick'
      ||hit.action==='spens'||hit.action==='rear'){
      burst(g,p,age/16,6,10,hit.action==='block'?blue:amber)
    }else if(hit.kind==='bounce'&&hit.surface==='mat'&&age<14){
      const a=age/14
      for(const t of [-.55,Math.PI-.55])g.arc(p.x,p.y+3,10+17*a,5+9*a,c('76879a'),1,t,t+1.1)
    }
  }
}
