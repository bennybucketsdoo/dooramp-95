import { Pixels, c, colors, point, clamp, tint, lerp, tones } from './pixels.ts'
import { patioRail } from './patio.ts'
import { projectWorld } from './projection.ts'
import { crowdState } from '../game/atmosphere.ts'
import type { Color, Pt } from './pixels.ts'
import type { Snapshot, Team, TeamId } from '../shared.ts'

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
  shirt:tones(c(f[3])),skin:tones(c(f[4]),c('371d29'),c('ffdfb4')),
  hair:tones(c(f[5]),c('161425'),c('a4764c')),
}))

type Crowd=ReturnType<typeof crowdState>
const smooth=(n:number)=>clamp(n)**2*(3-2*clamp(n))

/** Each supporter reacts in their own time. A review puts both sides on
 * edge first, then the winning side cheers the decision. */
export function reaction(state:Crowd,team:TeamId,seat:number){
  const {kind,age,level,big,tension,overturned,action,swing,close}=state
  const delay=6+(seat*7+team*4)%15
  const whistle=kind==='review'||kind==='call'
  const end=big||whistle||swing?178:kind==='score'?145:110
  const pose=kind==='win'?1:kind==='idle'?0:
    smooth((age-delay)/15)*smooth((end-age)/36)
  const decision=whistle?smooth((age-(overturned?43:30))/18):1
  const cheer=team===state.team?pose*decision:0
  const shock=pose-cheer
  const burst=big||kind==='block'||kind==='win'||!!close&&(kind==='score'||kind==='steal')
  // After the first burst a tie or new lead sends a second wave down
  // the row. Its phase depends on the score tick, never wall-clock time.
  const phase=age-42-seat*9
  const wave=swing&&state.team===team?smooth(phase/15)*smooth((55-phase)/20):0
  // An attempt draws both sets of fans forward. A rebound or save
  // earns short applause without triggering the goal animations.
  let watch=0,gasp=0,applause=0
  if(action){
    const own=team===action.team
    const {age,kind,amount}=action
    if(kind==='load'||kind==='flight'||kind==='reach'){
      const ramp=kind==='flight'?.64+(amount-.64)*smooth(age/delay):amount
      watch=ramp*(own?1:.86)
      if(close)watch+=watch*(1-watch)*.82*close.intensity
    }else{
      const start=smooth((age-delay*.4)/10)
      const pulse=start*smooth((77-age)/32)
      if(kind==='save'||kind==='bar')watch=(1-start)*.84
      if(kind==='bar'||!own)gasp=pulse
      else applause=pulse
    }
  }else if(close&&kind==='idle'){
    // Two claps from one section, then an answer from the other end.
    // Use game ticks, not the countdown, which pauses on a loose ball.
    const offset=(close.tick+216-team*108-seat*3)%216
    const pulse=1-Math.min(Math.abs(offset-23),Math.abs(offset-65))/21
    applause=smooth(pulse)*(.7+.3*close.intensity)
  }
  return {cheer,shock,burst,whistle,tension,power:level*cheer,wave,watch,gasp,applause}
}

// Thumbs touch the temples, bright cuffs sit below the cupped palms.
export function mouseEar(g:Pixels,hand:Pt,dir:number,skin:Color[],size:number){
  const {x,y}=hand
  g.oval(x,y,size+1,size+1.5,ink)
  g.oval(x,y,size,size+.5,skin[5])
  g.oval(x+dir,y+1,size-1,size-.5,skin[3])
  if(size>=3){
    for(const column of [-1,1])g.line(point(x+column,y-size),point(x+column,y-2),skin[2])
    g.line(point(x-2*dir,y),point(x,y+2),skin[1])
  }
  g.line(point(x-dir*size,y+1),point(x-dir,y+size),skin[4],2)
  g.line(point(x,y+size+2),point(x+dir*3,y+size),shoes[5],2)
}

// A short cloth trails the wrist. The far end changes direction last.
function towel(g:Pixels,hand:Pt,angle:number,club:Team){
  const stripe=c(club.color)
  let a=hand
  for(let i=1;i<=5;i++){
    const b=point(hand.x+i*4*Math.sin(angle-i*.32),hand.y-6-i*2*Math.cos(angle-i*.32))
    g.line(a,b,ink,7)
    g.line(a,b,i===4?stripe:shoes[5],5)
    g.line(a,b,i===4?c(club.trim):shoes[3],1)
    a=b
  }
}

