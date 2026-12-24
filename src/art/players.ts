import type { Player, Team, Vec, Ball, Contact, Windup } from '../shared.ts'
import { vec } from '../shared.ts'
import { COURT } from '../preset.ts'
import { Pixels, c, colors, clamp, mix, tint, tones, tau, point } from './pixels.ts'
import type { Color, Pt } from './pixels.ts'
import { CY, DOWN, SZ, depth, projectWorld } from './projection.ts'
import { between, plus, minus, times, dot, norm, cross, rig } from './rig.ts'
import type { Rig, Expression } from './rig.ts'
import { appearance } from './appearance.ts'
import { proportions } from './proportions.ts'
import { details, maskFabric } from './headwear.ts'
import { celebrationProp } from './celebrationProps.ts'

const edge=c('0c1225')
const sneakers=colors('202034 4a5067 888fa1 c6cbd0 efece3 fffce9')
const hairShade=c('0d0c1c'),hairLight=c('b09874')
const skinShade=c('371b2a'),skinLight=c('ffdfb4')
const blood=colors('4d1226 791426 9f1022 bf1122 d9242d f0473b')
const width=146,height=180,ox=73,oy=138
const blank=-1024

// Nearby players can reach across one another even when their feet have
// not changed order. Share the limb depth at those crossings only. Reusing
// this scratch buffer keeps isolated portraits and open play inexpensive.
let courtDepth=new Float32Array(0)
export function playerDepth(g:Pixels,players:Player[]) {
  for(let i=0;i<players.length;i++)for(let j=0;j<i;j++){
    const a=players[i].p,b=players[j].p,x=a.x-b.x,y=a.y-b.y
    if(Math.abs(x*COURT.cos+y*COURT.sin)>4.8||Math.abs(depth(x,y))>4.3||Math.abs(a.z-b.z)>8)continue
    if(courtDepth.length<g.a.length)courtDepth=new Float32Array(g.a.length)
    courtDepth.fill(-Infinity,0,g.a.length)
    return courtDepth
  }
}

/** A small reusable sprite canvas. Keeping depth inside each sprite lets arms
 * swing behind a jersey, knees come forward and the hands meet on the catch
 * without allocating, transforming or resampling a sheet of painted frames. */
