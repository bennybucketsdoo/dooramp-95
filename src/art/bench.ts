import type { Court } from '../courts.ts'
import { HZ, PRESET } from '../preset.ts'
import type { Player, Snapshot, Team, TeamId } from '../shared.ts'
import { chair, pipe } from './crowd.ts'
import { c, clamp, colors, lerp, point, tint, tones } from './pixels.ts'
import type { Pixels } from './pixels.ts'
import { projectWorld } from './projection.ts'

const shoe=colors('142035 475575 87969d b9c8cc efece3 fffce9')
const shadow=c('0d162c')
const digits=[0x7b6f,0x2c97,0x73e7,0x73cf,0x5bc9,0x79cf,0x79ef,0x7249,0x7bef,0x7bcf]
const profile=[
  '..hhhhh..','.hjjjhhh.','hhjjhhhhh','h55hhhhhH',
  '454433hhH','3e3432HHH','43432232H','.3232211.',
  '.212211..','..111....',
]

/** The camera shows three chairs per team. On a long bench change who's in
 * view between periods. Reserve identity always comes from that exact frame. */
export function benchState(s:Snapshot,team:TeamId){
  const reserves=s.players.filter(p=>!p.active&&p.team===team)
  const start=reserves.length>3?((s.period-1)*3)%reserves.length:0
  const seats=reserves.length<=3?reserves:reserves.slice(start).concat(reserves.slice(0,start)).slice(0,3)
  const final=s.phase==='final',won=final&&s.winner===team
  const late=s.mode==='classic'?Number(Math.max(...s.score)>=PRESET.classicTarget-1):
    s.period>=4?clamp((15*HZ-s.clock)/24):0
  const stand=!final && Math.abs(s.score[0]-s.score[1])<=3?late:0
  let since=Infinity,big=won
  if(!final)for(let i=s.events.length-1;i>=0;i--){
    const e=s.events[i],age=s.tick-e.tick
    if(age<0)continue
    if(age>=176 || e.stat==='void'||e.kind==='restart')break
    if(e.kind!=='score')continue
    if(e.team===team){
      since=age
      big=e.value===3 || (s.mode!=='classic'&&s.clock===0)
    }
    break
  }
  return {seats,stand,since,big,won}
}

function reserve(g:Pixels,p:Player,team:Team,state:ReturnType<typeof benchState>,
    x:number,y:number,scale:number,tick:number,seat:number,look:number){
  const {since,big,stand,won}=state
  const t=since-6-seat*5
  const reaction=won?1:clamp(t/18)*clamp((156-t)/34)
  const rise=Math.max(stand,big?reaction:0)
  const rest=1-rise,cheer=big?reaction:0
  const beat=tick*.11+p.number
  const bounce=Math.abs(Math.sin(beat*.77))
  const ears=team.logo==='mice'||team.logo==='mice25'
  const roll=team.logo==='bobblers'
  const jump=roll?0:cheer*6*bounce
  const at=(u:number,v:number)=>point(x-scale*u,y+scale*v)
  const jersey=tones(c(team.color)),trim=tones(c(team.trim)),ink=c(team.ink)
  const skin=tones(c(p.skin),c('371b2a'),c('ffdfb4'))
  const hair=tones(c(p.hair),c('0d0c1c'),c('b09874'))
  // Give the Bobblers a slower, shared lift than the other teams' jumps.
  const scoop=roll&&cheer?cheer*(won?.8:.5+.5*Math.cos((t-20)*.069)):0
  const hip=-19-15*rise-jump+6*scoop
  const h=hip-18+Math.sin(tick*.049+p.number)+scoop*7
  const lean=4*rest+2*rise+8*scoop
  g.filterOval(x-2,y+1,12,4,col=>tint(col,shadow,.38))
  chair(g,at,trim)
  for(const side of [-1,1]){
    const thigh=at(4*side,hip)
    const knee=at(6*side+9*rest+5*scoop,hip+15*rise-5*scoop)
    const ankle=at(7*side+8*rest,-3-jump)
    pipe(g,knee,ankle,skin,3)
    pipe(g,lerp(knee,ankle,.6),ankle,shoe,3)
    pipe(g,ankle,at(7*side+8*rest+5,-2-jump),shoe,3)
    pipe(g,thigh,lerp(thigh,knee,.74),trim,5)
    pipe(g,thigh,lerp(thigh,knee,.60),jersey,5)
  }
  pipe(g,at(0,hip),at(lean,h),jersey,11)
  g.line(at(-7,hip),at(7,hip),trim[3],2)
  g.line(at(lean-5,h-4),at(lean+4,h-4),trim[3],2)
  const num=String(p.number)
  const center=at(lean*.6,(hip+h)*.5)
  for(let i=0;i<num.length;i++){
    const bits=digits[Number(num[i])]
    for(let j=0;j<15;j++)if(bits&(1<<(14-j)))
      g.put(center.x-num.length*2+1+i*4+j%3,center.y-2+Math.floor(j/3),ink)
  }
  // Track the ball with a small head turn and look up on high lobs.
  const head=at(lean+2,h-9+look)
  const palette:Record<string,number>={h:hair[3],H:hair[1],j:hair[4],e:shadow}
  for(let row=0;row<profile.length;row++)for(let col=0;col<9;col++){
    const key=profile[row][col]
    if(key!=='.')g.put(head.x+col-4,head.y+row-4,palette[key]??skin[Number(key)])
  }
  if(p.number%4===1||p.ben)g.span(head.x-4,head.x+4,head.y-1,shoe[4])
  const clap=reaction*(.5+.5*Math.cos(beat*1.6))
  for(const side of [-1,1]){
    const shoulder=at(side*8+lean,h)
    const elbow=at(side*(10+cheer*3)+lean,h+11-10*(roll?0:cheer)-4*reaction)
    const idle=at(side*(7-6*clap)+6*rest+lean*.4,hip+2-14*reaction)
    const high=ears?at(lean+side*9,h-12):roll?at(lean+side*4+7,hip+16*scoop-10):
      at(side*(10+Math.cos(beat+side)*4),h-14-4*bounce)
    const palm=lerp(idle,high,cheer)
    pipe(g,shoulder,elbow,skin,3)
    pipe(g,elbow,palm,skin,3)
    if(side===1||p.number%2===0){
      const cuff=lerp(elbow,palm,.74)
      g.oval(cuff.x,cuff.y,1.5,1,shoe[4])
    }
    if(ears&&cheer>.8)g.oval(palm.x,palm.y-1,2,3,skin[4])
  }
}

/** Like the audience, bench reactions use only stored game time and events. */
export function drawBench(g:Pixels,s:Snapshot,court:Court){
  const patio=court==='vatos'
  const ball=projectWorld(s.ball.p)
  for(const team of [0,1] as const){
    const state=benchState(s,team)
    for(let i=0;i<state.seats.length;i++){
      const j=i-(state.seats.length-1)/2
      const x=patio?542+52*team+j*16:509+80*team+j*25
      const y=patio?282+(x-542)*1.05:301+68*team+j*21
      const look=clamp((ball.y-y+47)/65,-2,2)
      reserve(g,state.seats[i],s.teams[team],state,x,y,patio?.60:.81,s.tick,i,look)
    }
  }
}