function scarf(g:Pixels,a:Pt,b:Pt,club:Team){
  const color=c(club.color),trim=c(club.trim)
  const left=a.x<b.x?a:b,right=a.x<b.x?b:a
  for(const [p,dir] of [[left,-1],[right,1]] as const){
    const end=point(p.x+dir*3,p.y+9)
    g.line(p,end,ink,6)
    g.line(p,end,color,4)
    g.rect(end.x-2,end.y-1,4,2,trim)
    g.rect(end.x-2,end.y+1,4,1,shoes[5])
  }
  g.line(a,b,ink,8)
  g.line(a,b,color,6)
  g.line(a,b,trim,2)
  for(const k of [.12,.21,.79,.88]){
    const p=lerp(a,b,k)
    g.rect(p.x-1,p.y-3,2,6,shoes[5])
  }
}

function pom(g:Pixels,hand:Pt,club:Team,beat:number){
  const gold=c(club.trim),blue=c(club.color)
  g.oval(hand.x,hand.y,7,7,ink)
  g.oval(hand.x,hand.y,6,6,blue)
  for(let n=0;n<21;n++){
    const a=n*Math.PI*2/21+beat*.6,r=7+Math.sin(beat*3+n)*1.5
    const end=point(hand.x+r*Math.cos(a),hand.y+r*Math.sin(a))
    g.line(lerp(hand,end,.18),end,n%3?gold:blue,2)
    if(n%3===1)g.line(lerp(hand,end,.53),end,shoes[5])
  }
  g.oval(hand.x-1,hand.y-1,2,2,shoes[5])
}

// A hand-painted placard, held at chest level until the home section jumps.
function schoolSign(g:Pixels,center:Pt,club:Team){
  const x=center.x,y=center.y,col=c(club.color)
  g.rect(x-17,y-9,35,20,ink)
  g.rect(x-16,y-8,33,17,c(club.trim))
  g.rect(x-15,y-7,31,15,shoes[5])
  g.rect(x-13,y-5,10,11,col);g.rect(x-11,y-3,8,7,shoes[5])
  g.rect(x-8,y,5,2,col);g.rect(x-5,y,2,5,col)
  g.rect(x-1,y-5,9,11,col);g.rect(x+1,y-3,5,7,shoes[5])
  g.rect(x+10,y-5,3,7,col);g.rect(x+10,y+4,3,2,col)
}

// Foam paws face the camera. The four toes rock with the wearer's wrist.
function paw(g:Pixels,hand:Pt,club:Team,tilt:number){
  const pad=c(club.color),fur=c(club.trim)
  const at=(x:number,y:number)=>point(hand.x+x-y*tilt,hand.y+y+x*tilt)
  for(const r of [1,0]){
    const col=r?ink:fur
    g.oval(hand.x,hand.y,8+r,7+r,col)
    for(const k of [-3,-1,1,3]){
      const toe=at(k*2.3,Math.abs(k)===1?-9:-6)
      g.oval(toe.x,toe.y,3+r,4+r,col)
      if(!r)g.oval(toe.x,toe.y,1.5,2,pad)
    }
  }
  g.oval(hand.x,hand.y+1,5,3,pad)
  g.oval(hand.x,hand.y-1,3,3,pad)
}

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