class BodyBuffer {
  pixels=new Uint32Array(width*height)
  depth=new Float32Array(width*height)
  left=0;right=0;top=0;bottom=0
  transform:(p:Vec)=>Vec=v=>v
  begin(skeleton:Rig) {
    this.transform=skeleton.project
    this.depth.fill(blank)
    this.left=width;this.right=0;this.top=height;this.bottom=0
  }
  paint(x:number,y:number,z:number,color:Color) {
    x=Math.round(x)+ox;y=Math.round(y)+oy
    if(x<1||y<1||x>=width-1||y>=height-1)return
    const i=y*width+x
    if(z<this.depth[i])return
    this.pixels[i]=color
    this.depth[i]=z
    this.left=Math.min(this.left,x)
    this.right=Math.max(this.right,x)
    this.top=Math.min(this.top,y)
    this.bottom=Math.max(this.bottom,y)
  }
  /** Lit, tapered limbs using a local depth relief and six hard color stops. */
  tube(a:Vec,b:Vec,r0:number,r1:number,pal:Color[],exposure=0) {
    const u=this.transform(a),v=this.transform(b)
    const dx=v.x-u.x,dy=v.y-u.y,length=Math.max(.001,dx*dx+dy*dy)
    const y0=Math.ceil(Math.min(u.y-r0,v.y-r1)),y1=Math.floor(Math.max(u.y+r0,v.y+r1))
    const x0=Math.ceil(Math.min(u.x-r0,v.x-r1)),x1=Math.floor(Math.max(u.x+r0,v.x+r1))
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const t=clamp(((x-u.x)*dx+(y-u.y)*dy)/length)
      const r=mix(r0,r1,t),ex=x-u.x-dx*t,ey=y-u.y-dy*t
      const d=r*r-ex*ex-ey*ey
      if(d<0)continue
      const relief=Math.sqrt(d),z=mix(u.z,v.z,t)+relief
      const lit=(.65*relief-.55*ex-.48*ey)/r+exposure
      this.paint(x,y,z,pal[clamp(Math.floor(1.35+lit*3.8),0,5)])
    }
  }
  strip(a:Vec,b:Vec,r:number,col:Color) {
    this.tube(a,b,r,r,[col,col,col,col,col,col])
  }
  triangle(a:Vec,b:Vec,d:Vec,col:Color) {
    const x0=Math.ceil(Math.min(a.x,b.x,d.x)),x1=Math.floor(Math.max(a.x,b.x,d.x))
    const y0=Math.ceil(Math.min(a.y,b.y,d.y)),y1=Math.floor(Math.max(a.y,b.y,d.y))
    const dx=b.x-a.x,dy=b.y-a.y,ex=d.x-a.x,ey=d.y-a.y
    const area=dx*ey-dy*ex
    if(Math.abs(area)<.001)return
    const inv=1/area
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const u=((x-a.x)*ey-(y-a.y)*ex)*inv
      const v=((y-a.y)*dx-(x-a.x)*dy)*inv
      if(u>=-.0001&&v>=-.0001&&u+v<=1.0001)this.paint(x,y,a.z+u*(b.z-a.z)+v*(d.z-a.z),col)
    }
  }
  rings(rings:Vec[][],shade:(column:number,row:number)=>Color) {
    const ringCount=rings[0].length
    for(let j=1;j<rings.length;j++) {
      const a=rings[j-1],b=rings[j]
      for(let i=0;i<ringCount;i++){
        const k=(i+1)%ringCount,color=shade(i,j-1)
        this.triangle(a[i],b[i],b[k],color)
        this.triangle(a[i],b[k],a[k],color)
      }
    }
  }
  stamp(g:Pixels,origin:Pt,p:Player,layer?:Float32Array) {
    const x0=Math.round(origin.x)-ox,y0=Math.round(origin.y)-oy
    const left=Math.max(1,this.left-1,-x0),right=Math.min(width-2,this.right+1,g.w-1-x0)
    const top=Math.max(1,this.top-1,-y0),bottom=Math.min(height-2,this.bottom+1,g.h-1-y0)
    const buf=this.depth
    // Recover the projected ground depth before adding the player's jump.
    // These are the same camera axes as rig.project, including its steeper
    // vertical scale. A stable ID breaks ties at coincident surfaces.
    const root=(origin.y-CY+p.p.z*SZ)*SZ/DOWN+p.p.z*DOWN
    for(let y=top;y<=bottom;y++) {
      let i=y*width+left,k=(y+y0)*g.w+left+x0
      for(let x=left;x<=right;x++,i++,k++){
        const z=buf[i]
        if(z===blank&&buf[i-1]===blank&&buf[i+1]===blank&&buf[i-width]===blank&&buf[i+width]===blank)continue
        if(layer){
          const surface=z===blank?Math.max(buf[i-1],buf[i+1],buf[i-width],buf[i+width])-1:z
          const rank=Math.round((root+surface)*32)*32+p.id
          if(rank<layer[k])continue
          layer[k]=rank
        }
        if(z===blank)g.a[k]=edge
        else {
          let ink=this.pixels[i]
          if(buf[i-1]>z+7||buf[i-width]>z+7)ink=tint(ink,edge,.48)
          g.a[k]=ink
        }
      }
    }
  }
}
const sprite=new BodyBuffer()

