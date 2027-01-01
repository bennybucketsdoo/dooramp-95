import type { Court } from '../courts.ts'
import { crowdState } from '../game/atmosphere.ts'
import type { Player, Snapshot, Team, TeamId } from '../shared.ts'
import { appearance } from './appearance.ts'
import { maskFabric } from './headwear.ts'
import { wolfPalette } from './wolf.ts'
import { chair, mouseEar, pipe, reaction } from './crowd.ts'
import { c, clamp, colors, lerp, point, tau, tint, tones } from './pixels.ts'
import { Pixels } from './pixels.ts'
import { courtProject } from './projection.ts'

const shoe=colors('142035 475575 87969d b9c8cc efece3 fffce9')
const shadow=c('0d162c')
const digits=[0x7b6f,0x2c97,0x73e7,0x73cf,0x5bc9,0x79cf,0x79ef,0x7249,0x7bef,0x7bcf]
const profile=[
  '..hhhhh..','.hjjjhhh.','hhjjhhhhh','h55hhhhhH',
  '454433hhH','3e3432HHH','43432232H','.3232211.',
  '.212211..','..111....',
]
const scalp=[
  '..44432..','.4554332.','455544332','455443321',
  '454433321','3e3432231','434322321',...profile.slice(7),
]
const mask=[
  '...smm...','..smmmbb.','.sddddbbb','mbdyydmbb',
  'mboddydmb','mbddyodmb','mbdoddmbb','.bddddmb.',
  '.bdyddmb.','..bodmb..','...bmb...',
]
// The reserves face left. These small silhouettes sit over the same profile
// as the original bench, even as a player stands or looks up at a lob.
const cuts={
  short:[],
  tousled:['....j...j..','.h.hjh.hh..','..hjhjhhhjH','hjhhjjhhhH.','.hjhhhhHhHH','hh.h.hhHHH.','...H....HH.'],
  crop:['..j..jh.h..','.hhjjhjhh..','.hjjhHhhhH.','..hHj.hHHH.','...H...HHH.','.......HHH.'],
  fringe:['....hhhhhh.','..hjjhhhhhh','.hjhhhhhhHH','hhhhhhhhhHH','.hhhhhhHHHH','hhHhHhHHHH.','.H.H.HHHHH.'],
  swept:['..j.kj.j...','..hkjjkjjhh','.hjkjjhhjh.','.jjjhhhHhhH','..hh..hHHH.','......HHHH.'],
  slick:['...hhhhh...','..jhjhjhh..','.hjhjhhhhH.','.hhHHHHHHH.','...11222HH.','.....2211H.'],
  parted:['...jjjjh...','..jkkjHjh..','.jjjhhHhhH.','.hhhhhHHHH.','..HH...1HH.','........HH.'],
  curly:['...jh..j...','.hkjjhjhhj.','hjhhkjhhjhh','.hjhhhhhhHH','hHhjhHhhHhH','h.hhHhHHHH.','..H..H.HHH.'],
  curlyFade:['...jj.jh...','.jkjhjhjjh.','.hjjhhjhHH.','..hHhhhHH..','...H..22H..','......211..'],
  feathered:['...jhhjh...','..jhHjhhh..','.jh..hjhhh.','.hH..hjjhH.','.h....hhHH.'],
  bangs:['..jjjjh....','.jjjhhhhhh.','.jhhhhhhhH.','.hhHhhHhHH.','.h.H.hHHHH.','......HHHH.'],
  waves:['...h..jh...','..jhj.hhh..','.jjh.jjhhh.','.hh.hjhhhH.','hh...hhhHHH','H....HHhHH.','....HH.HHH.'],
  side:['....jjhh...','..jjjjhhh..','.jjhhhhhHH.','.hhhHHHhHH.','.HH....HHH.','.......HHH.'],
  shag:['.....jj....','..jjhjjjh..','.jjjhhhjjh.','kjhhhhhhhHH','jjhhHHhhHHH','hhHHhhhHHHH','.HH.H.HHHH.'],
  long:['....jjjj...','..jjh.jjhh.','.jjh..jjhhH','.hh..jjhhhH','hh...jhhHHh','h...hjhHHHh'],
  coils:['...jjhh....','..jjhjhhH..','.jhjhhhhhH.','.hhhhhHhHH.','.hH...HHHH.','......HHHH.'],
  bushy:['...jh.jjh..','.jhjhjhjjh.','hjjhhjjhhjh','jjhhjjhhHhh','hjhhHhHhhHH','hHhjhhHhHHH','HhHjHhhHHhH','.H.H.HhHHHH'],
  mullet:['..jhjhh....','.jjjhhjhhh.','hjhhhhhhhhH','.hhhHhhHhhH','.hHhHHHhHHH','..H..HHHHHH'],
  brush:['..j.jjjjh..','.kjjjhhhhh.','.jjhhhhhHH.','..hhhHHHHH.','.......HHH.'],
  spikes:['.....j..j..','..j.jhj.hj.','hjkjjjhjhhH','.jjjhhjhHH.','jjhhhHhhHH.','.hhhh.HHHH.','h..H...HHH.','.......HHH.'],
  curtains:['...jjjj....','..jh..jjhh.','.jh..hjjhhH','.h...jhhhHH','.h..hjhhhHH'],
  flow:['....jkkjj..','..jjkkjjjh.','.jkjjjhhhjh','.j..jkhjhhH','....jkhjhhH','....jkhjhhH'],
  bald:[],
  receding:['......jh...','..j.....hh.','.......jhH.','.......hHH.','.......hHH.'],
  bowl:['...kjjjh...','..kjjjhhh..','.jjjhhhhhH.','jjjhhhhhhHH','hhhhhHHHHHH','.......HHHH'],
}
// Side locks extending below eye level sit in front of the near shoulder.
const locks:Partial<Record<keyof typeof cuts,string[]>>={
  feathered:['.H.....hhH.','......hhHH.','.......hhHH','........H.H'],
  flow:['j...jkHjhhH','h...jkhjhhH','h...jkHjhhH','h....jkjhhH','h....jkhjhhH',
    'H.....hkjjhH','H......hkjhhH','........hjkjhH','.........jkjhH','..........jhjhH',
    '...........HjkhH','............HjkhH','.............HjhH','.............HhH','.............H.H'],
  long:['h...hjhhhHH','H...hjhhhHH','H...hhhHHhH','h....hHHhhH','hh...hhHhH.','.H...hhHhH.','.....hHHhhH','......HHhH.','.......H..H'],
  curtains:['h...hjhhhHH','h...hjhhhHH','H...hhhHHHH','.....hhHHH.','.....hHHHH.','......HHH..'],
  bushy:['H.....HhHHh','......hHHhH','.......HHH.','........H..'],
  mullet:['......HhhhH','......hHhHH','......HHhHH','......HHhH.','.......HHhH','.......H.H.'],
  waves:['......HHHH.','.......HHhH','........H..'],
  shag:['......hhHH.','.......HHH.','.......HH..'],
}
// Small swatches anchored at the side of a reserve's head. The last two
// entries in each row are offsets relative to the center of the face.
const accents={
  split:[['..yy','yyyw','yywy','yyy.','y.y.'],0,-5],
  silver:[['.s.','sj.','.ss','.s.'],0,-4],
  copper:[['.oo','oo.'],-3,-4],
  zigzag:[['rrr','.r.','rrr'],-4,-4],
  crown:[['y..y..y','yyyyyyy'],-3,-6],
  fin:[['...h','..jh','.jhh','jhhh'],-1,-8],
  steps:[['..22','.22.','22..'],1,-2],
  slash:[['..s','.s.','s..'],1,-2],
  wick:[['.w','ww','w.'],-3,-4],
  tips:[['.y..y..y','y..y..y.'],-4,-6],
  patch:[['.yy.','ywy.','yy..'],-3,-4],
  cowlick:[['.jjh','j..h','...H'],-3,-8],
} as const
const durag=[
  '...dddd...','..dmmbdd..','.dmbbdbdd.','dbbbbdbddd','dddddddddd',
  '.......ddbdd','.........ddbd','..........dbdd','..........d.bd',
  '..........dd.','...........d.',
]
const baseballCap=['.....ddddd..','....bbbbbdd.','...dyrrbbddd','...dywwbbddd','dddddddddddd']
const fabric={d:c('090d18'),b:c('252e43'),m:shoe[1],s:shoe[3],w:shoe[5],
  o:c('e58248'),r:c('e7403a'),y:c('ffcf56')}
