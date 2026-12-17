import { vec } from '../shared.ts'
import type { Ball, Contact, Hustle, Pair, Player, Snapshot, Vec } from '../shared.ts'
import { clamp, mix } from './pixels.ts'
import type { Gesture } from './hustle.ts'

const ease=(n:number)=>clamp(n)**2*(3-2*clamp(n))
const sides=<T>(fn:(side:number)=>T):Pair<T>=>[fn(-1),fn(1)]

// A catch can be well outside the normal carry position. Show the ball
// at its swept point of contact and pull it to the carrier over 10 ticks.
// The physics view and every release always use the original ball.
export function gatherBall(s:Snapshot):Ball {
  const {ball,tick}=s,id=ball.holder
  if(id==null||ball.setupFoot||ball.scoop||s.players[id].pose!=='catch'||s.stopped)return ball
  for(let i=s.contacts.length-1;i>=0;i--){
    const h=s.contacts[i],age=tick-h.tick
    if(age>=10)break
    if(age<0||h.player!==id||h.kind!=='catch'||h.part!=='hands')continue
    const b=ball.p,t=ease(age/10)
    const difficulty=clamp((Math.hypot(h.before.x,h.before.y,h.before.z)-10)/11+
      .5*Math.abs(b.z-h.p.z)-.4)
    // A hard pass pops up once in the receiver's fingers before settling.
    const bounce=difficulty*.35*Math.sin(Math.PI*ease((age-2)/7))
    return {...ball,p:vec(mix(h.p.x,b.x,t),mix(h.p.y,b.y,t),mix(h.p.z,b.z,t)+bounce)}
  }
  return ball
}

export function reception(p:Player,tick:number,ball:Ball,hit:Contact|undefined,
    local:(v:Vec)=>Vec,cue?:Hustle):Gesture|undefined {
  const held=ball.holder===p.id
  const catchHit=held&&p.pose==='catch'&&hit?.kind==='catch'&&hit.player===p.id&&
    hit.part==='hands'&&tick>=hit.tick&&tick-hit.tick<13?hit:undefined
  if(!catchHit&&(ball.holder!=null||cue?.kind!=='catch'))return
  const b=local(ball.p)
  const age=catchHit?tick-catchHit.tick:0
  const weight=catchHit?1:ease(cue!.amount)
  const reach=weight*(1-ease(age/11))
  const tuck=ease(age/10)
  const incoming=catchHit?.before??ball.v
  const speed=Math.hypot(incoming.x,incoming.y,incoming.z)
  const side=Math.abs(b.x)>.18?Math.sign(b.x):
    p.face.x*incoming.y-p.face.y*incoming.x>=0?1:-1
  const back=ease((.52-b.y)/1.2)
  const wide=ease((Math.abs(b.x)-.44)/1.4)
  const low=ease((3.6-b.z)/2.35)
  // A last-second scoop can arrive down by the shoes. Fold deeper at
  // the waist and reach below the knee without lengthening either arm.
  const deep=ease((1.25-b.z)/.94)
  const high=ease((b.z-4.3)/1.65)
  const attack=catchHit?.action==='steal'||catchHit?.action==='rebound'?1:0
  const hard=clamp((speed-10)/12+.45*attack+.5*(wide+low+high)+.08*(7-p.control))
  const clutch=hard*Math.sin(Math.PI*ease((age-1)/8))
  const one=clamp(Math.max(back,wide,.79*attack,low*.77))*(1-tuck)
  const cushion=Math.sin(Math.PI*age/13)
  // Bring the whole upper body through a long interception instead of
  // leaving the ball floating just outside the forearm's reach.
  const stretch=ease((b.y-2.24)/1.04)*reach
  const forward=clamp(b.y,-1.55,3.25)
  const lean=(.48*low+.43*deep+.18*clamp(forward)-.47*back-.13*high)*reach-.22*cushion+.045*tuck+.23*stretch
  const twist=side*(.53*back+.37*wide+.29*attack)*reach+.13*cushion
  const drop=(.74*low+.34*deep-.13*high)*reach+.12*cushion
  const hands=sides(s=>{
    const trail=s===side?0:1
    const give=trail*(.73*one+.52*clutch)
    const span=mix(.66,.33,weight)+.07*clutch
    const x=clamp(b.x,-1.94,1.94)+s*span
    return vec(mix(x,s*.86,give),mix(forward-.05,1.04,give),
      mix(clamp(b.z-.06,.50,5.97),3.5+side*.18,give)-.16*clutch*(1-trail))
  })
  return {
    lean,tilt:side*(.28*high-.32*low+.19*wide)*reach,twist,drop,
    shift:.13*forward*reach-.14*cushion+.18*stretch,hands,handWeight:weight,
    poles:sides(s=>vec(s*(.27+.51*one),-.65+.71*back,-1)),
    open:sides(s=>clamp((.76*reach+.35*clutch)*(s===side?1:1-one))),
  }
}