function wardrobe(player:Player,team:Team) {
  const look=appearance(player,team)
  return {
    look,size:proportions[look?.build??'standard'],
    wristband:look?.wristband?tones(c(look.wristband)):sneakers,
    jersey:tones(c(team.color)),trim:tones(c(team.trim)),ink:tones(c(team.ink)),
    hair:tones(c(look?.hair??player.hair),hairShade,look?.cut==='swept'?c('fff4b1'):hairLight),
    skin:look?.mask?maskFabric:tones(c(look?.skin??player.skin),skinShade,skinLight),
  }
}
type Kit=ReturnType<typeof wardrobe>

const digit=[
  '111101101101111','010110010010111','111001111100111','111001111001111','101101111001001',
  '111100111001111','111100111101111','111001010010010','111101111101111','111101111001111',
]

function number(s:Rig,kit:Kit,n:number) {
  if(Math.abs(s.cos)<.4)return
  const front=s.cos>0?1:-1
  const oblique=Math.abs(s.sin)>.2
  const text=String(n).slice(-2)
  const w=(oblique?4:5)+(text.length===1?1:0),h=oblique?8:9
  const width=text.length*(w+1)-1
  const center=plus(between(s.hip,s.shoulders,.58),vec(0,.355*front*kit.size.waist,0))
  const p=s.project(center)
  const dots=(x:number,y:number,col:Color,bias=0)=>{
    const shift=Math.round(-x*s.sin*front*.32)
    sprite.paint(p.x+x,p.y+y+shift,p.z-x*s.sin*front*1.02-y*.56+2+bias,col)
  }
  const dark=kit.trim[1],lit=kit.ink[3]
  for(let j=0;j<text.length;j++) {
    const bits=digit[Number(text[j])]
    const start=j*(w+1)-Math.floor(width/2)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
      const index=Math.floor((y+.5)*5/h)*3+Math.floor((x+.5)*3/w)
      if(bits[index]!=='1')continue
      dots(x+start+1,y-h*.5+1,dark,-1.35)
      dots(x+start,y-h*.5,lit)
    }
  }
  for(let k=-4;k<5;k++)if((k+n)%5!==0)dots(k,-h*.5-2,kit.ink[2],.8)
}

function ringLight(s:Rig,x:number,y:number,top=0){
  const nx=y*s.sin-x*s.cos,nz=x*s.sin+y*s.cos
  return clamp(Math.floor(2.3-nx*1.72+nz*.76+top),0,5)
}

