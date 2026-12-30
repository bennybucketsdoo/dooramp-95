import { vec } from '../shared.ts'
import type { Pair, Vec } from '../shared.ts'
import type { Move } from './celebrations.ts'
import type { TeamMove } from './teamCelebrations.ts'
import { clamp, tau } from './pixels.ts'

const sides=(fn:(s:number)=>Vec):Pair<Vec>=>[fn(-1),fn(1)]
const chest=(drop:number,lean:number)=>2.57-drop+Math.sqrt(1.63**2-lean**2)

// Times shared with the flying berries and the two sets of claw marks.
export const toss=.40, catchAt=.74
export const swipes=[.26,.61] as const

export function teamMove(kind:TeamMove,t:number,side:number):Move {
  const rise=(a:number,b:number)=>{
    const f=clamp((t-a)/(b-a))
    return f*f*(3-2*f)
  }
  const beat=(a:number,b:number,c:number)=>rise(a,b)-rise(b,c)
  const arc=(a:number,b:number)=>{
    const f=clamp((t-a)/(b-a))
    return 4*f*(1-f)
  }
  const stance=(width:number,step:number)=>sides(s=>vec(s*width,s*side*step,.22))
  const weight=rise(0,.12)*(1-rise(.87,1))
  const legs=sides(s=>vec(s*.58,s*.09,.22))
  const base={legs,weight,pitch:[0,0] as Pair<number>,lift:0,open:0}

  switch(kind){
    case 'summit': {
      // Titans alternate two beats on the jersey, then punch both fists skyward.
      const one=beat(.09,.19,.28),two=beat(.27,.37,.48)
      const drive=rise(.46,.63),dip=beat(.36,.48,.62)
      const lean=.09+.4*dip-.33*drive,drop=.12+.11*(one+two)+.41*dip-.1*drive
      const shift=-.16*dip,tilt=.10*side*(one-two)
      const hands=sides(s=>{
        const hit=s===side?one:two
        return vec(s*(1.04-1.23*hit+.19*drive),
          shift+lean+.43+.13*hit-.27*drive,chest(drop,lean)-.86+1.06*hit+2.44*drive)
      })
      const lift=.26*beat(.55,.66,.77)
      return {...base,lean,drop,shift,tilt,lift,hands,twist:.19*side*(one-two),
        poles:sides(s=>vec(s*.48,-.89,-.62))}
    }
    case 'crown': {
      // Carry the crown past the face at arm's length before seating it.
      const up=rise(.14,.44),seat=rise(.44,.61),bow=beat(.65,.78,.9)
      const lean=.34-.5*up+.77*bow,drop=.48-.43*up+.2*bow,shift=-.16*(1-up+bow)
      const hands=sides(s=>vec(s*.54,shift+lean+1.14-.91*up+.44*beat(.14,.27,.42)+.73*rise(.87,.94),
        chest(drop,lean)-.56+2.28*up-.32*seat))
      return {...base,lean,drop,shift,hands,twist:0,tilt:0,
        poles:sides(s=>vec(s*.66,-.14,-1.08))}
    }
    case 'bdt': {
      // Teammates mirror the same rolling forearms and diagonal finish.
      const finish=rise(.49,.65),angle=tau*(t-.09)*3.7
      const rock=side*Math.cos(angle)*(1-finish)
      const drop=.18+.25*Math.abs(rock)+.43*finish,lean=.22+.59*finish
      const tilt=.15*rock+.33*side*finish,shift=-.23*finish
      const hands=sides(s=>{
        const point=s===side
        return vec(s*.26*(1-finish)+side*(point?1.23:.17)*finish,
          shift+lean+1.01+s*.44*rock+(point?-1.05:-.32)*finish,
          chest(drop,lean)-.38+s*side*.43*Math.sin(angle)*(1-finish)+(point?2.12:1.36)*finish)
      })
      const twist=.18*rock
      const poles=sides(s=>{
        if(s!==side)return vec(s,-.26,-.63+finish)
        // Bend in the vertical plane to keep the leading elbow in its lane.
        const hand=hands[s===1?1:0]
        return vec(.08*s,hand.z-chest(drop,lean)-s*tilt,shift+lean+s*twist-hand.y)
      })
      return {...base,lean,drop,shift,tilt,hands,twist,open:finish,poles}
    }
    case 'freak': {
      // Fredholers spring from a crouch with horns up and heels kicked back.
      const air=clamp((t-.26)/.47),lift=3.7*air*(1-air)
      const tuck=beat(.27,.5,.71),horns=rise(.20,.38)-rise(.68,.83)
      const dip=beat(.03,.18,.3)+beat(.68,.79,.95)
      const drop=.12+.71*dip,lean=.06+.68*dip-.1*tuck,shift=-.27*dip
      const hands=sides(s=>vec(s*(1.16-.60*horns),
        shift+lean+.47-.63*horns,chest(drop,lean)-.91+2.04*horns))
      const feet=sides(s=>vec(s*(.55+.39*tuck),-.89*tuck,.22+.81*tuck))
      return {...base,legs:feet,drop,lean,shift,hands,tilt:.1*side*tuck,twist:0,lift,
        doublePoint:horns,pitch:[.38*tuck,.38*tuck],poles:sides(s=>vec(s*(1-.9*horns),-.93,-.8))}
    }
    case 'reap': {
      // Reapers unfold from a crossed-arm crouch and reach for the camera.
      const stand=rise(.25,.56),reach=rise(.47,.69)
      const lean=1.01-1.19*stand+.58*reach,shift=-.42+.35*stand
      const drop=1.21-1.16*stand+.14*reach
      const hands=sides(s=>vec(s*(-.44+1.50*reach),
        shift+lean+.58+.72*reach+s*side*.16*(1-reach),
        chest(drop,lean)+.12+.97*reach+.21*s*side))
      return {...base,lean,drop,shift,hands,tilt:side*.10*reach,twist:0,open:reach,
        poles:sides(s=>vec(s*.38,.35,-1))}
    }
    case 'sleigh': {
      // Rock back on two pulls of the reins. On the second the sled takes off.
      const pull=.81*beat(.12,.27,.44)+beat(.45,.63,.84)
      const flight=clamp((t-.49)/.31),lift=2.6*flight*(1-flight)
      const tuck=beat(.5,.64,.79)
      const lean=.4-.96*pull,drop=.65-.37*pull+.21*tuck,shift=-.23+.25*pull
      const hands=sides(s=>vec(s*(.48+.27*pull),
        shift+lean+1.54-.92*pull,chest(drop,lean)-.31+.96*pull))
      const feet=sides(s=>vec(s*.49,.19+1.06*tuck,.22+.78*tuck))
      return {...base,lean,drop,shift,hands,lift,legs:feet,pitch:[-.24*tuck,-.24*tuck],
        tilt:.07*side*pull,twist:0,poles:sides(s=>vec(s*.33,-.49,-1.08))}
    }
    case 'chomp': {
      // The arms form opposing jaws. The knees and shoulders drive each bite.
      const gape=beat(.02,.22,.32)+beat(.37,.62,.72)
      const bite=beat(.21,.34,.47)+beat(.62,.74,.94)
      const drop=.18+.46*bite-.09*gape,lean=.22+.50*bite-.26*gape
      const hands=sides(s=>vec(.10*s,1.69+.48*bite-.64*gape,
        chest(drop,lean)+s*side*(.13+1.27*gape)))
      return {...base,hands,legs:stance(.64,.22),drop,lean,shift:-.22*bite,open:1,
        tilt:.09*side*gape,twist:0,poles:sides(s=>vec(.81*s,-.55,.31*s*side))}
    }
    case 'harvest': {
      // Pick by one shoe, toss over the head and catch with the other hand.
      const pick=beat(0,.19,toss),catchDip=beat(catchAt,.82,.94)
      const throwUp=rise(.19,toss)-rise(.43,.65)
      const catchUp=rise(.45,.70)-rise(.81,.98)
      const lean=.11+.98*pick+.33*catchDip,shift=-.42*pick
      const drop=.13+1.11*pick+.38*catchDip
      const tilt=.24*side*(throwUp-pick-catchUp)
      const hands=sides(s=>{
        const up=s===side?throwUp:catchUp
        return vec(s*(.81+.23*up),shift+lean+.45+.45*up,
          chest(drop,lean)+s*tilt-1.14+1.55*up-(s===side?.34:-.74)*pick)
      })
      return {...base,hands,legs:stance(.63,.19),drop,lean,shift,tilt,twist:.13*side*pick,
        open:rise(.34,toss)-rise(catchAt,.79),poles:sides(s=>vec(.23*s,-.18,-.91))}
    }
    case 'hop': {
      // A deep squat springs into a tucked leap, then a short rebound.
      const load=beat(0,.13,.22)+beat(.57,.64,.69)+beat(.84,.91,1)
      const tuck=beat(.22,.39,.57)+.63*beat(.69,.76,.84)
      const lean=.18+.71*load+.22*tuck,drop=.10+1.04*load+.26*tuck
      const legs=sides(s=>vec(s*(.61+.39*tuck),.09*s*side-.48*tuck,.22+1.04*tuck))
      const hands=sides(s=>vec(s*(.75+.43*tuck),.73+.81*tuck-.48*load,
        chest(drop,lean)-1.23+.98*tuck))
      return {...base,hands,legs,drop,lean,shift:-.41*load,tilt:0,twist:0,
        lift:1.34*arc(.22,.57)+.55*arc(.69,.84),pitch:[.78*tuck,.78*tuck],
        poles:sides(s=>vec(.60*s,.44,.87))}
    }
    case 'scoot': {
      // Keep one foot on the deck. The pushing foot sweeps back and recovers.
      const push=beat(.12,.32,.51)+beat(.51,.70,.89)
      const bend=beat(.02,.15,.30)+beat(.38,.51,.67)
      const bank=beat(.08,.34,.54)-beat(.54,.75,.95)
      const tilt=.25*side*bank,lean=.42+.37*push,drop=.20+.23*bend
      const legs=sides(s=>s===side?vec(.34*s,.21*bend-1.53*push,.22+.81*push):vec(.20*s,.16,.22))
      const hands=sides(s=>vec(.58*s+.35*tilt,1.22+.17*push+.11*s*side*bank,
        3.48-.17*bend+s*tilt))
      const kick=.86*push
      return {...base,hands,legs,drop,lean,shift:-.10,tilt,twist:.09*side*bank,lift:.04*push,
        pitch:side>0?[0,kick]:[kick,0],poles:sides(s=>vec(.49*s,-.60,-.88))}
    }
    case 'gallop': {
      // Rear with both fists up, then alternate high steps on two bounds.
      const rear=beat(.05,.26,.46),first=beat(.46,.54,.62),last=beat(.62,.72,.82)
      const land=beat(.36,.41,.46)+beat(.82,.88,.96)
      const lean=.17-.58*rear+.19*(first+last),drop=.14+.43*land
      const step=side*(rear-first+last)
      const legs=sides(s=>{
        const knee=s===side?rear+last:first,trail=s===side?first:last
        return vec(.43*s,.10*s*side+.85*knee-.84*trail,.22+1.36*knee+.53*trail)
      })
      const hands=sides(s=>vec(.70*s,1.08-.08*rear-.33*s*step,
        chest(drop,lean)-.60+1.24*rear-.34*s*step))
      return {...base,hands,legs,drop,lean,shift:.10*rear,tilt:-.11*step,twist:-.12*step,
        lift:.56*arc(.05,.46)+.32*arc(.46,.62)+.46*arc(.62,.82),
        pitch:[.46*Math.max(0,-step),.46*Math.max(0,step)],poles:sides(s=>vec(.59*s,-.51,-1))}
    }
    case 'claws': {
      // Reach high, slash across the jersey and recoil into the second swipe.
      const rake=(start:number)=>rise(start,start+.14)-rise(start+.17,start+.32)
      const a=rake(swipes[0]),b=rake(swipes[1])
      const turn=side*(a-b),lean=.24+.42*(a+b),drop=.20+.41*(a+b)
      const hands=sides(s=>{
        const swipe=s===side?a:b
        const high=s===side?beat(.04,swipes[0],.40):beat(.39,swipes[1],.75)
        return vec(s*(.87+.24*high-1.31*swipe),1.02+.47*swipe,
          chest(drop,lean)-.59+1.63*high-.27*swipe)
      })
      return {...base,hands,legs:stance(.74,.24),lean,drop,shift:-.21*(a+b),open:1,
        tilt:-.19*turn,twist:.32*turn,poles:sides(s=>vec(.28*s,.15,-1))}
    }
  }
}