function fan(g:Pixels,s:Snapshot,state:Crowd,index:number,x:number=fans[index][0],y:number=fans[index][1],rail?:number) {
  const f:Fan=fans[index],{tick}=s
  const school=s.court==='school'&&index<3, hills=s.court==='hills'&&index<3
  const section=school||hills
  const seated=!section&&rail==null&&f[2]
  // The home spectator stands a little farther back between the benches.
  const scale=section?f[6]*(school?.78:.9):rail!=null?(index===4?.64:.76):index===4?.74:f[6]
  const roll=s.court==='alley'
  const team=index>=6&&!roll?1:0
  const club=s.teams[team]
  const {skin,hair}=kits[index]
  const shirt=section&&index===0?tones(c(club.trim)):index===1||index===4?tones(c(club.color)):kits[index].shirt
  const trim=c(club.trim)
  const dir=x<320?1:-1
  const at=(a:number,b:number)=>point(x+a*scale*dir,y+b*scale)
  const {cheer,shock,power,burst,whistle,tension,wave:surge,watch,gasp,applause}=reaction(state,team,index)
  const flag=index===6&&!roll
  const ears=s.court==='mice'&&team===0
  const overhead=s.court==='bdt'&&index<4
  const waveTowel=s.court==='cutters'&&index===1
  const beat=tick*(.068+.003*index)+2.5*index
  const bounce=Math.abs(Math.sin(beat))
  const bob=Math.sin(.033*tick+index*2)
  const reach=state.swing==='tie'?surge*.77:surge
  const rise=seated||roll||rail!=null?0:Math.max(power*bounce*(burst?9:3),reach*8)
  const sit=seated?1-Math.max(cheer,tension,whistle?shock:0,watch*.57,applause*.53):0
  // Briefly adjust a cap, push up glasses or rub the chin between plays.
  const cycle=(tick+index*193)%(521+index*53)
  const idle=smooth(cycle/25)*smooth((111-cycle)/32)*(1-cheer-shock)*(1-tension)*(1-watch-gasp-applause)
  const lean=(1-cheer)*(Math.max(tension*3,watch*6)+shock*(whistle?-2:3)-gasp*4+applause*2)
  // The student section and Bobcats recoil at an away goal, then slump.
  const upset=section&&state.kind==='score'?shock:0
  const recoil=upset*smooth((65-state.age)/36)
  const slump=upset-recoil
  const sway=ears?cheer*Math.sin(beat)*(2+surge*2):slump*Math.sin(beat)*3-recoil*8
  // The alley pair squat, cradle an imaginary boulder, then push it away.
  const time=state.kind==='win'?tick%156:state.age
  const scoop=roll?cheer*smooth((time-15)/27)*smooth((80-time)/26):0
  const push=roll?cheer*smooth((time-67)/30)*smooth((139-time)/20):0
  const shift=sit*3+lean+sway+7*scoop+5*push
  const waist=-35+16*sit-rise+10*scoop+4*push+5*slump
  g.filterOval(x+3,y+2,Math.round(18*scale),5,col=>tint(col,ink,.52))
  if(seated)chair(g,at,index%2?tones(c('9d4643')):tones(c('4f8891')))
  for(const side of [-1,1]){
    const hip=at(side*4,waist),knee=at(side*7+sit*7+8*scoop,waist+15-15*sit-6*scoop)
    const ankle=at(side*8+sit*8,-3-rise)
    pipe(g,knee,ankle,index%3===0?skin:jeans,5)
    pipe(g,hip,knee,jeans,7)
    pipe(g,ankle,at(side*8+sit*8+5,-2-rise),shoes,4)
  }
  const shoulderY=waist-19+bob+2*shock-2*cheer+6*scoop+3*push-2*watch+3*slump
  const shoulders=at(shift,shoulderY)
  const hips=at(0,waist-1)
  g.poly([at(-7,waist+1),at(shift-10,shoulderY),at(shift+10,shoulderY),at(8,waist+1)],shirt[0])
  pipe(g,hips,shoulders,shirt,15)
  // Striped polo, tank or sun-faded tee.
  if(index===2||index===5) {
    for(let k=0;k<3;k++){
      const h=shoulderY+5+k*4
      g.line(at(shift-6,h),at(shift+7,h+1),k===1?c(club.color):trim,2)
    }
  }else {
    g.line(at(-6,waist-2),at(6,waist-2),trim,2)
    g.line(at(shift-5,shoulderY-3),at(shift+6,shoulderY-2),trim,2)
  }
  const ball=projectWorld(s.ball.p)
  const gaze=clamp((ball.y-shoulders.y)/76,-1,1)*(1-cheer-shock)
  const head=at(shift+3+watch,shoulderY-8+bob+shock*(whistle?-2:2)+gaze*2)
  const face=(a:number,b:number)=>point(head.x+a*dir,head.y+b)
  const long=index===1||index===4||index===7
  if(long) {
    const lock=face(-8,9)
    pipe(g,face(-3,0),lock,hair,6)
    g.line(lock,face(-9,12),hair[2],3)
  }
  g.oval(head.x,head.y+1,6,7,ink)
  g.oval(head.x,head.y+1,5,6,skin[2])
  g.oval(head.x+dir,head.y+1,5,5,skin[4])
  g.oval(head.x,head.y-3,6,3.5,hair[0])
  g.oval(head.x-dir,head.y-4,5,3,hair[3])
  g.oval(head.x-3*dir,head.y+1,2,4,hair[2])
  g.line(face(4,1+gaze),face(4,2+gaze),ink)
  g.put(head.x+6*dir,head.y+3,skin[5])
  if(cheer>.6||shock>.6||gasp>.45||watch>.82||applause>.7){
    g.oval(head.x+3*dir,head.y+4,cheer>.6?2:1,1.5,ink)
    if(cheer>.6)g.line(face(1,3),face(4,3),shoes[5])
  }else g.put(head.x+3*dir,head.y+4,skin[1])
  if(index===2||index===4||index===7)g.line(face(-1,1),face(5,1),ink,2)
  if(section){
    g.put(head.x+3,head.y,shoes[5])
    if(slump>.5)g.line(face(2,4),face(5,5),ink,2)
  }
  if(hills){
    const wool=c(club.color)
    g.oval(head.x,head.y-5,7,6,ink)
    g.oval(head.x,head.y-5,6,5,wool)
    if(index===1){
      g.oval(head.x-2,head.y-12,4,4,ink)
      g.oval(head.x-2,head.y-12,3,3,trim)
    }else for(const side of [-1,1]){
      g.poly([face(side,-7),face(side*7,-14),face(side*6,-4)],ink)
      g.poly([face(side*3,-7),face(side*6,-11),face(side*5,-5)],trim)
    }
    g.rect(head.x-7,head.y-5,15,4,ink)
    g.rect(head.x-6,head.y-5,13,3,trim)
    for(let i=-5;i<=5;i+=3)g.rect(head.x+i,head.y-4,1,2,shoes[5])
  }else if(s.court==='christmas'){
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
  const clap=state.close&&!state.action&&applause?1:1+9*Math.sin(beat*1.2)**2
  const banner=surge>.08&&index===4&&!roll&&rail==null&&!ears
  const lift=cheer*(1.5*bounce+surge)
  let firstHand:Pt|undefined
  for(const side of [1,-1]){
    const arm=(a:number,b:number)=>at(shift+a,shoulderY+b)
    const shoulder=arm(side*8,1)
    const wave=Math.cos(beat*1.35+side*2)*3
    const adjust=side===1?idle:0
    let hand=lerp(at(side*6+sit*6,waist-3),face(6,index===4?5:-2),adjust)
    let elbow=arm(side*12,11-6*adjust)
    if(rail!=null){
      // One hand keeps gripping the moving rail even during a fist pump.
      const grip=x-(side===1?9:2)
      hand=point(grip,patioRail(grip,tick,rail)-2)
      elbow=point(x+dir*9*side,hand.y-10)
    }
    const gripRail=rail!=null&&side===1
    const worry=gripRail?0:Math.max(tension*(1-cheer)*.85,shock)
    const palmsOut=whistle&&index%2===0
    const alarm=palmsOut?arm(side*19,-3+wave):
      index%2===0?face(side*5,-4):face(4+side*2,6)
    const rest=arm(side*3+4,5)
    hand=lerp(hand,lerp(rest,alarm,shock),worry)
    elbow=lerp(elbow,arm(side*(palmsOut?12:10),7-4*shock),worry)

    const pump=burst||flag||waveTowel||index===1
    let target=pump?arm(side*(12+wave),-14-6*bounce):arm(side*clap+3,4)
    let bend=arm(side*14,pump?-6:9)
    if(rail!=null){
      target=arm(side*(8+.5*wave),-12-5*bounce)
      bend=arm(side*9,-5)
    }else if(ears){
      target=face(side*9,-4+side*sway)
      bend=arm(side*14+2,4)
    }else if(roll){
      target=arm(side*6+6+11*push+5*scoop,6+14*scoop+9*push)
      bend=arm(side*10+8*push,10+3*scoop)
    }else if(overhead){
      target=arm(side*clap+3,-21-bounce*3)
      bend=arm(side*12+2,-9)
    }
    if(!gripRail){
      const pointOut=side===1&&index%2===0&&index!==2
      const forward=pointOut?arm(25,13*gaze):face(5+side*3,7)
      hand=lerp(hand,forward,watch)
      elbow=lerp(elbow,arm(side*13,pointOut?3+6*gaze:8),watch)
      hand=lerp(hand,face(side*6,-2),gasp)
      hand=lerp(hand,arm(side*clap+4,2),applause)
      elbow=lerp(elbow,arm(side*13,5),Math.max(gasp,applause))
      hand=lerp(hand,target,cheer)
      elbow=lerp(elbow,bend,cheer)
      if(!roll&&!ears&&!waveTowel){
        hand=lerp(hand,arm(side*(rail!=null?10:15),-23+Math.sin(beat)),surge)
        elbow=lerp(elbow,arm(side*12,-9),surge)
      }
    }
    if(flag&&side===-1){
      // Keep the pole outside the face when the other hand cups the mouth.
      hand.x=Math.max(hand.x,head.x+10)
    }
    const foam=hills&&side===index-1
    const poms=school&&index!==1
    if(section&&index===1){
      const center=arm(0,14+7*slump-47*cheer-lift)
      hand=point(center.x+side*17,center.y+(hills?side*wave:0))
      elbow=arm(side*18,11-26*cheer)
      if(side===1)firstHand=hand
      else if(firstHand){
        if(school)schoolSign(g,center,club)
        else scarf(g,firstHand,hand,club)
      }
    }else if(poms||foam){
      // Shake the props above the head, then drop them to the hips
      // when the visitors score. Keep them outside the face silhouette.
      const spread=side*(14+cheer*(5+wave)+10*recoil)
      hand=arm(spread,14+slump*4-17*recoil-36*cheer+cheer*wave*2-2*lift-6*applause)
      elbow=arm(side*16,8-16*cheer-8*recoil)
      if(poms&&side===1-index){
        hand=lerp(hand,face(side*7,-7),slump)
        elbow=lerp(elbow,arm(side*18,-3),slump)
      }
    }
    pipe(g,shoulder,elbow,skin,4)
    pipe(g,elbow,hand,skin,4)
    if(index!==1&&index!==7)pipe(g,shoulder,lerp(shoulder,elbow,.49),shirt,6)
    g.oval(hand.x,hand.y,2,2,skin[4])
    if(poms)pom(g,hand,club,side*beat)
    if(foam)paw(g,hand,club,side*.2+cheer*Math.sin(beat)*.36)
    if(banner){
      if(firstHand)scarf(g,firstHand,hand,club)
      else firstHand=hand
    }
    if(ears&&cheer>.65)mouseEar(g,hand,dir*side,skin,4)
    if(waveTowel&&side===1&&cheer>.45)towel(g,hand,beat*1.25,club)
    if(flag&&side===-1) {
      const tip=point(hand.x+wave*.9,hand.y-26)
      g.line(hand,tip,metal[4],2)
      g.poly([tip,point(tip.x+15,tip.y+7+wave),point(tip.x,tip.y+12)],c(club.color))
      g.line(tip,point(tip.x+15,tip.y+7+wave),shoes[3])
    }
  }
}

export function drawCrowd(g:Pixels,s:Snapshot,cheer=0,state=crowdState(s)) {
  const court=s.court??'mice'
  if(court==='school'){
    fan(g,s,state,2,150,174)
    fan(g,s,state,1,106,184)
    fan(g,s,state,0,62,193)
  }else if(court==='hills'){
    fan(g,s,state,2,267,171)
    fan(g,s,state,1,223,167)
    fan(g,s,state,0,179,176)
  }
  // Keep the water channel and house façades clear.
  if(court==='mice'||court==='bdt'||court==='cutters'){
    const mice=court==='mice'
    fan(g,s,state,1,mice?83:207,mice?218:173)
    fan(g,s,state,2,mice?52:178,mice?232:187)
  }
  // Keep spectators behind the two rows of folding chairs. The Summit's
  // own fan and cooler and the graveyard's lanterns occupy this space.
  if(court==='vatos'){
    fan(g,s,state,4,502,275,cheer)
    fan(g,s,state,7,627,392,cheer)
  }else if(court!=='titans' && court!=='graveyard' && court!=='winterdome'){
    fan(g,s,state,4,court==='alley'?565:558,289)
    if(court!=='junkyard')
      fan(g,s,state,6,602,309)
  }
}