function tank(s:Rig,kit:Kit,n:number) {
  const {hip,shoulders}=s
  const {shoulders:span,waist,hips,limbs}=kit.size
  const circles=[
    [-.02,.465,.345],[.045,.47,.34],[.075,.47,.35],[.16,.47,.33],
    [.4,.47,.33],[.72,.55,.356],[.9,.56,.34],[1,.54,.29],
  ]
  const count=16
  const ring=(at:(x:number,y:number,angle:number)=>Vec)=>Array.from({length:count},(_,i)=>{
    const angle=i*tau/count
    return s.project(at(Math.sin(angle),Math.cos(angle),angle))
  })
  const rings=circles.map(([t,w,d])=>{
    const center=between(hip,shoulders,t)
    // Round out the front of the lower jersey and taper toward the
    // collar. The hem meets the shorts even when the player turns.
    const girth=t<.16?mix(hips,waist,clamp(t/.16)):mix(span,waist,clamp((.91-t)/.42))
    const round=Math.max(0,waist-1)*clamp(1-Math.abs(t-.4)*2)
    return ring((x,y,a)=>{
      const fold=t===.075?Math.cos(a*3)*.023:0
      return plus(center,vec((w*girth+round*.045)*x,
        (d*girth+round*.13)*y+round*.085+s.twist*x*t,fold+s.tilt*t*x))
    })
  })
  // Carry the fabric over each shoulder and close it around the base of the
  // neck. Follow the shoulder joints so the straps turn with the arms.
  const shoulder=(x:number,y:number,z:number)=>{
    const joint=s.arms[x<0?0:1].shoulder
    return plus(between(shoulders,joint,Math.abs(x)),vec(0,y,z))
  }
  const seam=(x:number,y:number)=>shoulder(.805*x,.245*span*y,.212*limbs)
  rings.push(ring(seam),ring((x,y)=>plus(s.neck,vec(.17*limbs*x,.15*limbs*y,0))))
  sprite.rings(rings,(i,j)=>{
    const a=(i+.5)*tau/count,x=Math.sin(a),y=Math.cos(a)
    const tone=ringLight(s,x,y,j>=6?1:j===3?-.55:0)
    const side=Math.abs(x)>.92
    const pal=side||j===1?kit.trim:kit.jersey
    return pal[j===0?Math.max(0,tone-1):tone]
  })
  const sideWidth=mix(span,waist,.4)
  sprite.tube(s.neck,between(s.neck,s.head,.48),3.5*limbs,3.15*limbs,kit.skin,-.23)
  // Contrasting armhole piping and the folded V at the neckline.
  const v=plus(shoulders,vec(0,.341*span,-.03))
  const nape=plus(shoulders,vec(0,-.27*span,.12*limbs))
  for(const side of [-1,1]){
    const top=seam(side,0)
    const under=plus(between(hip,shoulders,.736),vec(side*.5*sideWidth,.18*sideWidth+side*s.twist,-.04))
    const back=plus(under,vec(0,-.39*sideWidth,0))
    const frontRim=shoulder(.71*side,.223*span,.115*limbs)
    const backRim=shoulder(.71*side,-.223*span,.115*limbs)
    sprite.strip(under,frontRim,.89,kit.trim[3])
    sprite.strip(frontRim,top,.9,kit.trim[4])
    sprite.strip(back,backRim,.89,kit.trim[2])
    sprite.strip(backRim,top,.9,kit.trim[3])
    const collar=plus(s.neck,vec(.217*side*limbs,0,.036))
    const front=shoulder(.365*side,.24*span,.175*limbs)
    const rear=shoulder(.365*side,-.232*span,.155*limbs)
    sprite.strip(v,front,1.17,kit.trim[2])
    sprite.strip(front,collar,1.03,kit.trim[3])
    sprite.strip(collar,rear,1,kit.trim[3])
    sprite.strip(rear,nape,1.05,kit.trim[3])
    if(kit.look?.necklace){
      const start=plus(s.neck,vec(.21*side*limbs,.145*limbs,-.02))
      const chain=plus(shoulders,vec(.23*side*span,.385*span+.36*side*s.twist,-.07))
      const end=plus(between(hip,shoulders,.78),vec(0,.45*sideWidth,0))
      sprite.strip(start,chain,.78,edge)
      sprite.strip(chain,end,.81,edge)
      if(side===1)sprite.strip(end,plus(end,vec(0,.02,-.055)),.95,sneakers[4])
    }
  }
  number(s,kit,n)
}

function shorts(s:Rig,kit:Kit,leg:Rig['legs'][number]) {
  const {upper,knee,side}=leg
  const axis=norm(minus(knee,upper))
  const lateral=norm(minus(vec(1,0,0),times(axis,dot(axis,vec(1,0,0)))))
  const forward=cross(lateral,axis)
  const rows=[[-.13,.26],[.16,.296],[.52,.329],[.595,.33],[.67,.34],[.719,.328]]
  const count=12
  const rings=rows.map(([t,r])=>Array.from({length:count},(_,i)=>{
    const a=i*tau/count,dx=Math.sin(a),dy=Math.cos(a)
    const center=between(upper,knee,t)
    const radius=r*mix(kit.size.hips,kit.size.limbs,clamp(t/.72))
    const offset=plus(times(lateral,dx*radius),times(forward,dy*radius*1.05))
    return s.project(plus(center,offset))
  }))
  sprite.rings(rings,(i,j)=>{
    const a=(i+.5)*tau/count,x=Math.sin(a),y=Math.cos(a)
    const tone=ringLight(s,x,y,x*side<-.5?-1.15:j===1?-.35:0)
    if(x*side>.89||j===3)return kit.trim[tone]
    if(j===4)return kit.jersey[Math.max(0,tone-1)]
    if(j===2)return kit.ink[clamp(tone-1,1,4)]
    return kit.jersey[tone]
  })
}