const cap=colors('eb3849 ffd744 2672db 26bf69')
const rotor=colors('fff49a ffb51b')
const builds={
  small:{span:.84,height:.82,chest:9,limb:2},
  standard:{span:1,height:1,chest:11,limb:3},
  heavy:{span:1.22,height:1,chest:14,limb:4},
  extraHeavy:{span:1.42,height:1,chest:17,limb:5},
}

/** The camera shows three chairs per team. On a long bench change who's in
 * view between periods. Reserve identity always comes from that exact frame. */
export function benchState(s:Snapshot,team:TeamId,crowd=crowdState(s)){
  const reserves=s.players.filter(p=>!p.active&&p.team===team)
  const start=reserves.length>3?((s.period-1)*3)%reserves.length:0
  const seats=reserves.length<=3?reserves:reserves.slice(start).concat(reserves.slice(0,start)).slice(0,3)
  const won=crowd.kind==='win'&&crowd.team===team
  const since=crowd.kind==='score'&&crowd.team===team?crowd.age:Infinity
  const big=crowd.big&&crowd.team===team
  const stand=clamp((crowd.tension-.35)*10)
  return {seats,stand,since,big,won,crowd}
}

function reserve(g:Pixels,p:Player,team:Team,state:ReturnType<typeof benchState>,
    x:number,y:number,scale:number,tick:number,seat:number,look:number){
  const {crowd,stand,won}=state
  const {cheer,shock,burst,whistle,tension,wave,watch,gasp,applause}=reaction(crowd,p.team,seat)
  // The middle reserve springs up first on routine plays. The rest clap
  // from their seats until the game gets close or the whole bench erupts.
  const leap=burst||seat===1?cheer:wave
  const rise=Math.max(clamp(stand*1.4-seat*.2),leap,whistle&&seat===1?shock:0,
    watch*(seat===1?.9:.45),applause*(seat===0?.84:.35))
  const rest=1-rise
  const beat=tick*.11+p.number
  const bounce=Math.abs(Math.sin(beat*.77))
  const ears=team.logo==='mice'||team.logo==='mice25'
  const roll=team.logo==='bobblers'
  const jump=roll?0:Math.max(leap*(burst?6:2)*bounce,6*wave)
  const style=appearance(p,team)
  const {span,height,chest,limb}=builds[style?.build??'standard']
  // The chair stays fixed. Scale around the seat while sitting, then around
  // the feet as the reserve stands. Keep jumps and lateral lean independent.
  const seatAt=(u:number,v:number)=>point(x-scale*u,y+scale*v)
  const at=(u:number,v:number)=>seatAt(u*span,v*height-(19*rest+jump)*(1-height))
  const jersey=tones(c(team.color)),trim=tones(c(team.trim)),ink=c(team.ink)
  const skin=style?.mask?maskFabric:tones(c(style?.skin??p.skin),c('371b2a'),c('ffdfb4'))
  const hair=tones(c(style?.hair??p.hair),c('0d0c1c'),c('b09874'))
  // Give the Bobblers a slower, shared lift than the other teams' jumps.
  const scoop=roll&&leap?leap*(.5+.5*Math.cos((crowd.age-36-seat*4)*.069)):0
  const worry=Math.max(shock*(whistle?1:.75),gasp)
  const sway=ears?leap*Math.sin(beat*.7)*1.6:0
  const hip=-19-15*rise-jump+6*scoop
  const h=hip-18+Math.sin(tick*.049+p.number)+scoop*7+worry*3
  const lean=(4*rest+2*rise+8*scoop+sway+worry*3+tension*(1-leap)*2+watch*4)/span
  g.filterOval(x-2,y+1,12,4,col=>tint(col,shadow,.38))
  chair(g,seatAt,trim)
  for(const side of [-1,1]){
    const thigh=at(4*side,hip)
    const knee=at(6*side+9*rest+5*scoop,hip+15*rise-5*scoop)
    const ankle=at(7*side+8*rest,-3-jump)
    pipe(g,knee,ankle,skin,limb)
    pipe(g,lerp(knee,ankle,.6),ankle,shoe,3)
    pipe(g,ankle,at(7*side+8*rest+5,-2-jump),shoe,3)
    pipe(g,thigh,lerp(thigh,knee,.74),trim,limb+2)
    pipe(g,thigh,lerp(thigh,knee,.60),jersey,limb+2)
  }
  // Widen the jersey without letting the rounded stroke reach above the neck.
  const inset=Math.max(0,chest-builds.standard.chest)/(2*scale)
  pipe(g,at(0,hip-inset),at(lean,h+inset),jersey,chest)
  g.line(at(-7,hip),at(7,hip),trim[3],2)
  g.line(at(lean-5,h-4),at(lean+4,h-4),trim[3],2)
  if(style?.necklace){
    const chain=at(lean+2,h+3)
    g.line(at(lean+5,h-3),chain,shadow)
    g.line(at(lean-4,h-3),chain,shadow)
    g.put(chain.x,chain.y,shoe[4])
  }
  const num=String(p.number)
  const center=at(lean*.6,(hip+h)*.5)
  for(let i=0;i<num.length;i++){
    const bits=digits[Number(num[i])]
    for(let j=0;j<15;j++)if(bits&(1<<(14-j)))
      g.put(center.x-num.length*2+1+i*4+j%3,center.y-2+Math.floor(j/3),ink)
  }
  // Track the ball with a small head turn and look up on high lobs.
  const head=at(lean+2,h-9+look)
  const palette:Record<string,number>={...fabric,h:hair[3],H:hair[1],j:hair[4],k:hair[5],e:shadow}
  const stamp=(rows:readonly string[],u:number,v:number,tones=skin)=>{
    for(let row=0;row<rows.length;row++)for(let col=0;col<rows[row].length;col++){
      const key=rows[row][col]
      if(key!=='.')g.put(head.x+u+col,head.y+v+row,palette[key]??tones[Number(key)])
    }
  }
  if(style?.mask)stamp(mask,-4,-5)
  else if(style?.wolf)stamp([
    '...1.....1..','...21...21..','...2333261..','..23223221..',
    '..343322221.','..100233221.','..070344321.','004545434332',
    '05555544321.','..00444321..','...454331...','.....22.....',
  ],-7,-7,wolfPalette)
  else stamp(style?.cut==='bald'||style?.cut==='receding'?scalp:profile,-4,-4)
  if(style&&!style.mask&&!style.wolf){
    const {x,y}=head
    const cut=cuts[style.cut]
    stamp(cut,-5,1-cut.length)
    const strands=locks[style.cut]
    if(strands)stamp(strands,-5,1)
    if(style.cut==='flow'){
      // Keep the brow and jaw clear of the long hair in profile.
      stamp(['HHh..','3e332','44332','33222','23321','12221'],-4,0)
    }
    if(style.accent){
      const [rows,u,v]=accents[style.accent]
      stamp(rows,u,v)
    }
    if(style.headband){
      const band=c(style.headband)
      g.span(x-5,x+5,y-1,band)
      g.span(x-4,x+2,y-2,tint(band,shoe[5],.42))
    }
    if(style.beard==='salt'){
      g.span(x-3,x-1,y+3,hair[1])
      g.span(x-3,x+2,y+4,shoe[1])
      g.span(x-2,x+1,y+5,shoe[2])
      g.put(x-2,y+4,shoe[3]);g.put(x+1,y+3,shoe[2])
    }else if(style.beard==='shadow')g.span(x-3,x-1,y+3,skin[0])
    else if(style.beard==='moustache')stamp(['jhjh','...h'],-4,3)
    else if(style.beard==='horseshoe')stamp(['HhhH','...H','...H'],-3,3)
    else if(style.beard==='full')stamp(['......H','.....hH','Hhh..hH','h...hhH','hjhhHH.','.HHH...'],-3,1)
    else if(style.beard==='stubble'){
      const scruff=tint(hair[2],skin[2],.5)
      g.span(x-2,x+1,y+4,scruff)
      g.span(x-2,x,y+5,scruff)
      g.put(x+2,y+3,scruff)
    }
    if(style.glasses==='round')stamp(['.ddd.....','dw33ddddd','d3e3d....','d333d....','.ddd.....'],-5,-1)
    else if(style.glasses==='sport')stamp(['mbbbbbbb','dwsbdd..','.dddd...'],-5,0)
    else if(style.glasses){
      const dark=style.glasses==='dark'
      const frame=dark||style.glasses==='black'?shadow:style.glasses==='clear'?shoe[3]:shoe[1]
      g.span(x-5,x+2,y,frame)
      g.rect(x-5,y+1,4,2,frame)
      if(style.glasses==='clear')g.put(x-2,y+1,skin[3])
      g.put(x-4,y+1,dark?shoe[2]:shoe[5])
      if(!dark)g.put(x-3,y+1,shadow)
    }
    if(style.hat==='propeller'){
      g.oval(x,y-4,5,2.75,cap[0])
      for(let i=1;i<4;i++)g.rect(x-4+i*2,y-6,2,4,cap[i])
      g.span(x-6,x+4,y-2,shadow)
      g.span(x-6,x-1,y-3,cap[0])
      g.rect(x,y-9,1,3,shoe[2])
      const angle=(tick%48)*tau/48
      const dx=5*Math.cos(angle),dy=1.4*Math.sin(angle)
      const hub=point(x,y-9)
      g.line(hub,point(x-dx,hub.y-dy),rotor[0])
      g.line(hub,point(x+dx,hub.y+dy),rotor[1])
      g.put(hub.x,hub.y,cap[0])
    }
    if(style.hat==='durag')stamp(durag,-5,-5)
    if(style.hat==='cap')stamp(baseballCap,-7,-6)
    if(style.hat==='coonskin')stamp([
      '..3434332...','.434333322..','34323232212.','232221212111',
      '.12111111.21','..........43','..........32','.........110',
      '.........210','.........432','.........321','..........1.',
    ],-5,-6,colors('2b2023 543d34 855d42 b18b64 d3b587'))
  }else if(!style&&(p.number%4===1||p.ben)){
    g.span(head.x-4,head.x+4,head.y-1,shoe[4])
  }
  if(!style?.mask&&(worry>.5||cheer>.6||watch>.68||applause>.6))
    g.rect(head.x-3,head.y+3,2,1,cheer>.6||applause>.6?shoe[5]:shadow)
  const clap=crowd.close&&!crowd.action&&applause?applause:Math.max(cheer,applause)*(.5+.5*Math.cos(beat*1.6))
  for(const side of [-1,1]){
    const shoulder=at(side*8+lean,h)
    const pump=seat===1&&side===-1&&!won&&!ears
    const pointOut=seat===1&&side===1
    const elbow=at(side*(10+leap*3)+lean,h+11-(roll||pump?0:12*leap)-4*cheer-7*worry-
      watch*(pointOut?9:4)-applause*3)
    const idle=at(side*(7-6*clap)+6*rest+lean*.4,hip+2-14*Math.max(cheer,applause)-5*tension)
    const high=ears?point(head.x-side*7,head.y-3+side*sway):
      roll?at(lean+side*4+7,hip+16*scoop-10):pump?at(-6,hip-8):
      at(side*(10+Math.cos(beat+side)*4),h-14-4*bounce)
    const alarm=seat===1&&whistle?at(lean+side*16,h-4):
      seat===2?point(head.x-4-side*2,head.y+6):point(head.x-side*4,head.y-3)
    const ready=pointOut?at(lean+23,h+look*5):point(head.x-4-side*2,head.y+6)
    let palm=lerp(lerp(lerp(idle,ready,watch),high,leap),alarm,Math.max(shock,gasp))
    if(wave&&!roll&&!ears)palm=lerp(palm,at(lean+side*11,h-18),wave)
    pipe(g,shoulder,elbow,skin,limb)
    pipe(g,elbow,palm,skin,limb)
    if(style?.bloodiedHands)g.oval(palm.x,palm.y,2.2,2.2,c('bf1122'))
    if(side===1||p.number%2===0){
      const cuff=lerp(elbow,palm,.74)
      g.oval(cuff.x,cuff.y,1.5,1,style?.wristband?c(style.wristband):shoe[4])
    }
    if(ears&&leap>.7)mouseEar(g,palm,-side,skin,scale>.7?3:2)
  }
}