function leg(s:Rig,kit:Kit,l:Rig['legs'][number]) {
  const {upper,knee,ankle,toe}=l
  const calf=between(knee,ankle,.31),sock=between(knee,ankle,.56)
  const r=kit.size.limbs,ank=mix(1,r,.6)
  sprite.tube(upper,knee,5.7*r,4.25*r,kit.skin,-.21)
  sprite.tube(knee,calf,3.8*r,4.17*r,kit.skin)
  sprite.tube(calf,ankle,4.15*r,2.05*ank,kit.skin)
  sprite.tube(ankle,sock,3.03*ank,3.74*r,sneakers,.08)
  sprite.tube(sock,between(knee,ankle,.49),3.81*r,3.7*r,kit.trim)
  sprite.tube(between(knee,ankle,.49),between(knee,ankle,.445),3.92*r,3.87*r,sneakers,.03)
  const heel=plus(ankle,vec(0,-.07,-.09))
  sprite.tube(heel,toe,3.8,3.55,kit.trim,-.28)
  sprite.tube(plus(heel,vec(0,0,.11)),plus(toe,vec(0,0,.105)),3.66,3.2,sneakers,.04)
  sprite.tube(ankle,plus(ankle,vec(0,.12,.11)),3.4,3.09,sneakers)
  // A split-color heel panel on both sides of the high-top.
  for(const sign of [-1,1]){
    const a=plus(ankle,vec(sign*.18,0,.11)),b=plus(between(ankle,toe,.6),vec(sign*.16,0,.025))
    sprite.strip(a,b,1.1,kit.jersey[2])
  }
  shorts(s,kit,l)
}

// Foreshorten each fist at the projected wrist. The nearer hand has an
// extra row of knuckles. Both index fingers unfold toward the lens.
const nearFist=[
  '.....0000....',
  '...00455400..',
  '..0455554320.',
  '.045444322210',
  '0455432100100',
  '043222210....',
  '0255544320...',
  '032222110....',
  '.04444320....',
  '..032210.....',
  '...0000......',
]
const farFist=[
  '...0000..',
  '..045530.',
  '.04543220',
  '043221110',
  '03544320.',
  '0321110..',
  '.034320..',
  '..0110...',
  '...00....',
]
function doublePointHand(s:Rig,kit:Kit,{palm,side,pointing}:Rig['arms'][number]){
  const near=side>0&&pointing>.45
  const center=s.project(palm)
  const paint=(rows:string[],x:number,y:number,z:number)=>{
    for(const [j,row] of rows.entries())for(let i=0;i<row.length;i++){
      if(row[i]!=='.')sprite.paint(center.x+side*(x+i),center.y+y+j,center.z+z,kit.skin[Number(row[i])])
    }
  }
  paint(near?nearFist:farFist,near?-6:-4,near?-5:-4,6)
  const reach=pointing*(near?4:3)
  paint(near?['..0000.','.055540','0454440','0433320','.022210','..0000.']:['.0000.','045540','043320','.02110','..000.'],
    .64*reach-2,-3-reach,8)
}

function arm(s:Rig,kit:Kit,a:Rig['arms'][number],band:boolean) {
  const {shoulder,elbow,palm,side}=a
  const biceps=between(shoulder,elbow,.42),wrist=between(elbow,palm,.81)
  const forearm=between(elbow,palm,.28)
  const near=s.sin*side>0?.04:-.07
  const r=kit.size.limbs,cuff=mix(1,r,.53)
  sprite.tube(shoulder,biceps,4.19*r,3.96*r,kit.skin,near+.095)
  sprite.tube(biceps,elbow,4*r,2.95*r,kit.skin,near)
  sprite.tube(elbow,forearm,3.05*r,3.36*r,kit.skin,near)
  sprite.tube(forearm,wrist,3.36*r,2.08*cuff,kit.skin,near)
  if(band&&!kit.look?.bloodiedHands){
    sprite.tube(between(elbow,palm,.68),wrist,2.95*cuff,2.65*cuff,kit.wristband,-.08)
    sprite.tube(between(elbow,palm,.62),between(elbow,palm,.66),3*cuff,3*cuff,kit.trim)
  }
  const hand=kit.look?.bloodiedHands?blood:kit.skin
  sprite.tube(wrist,palm,2.02,2.65,hand,near)
  if(kit.look?.bloodiedHands){
    // Uneven edges at each wrist keep the stains distinct from wristbands.
    const center=s.project(wrist),end=s.project(palm)
    const dx=end.x-center.x,dy=end.y-center.y
    const length=Math.max(.1,Math.hypot(dx,dy))
    for(const [i,n] of (side===1?[1,3,1,0]:[2,0,1,3]).entries()){
      for(let j=0;j<n;j++){
        const offset=i-1.5
        sprite.paint(center.x-(dy*offset+dx*j)/length,center.y+(dx*offset-dy*j)/length,
          center.z+3.4,blood[2+(i+j)%3])
      }
    }
  }
  if(a.forwardPoint&&a.pointing>0)return doublePointHand(s,kit,a)
  // Keep the palms upright for celebrations. A reach fans the fingers
  // along the forearm, including when scooping up a low pass.
  if(a.open>.12){
    const aim=norm(minus(palm,elbow))
    const across=norm(cross(Math.abs(aim.y)>.96?vec(0,0,1):vec(0,1,0),aim))
    for(let i=-1;i<=2;i++){
      const x=(.03+i*.12)*side
      const length=.32-.035*i*i
      const fan=a.directional?plus(times(across,x),times(aim,length)):vec(x,.05,length)
      // Plant the fingers flat on the black as the hands take Eli's weight.
      const spread=a.plant?between(fan,vec(x,.34-.034*i*i,-.05),a.plant):fan
      const end=plus(palm,times(spread,a.open))
      sprite.tube(palm,end,1.92,.93,hand,near+i*.037)
    }
    sprite.tube(palm,plus(palm,vec(-side*.21*a.open,.06,.09)),1.7,1.1,hand)
    return
  }
  const tip=between(norm(minus(palm,wrist)),vec(0,.32,-1),a.curl)
  if(a.pointing) sprite.tube(palm,plus(palm,times(tip,.38*a.pointing)),1.4,1.02,hand)
  const finger=plus(palm,times(tip,.129+.13*a.curl))
  sprite.tube(palm,finger,2.7,1.83,hand,near)
  sprite.tube(palm,plus(palm,vec(-side*.12,.04,.012)),1.58,1.17,hand,near)
}