// The front row at Winterdome is right next to the playing surface.
// Enlarge the entire bench sprite, including the individual face masks,
// jersey numbers and chair details drawn at a fixed pixel size.
let nearBench:Pixels|undefined
function courtside(g:Pixels,s:Snapshot,crowd:ReturnType<typeof crowdState>){
  const strip=nearBench??=new Pixels(156,210)
  strip.a.fill(0)
  const scale=1.12,left=399,top=218
  const ball=courtProject(s,s.ball.p)
  for(const team of [0,1] as const){
    const state=benchState(s,team,crowd)
    state.seats.forEach((p,i)=>{
      const j=i-(state.seats.length-1)/2
      // Stagger the two rows so a standing reserve never hides the goal.
      const x=team===0?104+j*25:64+j*24
      const y=team===0?111+j*8:137+j*17
      const look=clamp(((ball.y-top)/scale-y+47)/65,-2,2)
      reserve(strip,p,s.teams[team],state,x,y,.81,s.tick,i,look)
    })
  }
  for(let j=0;j<strip.h*scale;j++){
    const row=Math.floor(j/scale)*strip.w,dest=(top+j)*g.w+left
    for(let i=0;i<strip.w*scale;i++){
      const color=strip.a[row+Math.floor(i/scale)]
      if(color)g.a[dest+i]=color
    }
  }
}

/** Like the audience, bench reactions use only stored game time and events. */
export function drawBench(g:Pixels,s:Snapshot,court:Court,crowd=crowdState(s)){
  if(court==='winterdome')return courtside(g,s,crowd)
  const patio=court==='vatos'
  const ball=courtProject(s,s.ball.p)
  for(const team of [0,1] as const){
    const state=benchState(s,team,crowd)
    for(let i=0;i<state.seats.length;i++){
      const j=i-(state.seats.length-1)/2
      // The uphill end of each row starts below the nearest dome foot.
      // Keep the downhill end fixed above the score and replay prompts.
      const x=patio?546+45*team+j*15:506+83*team+j*22
      const y=patio?282+(x-542)*1.05:team===0?307+j*17:382+j*14
      const look=clamp((ball.y-y+47)/65,-2,2)
      reserve(g,state.seats[i],s.teams[team],state,x,y,patio?.60:.81,s.tick,i,look)
    }
  }
}