// Five original hand-clustered faces. The oblique and side views mirror to
// complete all eight directions. Hair, highlights and sweatbands are per player.
const heads=[
  [
    '....hhhh....','..hkjjjjhh..','.hjjhhhhhhh.','.jhhhhhhhhH.',
    '.h44544322H.','.H54443322H.','3H42133122H2','334e333e2112',
    '234345332211','.2344433210.','.2342122210.','..23333211..',
    '...123311...','....1111....',
  ],[
    '....hhhh....','..hhjjjjhh..','.hhhhjjhhhh.','.hhhhhhhHHH.',
    'hhhhH445432.','HhhH4433322.','HH2H4123341.','H43343e232e.',
    '.32344334432','.1134433322.','..123432122.','...1233321..',
    '....11221...','.....111....',
  ],[
    '...hhhhh....','..hjjjjjhh..','.hjjhhhhhHh.','hhhhhHHHHHH.',
    'hhhhhhhH442.','hhhHHHh4432.','HHH23HH4211.','HH432333e32.',
    '.H2123433432','.H122433321.','..122332111.','...1223321..',
    '.....12222..','......111...',
  ],[
    '...hhhhhh...','..hjjjjjhh..','.jjjjhhhhhh.','hhhhhhhhhhh.',
    'hhhhhhhhhHH.','HhhhhHHHHHH.','HHHHHHH23H2.','HHHHHH43332.',
    '.HHHHH21231.','.HHHHH12221.','..H1111211..','..1112221...',
    '...22222....','....221.....',
  ],[
    '....hhhh....','..hjjjjjhh..','.jjjhhhhhhh.', 'hhhhhhhhhhhh',
    'hhhhhhhhhhhh','HHhhhhhhhhHH','HHHHHHHHHHHH','3HHHHHHHHHH2',
    '3HHHHHHHHHH1','21HHHHHHHH11','.211HHHH111.','..22211111..',
    '...222211...','....2221....',
  ],
]
function head(s:Rig,kit:Kit,p:Player,tick:number,expression?:Expression) {
  const h=s.project(s.head),dir=Math.min(s.octant,8-s.octant)
  const face=heads[dir]
  // Keep the scalp shading under sparse hair, including the rear view.
  const cut=kit.look?.cut
  const bare=cut==='bald'||cut==='receding'
  const crown=bare?kit.skin:kit.hair
  const map:Record<string,Color>={h:crown[3],H:bare?tint(crown[2],crown[3],.45):crown[1],
    k:crown[5],j:crown[4],e:edge}
  const put=(u:number,v:number,col:Color,layer=0)=>{
    const x=(u-5.5)*(s.octant>4?-1:1)
    const y=v-6.5
    sprite.paint(h.x+x,h.y+y,h.z+6.6-.045*(x*x+y*y)+.1*layer,col)
  }
  if(!kit.look?.mask&&!kit.look?.wolf)for(let j=0;j<face.length;j++)for(let i=0;i<face[j].length;i++){
    const key=face[j][i]
    if(key==='.')continue
    put(i,j,map[key]??kit.skin[Number(key)])
  }
  if(kit.look){
    details(put,kit.look,kit.hair,dir,tick,{player:p,mirrored:s.octant>4,expression})
    return
  }
  // A player's look follows the jersey even when the starting order changes.
  const style=p.number%4
  if(style===3) {
    for(let i=1;i<11;i++){
      const y=i<5?-1:0
      put(i,y,kit.hair[4]);put(i,y+1,kit.hair[3])
      if(i>2&&i<8)put(i,y-1,kit.hair[3])
    }
  }else if(style===2){
    for(let i=1;i<11;i++){
      put(i,(i%2)-1,kit.hair[3]);put(i,0,kit.hair[4]);put(i,1,kit.hair[3])
      if(i>2&&i<9)put(i,-2,kit.hair[2])
    }
  }
  if(style===1||p.ben) {
    for(let i=0;i<12;i++){
      const k=dir>2?5:4
      put(i,k,sneakers[clamp(5-Math.floor(i/4),2,5)])
      put(i,k+1,p.number%3===0?kit.jersey[3]:sneakers[3])
    }
  }
}

export function drawPlayer(g:Pixels,p:Player,team:Team,tick:number,ball:Ball,hit?:Contact,ready=false,windup?:Windup,expression?:Expression,layer?:Float32Array) {
  const kit=wardrobe(p,team)
  const s=rig(p,tick,ball,hit,ready,windup,expression,kit.size)
  sprite.begin(s)
  for(const l of s.legs)leg(s,kit,l)
  tank(s,kit,p.number)
  if(expression?.act&&ball.holder!==p.id)celebrationProp(sprite,s,expression.act)
  for(const a of s.arms)arm(s,kit,a,a.side===1||p.number%2===0)
  head(s,kit,p,tick,expression)
  const origin=projectWorld(p.p),headPosition=s.project(s.head)
  sprite.stamp(g,origin,p,layer)
  return point(origin.x+headPosition.x,origin.y+headPosition.y)
}
