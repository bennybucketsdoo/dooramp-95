import { vec } from '../shared.ts'
import type { Pair, Vec } from '../shared.ts'
import { clamp, tau } from './pixels.ts'
import { teamMove } from './teamMoves.ts'
import { groupMove, type TeamMove } from './teamCelebrations.ts'

export type Celebration=TeamMove|'boulder'|'ears'|'doublePump'|'pump'|'spread'|'point'|'doublePoint'|'cool'|'five'|'vatos'|'fnphtw'|'babyOil'
export type StageMove=Celebration|'chairToss'|'duck'

export interface Move {
  lean:number; tilt:number; twist:number; drop:number; shift:number; lift:number
  hands:Pair<Vec>; legs:Pair<Vec>; pitch:Pair<number>; poles?:Pair<Vec>
  weight:number; open:number; doublePoint?:number
}

const sides=(fn:(s:number)=>Vec):Pair<Vec>=>[fn(-1),fn(1)]

// Both the wrist target and previously released drops use this same path.
export function oilGesture(t:number,side:number){
  const smooth=(x:number)=>clamp(x)**2*(3-2*clamp(x))
  const lift=smooth((t-.04)/.15)-smooth((t-.8)/.15)
  const tip=smooth((t-.16)/.12)-smooth((t-.73)/.12)
  const sweep=Math.sin(tau*(t-.39)*2.35)*tip
  const hand=vec(side*(.76+.55*lift+.39*sweep),.32+.53*lift,2.62+1.61*lift-1.04*tip+.12*sweep)
  const angle=.08+2.55*tip+.16*sweep
  return {hand,lift,tip,angle,sweep,visible:smooth((t-.065)/.08)-smooth((t-.86)/.09)}
}

// One timeline for the player's pose and the hand-held artwork. Only the
// celebration clock advances it, including when the replay runs in reverse.
export const salutes=[.40,.56,.72] as const
export function flourish(t:number) {
  const ease=(start:number,duration:number)=>{
    const f=clamp((t-start)/duration)
    return f*f*(3-2*f)
  }
  const raised=ease(.16,.21)-ease(.78,.16)
  const visible=ease(.135,.10)-ease(.85,.085)
  const wave=tau*(t-.31)*4.15
  const pulse=t>=salutes[2]?salutes[2]:t>=salutes[1]?salutes[1]:salutes[0]
  const age=t-pulse
  const kick=ease(pulse,.018)-ease(pulse+.018,.068)
  return {raised,visible,wave,kick,age}
}

// Targets use the rig's local feet. The hip is at (0, shift, 2.62-drop).
// Lift moves the whole sprite while the physical soles stay in the replay.
export function celebration(kind:StageMove,t:number,side=1):Move {
  if(groupMove(kind))return teamMove(kind,t,side)
  const rise=(a:number,b:number)=>{
    const x=clamp((t-a)/(b-a))
    return x*x*(3-2*x)
  }
  const beat=(start:number,peak:number,end:number)=>rise(start,peak)-rise(peak,end)
  const weight=rise(0,.12)*(1-rise(.87,1))
  const width=kind==='boulder'?.79:kind==='doublePump'?.48:.51
  const legs=sides(s=>vec(s*width,kind==='doublePump'?0:s*.09,.22))
  const base={legs,weight,pitch:[0,0] as Pair<number>,lift:0,open:0}

  switch(kind){
    case 'babyOil': {
      // Lift the bottle, crouch into the pour, then flick it upright.
      const {hand,lift,tip,sweep}=oilGesture(t,side)
      const drop=.08+.16*beat(.03,.12,.24)+.35*tip+.07*sweep
      const hands=sides(s=>s===side?hand:vec(s*(.83+.13*tip),.37+.10*tip,2.72+.41*lift-drop))
      return {...base,hands,drop,lean:.12-.24*lift+.70*tip,shift:-.23*tip,
        tilt:-side*(.16*tip+.08*sweep),twist:.16*side*tip,
        poles:sides(s=>vec(s*.75,-.46,-.84))}
    }
    case 'chairToss': {
      // Lift the seat by its two hinges. The shoulders move back under the
      // load, then the arms follow through as the knees bend again.
      const lift=rise(.13,.31),drive=rise(.32,.45),rest=rise(.49,.74)
      const lean=1.04-1.45*lift+1.45*drive-.72*rest
      const drop=1.12-1.03*lift+.55*drive-.47*rest
      const shift=-.29+.18*lift+.26*drive-.19*rest
      const angle=-1.04+3.14*lift-2.31*drive-.91*rest
      const chest=2.57-drop+Math.sqrt(1.63**2-lean**2)
      const hands=sides(s=>vec(s*(.68+.18*drive),shift+lean+1.64*Math.cos(angle),
        chest+1.64*Math.sin(angle)))
      return {...base,lean,drop,shift,hands,tilt:0,twist:0,open:rise(.385,.43)-rest,
        poles:sides(s=>vec(s*.72,-.87,-.64))}
    }
    case 'duck': {
      const down=rise(.37,.49)-rise(.70,.87)
      const startle=beat(.27,.36,.48),peek=beat(.62,.69,.79)
      const lean=.13+1.17*down-.4*startle-.15*peek
      const drop=.13+1.20*down,shift=-.57*down
      const chest=2.57-drop+Math.sqrt(1.63**2-lean**2)
      const hands=sides(s=>vec(s*(.81+.39*startle-.26*down),
        shift+lean+.27+.58*startle,chest-1.25+1.99*startle+2.34*down))
      return {...base,lean,drop,shift,hands,tilt:0,twist:0,open:down+startle,
        poles:sides(s=>vec(.80*s,.85,-.51))}
    }
    case 'vatos':
    case 'fnphtw': {
      const {raised,wave,kick}=flourish(t)
      const solo=kind==='fnphtw'
      const sweep=solo?0:Math.sin(wave)
      const drop=.18*beat(.01,.14,.3)+.11*beat(.79,.93,1)+.07*raised*(solo?kick:1-Math.cos(wave))
      const lean=.18-.27*raised
      const tilt=side*(.12+.04*sweep)*raised
      // The wrist starts down by the shorts and returns to the same pocket.
      const hands=sides(s=>{
        if(s!==side)return vec(s*(.68+.40*raised),.28+.32*raised,2.84+.42*raised-drop)
        const width=solo?.40+.075*kick:.65+.45*sweep
        const height=solo?3.20+.14*kick:2.50+.34*Math.cos(wave)
        return vec(s*(.64+width*raised),.30+.08*raised,2.48-drop+height*raised)
      })
      return {...base,lean,drop,tilt,hands,shift:-.15*drop,twist:.12*side*raised,
        poles:sides(s=>vec(.74*s,-.29,-.94))}
    }
    case 'boulder': {
      // Wrap both hands under the same wide stone. A false start gives
      // it weight before the legs drive it up against the chest.
      const dig=rise(.01,.21)-.105*beat(.21,.255,.31)
      const heft=rise(.29,.51),roll=rise(.55,.75),push=rise(.73,.88)
      const lean=.18+1.11*dig-1.50*heft+1.55*roll-.17*push
      const drop=.09+1.26*dig-1.27*heft+1.27*roll-.21*push
      const shift=-.05-.51*dig+.69*heft-.52*roll+.18*push
      const shoulder=2.62-drop+Math.sqrt(1.63**2-lean**2)-.05
      // Roll low, then sweep the hands out along the ground and open
      // the palms. Keeping the release low distinguishes it from a toss.
      const carry=heft-roll
      const y=shift+lean+.59+.61*carry-.12*roll+1.01*push
      const z=shoulder-1.55+1.18*carry+.91*push
      const hands=sides(s=>vec(s*(.84+.30*push),y,z))
      return {...base,lean,drop,shift,hands,tilt:0,twist:0,open:.8*push,
        poles:sides(s=>vec(s*(.74-.40*carry),-.21-.28*carry,-.88))}
    }
    case 'ears': {
      const bounce=.5+.5*Math.cos(tau*(t-.16)*2.82)
      const wag=Math.sin(tau*(t-.16)*1.41)
      const tilt=.19*wag,lean=.22-.25*bounce,drop=.34-.31*bounce,shift=-.4*drop
      // Keep both thumbs at the temples as the head rocks side to side.
      const headZ=2.62-drop+Math.sqrt(1.63**2-lean**2)+.79
      const hands=sides(s=>vec(.95*tilt+s*(.50+.05*bounce),
        shift+lean+.32,headZ+.16+.065*bounce+s*.38*tilt))
      return {...base,lean,drop,tilt,shift,hands,twist:.09*wag,open:1,
        poles:sides(s=>vec(.92*s,.14,-.5))}
    }
    case 'doublePump': {
      const squat=.61*beat(.01,.135,.22)+.55*beat(.79,.875,.995)
      const flight=clamp((t-.22)/.57)
      const lift=4*1.41*flight*(1-flight)
      const tuck=rise(.22,.34)-rise(.67,.79)
      // Two knee lifts inside one jump. The feet travel mostly vertically
      // under bent knees, with the toes hanging below the ankles.
      const kick=tuck*Math.sin(tau*flight)**2
      const pitch=.26*tuck
      const drop=squat+.07*tuck
      const lean=.11+.59*squat+.29*tuck
      const hands=sides(s=>vec(.095*s,.65+.22*squat+.09*tuck,2.54-drop-.155*tuck))
      const feet=sides(s=>vec(s*(width+.56*tuck+.06*kick),
        .26*tuck+.32*kick,.22+.22*tuck+.93*kick))
      return {...base,lean,tilt:0,twist:0,drop,shift:-.48*squat,lift,hands,
        legs:feet,pitch:[pitch,pitch],poles:sides(s=>vec(-s*.24,.72,-.48))}
    }
    case 'pump': {
      const punch=beat(.16,.33,.56)+.82*beat(.56,.70,.90)
      const coil=1-punch
      const hands=sides(s=>s===side?vec(s*(.83+.18*punch),.83-.66*punch,3.74+2.38*punch):
        vec(s*(.84+.33*punch),.68-.91*punch,3.05-.38*punch))
      return {...base,lean:.33-.56*punch,drop:.39*coil,shift:-.12*coil,
        tilt:side*(.32*punch-.1),twist:side*(.17*punch-.16*coil),hands}
    }
    case 'spread': {
      // Sweep both arms out, close the fists and curl into a double flex.
      const flex=rise(.44,.68)
      const bank=Math.sin(tau*(t-.20)*1.3)*(1-flex)
      const riseUp=beat(.02,.35,.95)
      const hands=sides(s=>vec((2.3-1.25*flex)*s,.12-.35*riseUp+.27*flex,
        4.04+riseUp*.63*(1-flex)+s*.51*bank+1.25*flex))
      return {...base,lean:-.28*riseUp,tilt:.18*bank,twist:.13*bank,
        shift:0,drop:.12-.09*riseUp,hands,open:1-flex,
        poles:sides(s=>vec(s*(.25+flex),-.41,-1+.85*flex))}
    }
    case 'doublePoint': {
      // Cock both elbows, step into the point with the right shoulder and
      // hold the left wrist closer to the chest. The feet stay planted.
      const ready=rise(.035,.245)-rise(.81,.975)
      const aim=rise(.20,.36)-rise(.76,.92)
      const accent=beat(.36,.48,.58)
      const dip=beat(.035,.18,.35)+.55*beat(.78,.88,.99)
      const drop=.08+.24*dip+.065*accent,lean=.12-.20*ready+.43*aim-.09*accent
      const shift=-.12*dip+.055*aim,twist=.32*aim-.11*dip,tilt=-.065*aim
      const chest=2.57-drop+Math.sqrt(1.63**2-lean**2)
      const hands=sides(s=>{
        const lead=s===1
        const forward=.38+.32*ready+(lead?.83:.44)*aim-.16*accent
        const up=-1.17+1.37*ready+(lead?.68:.23)*aim-.09*accent
        return vec(s*(.88+.13*ready-(lead?.18:.22)*aim),shift+lean+s*twist+forward,chest+s*tilt+up)
      })
      return {...base,lean,tilt,twist,drop,shift,hands,doublePoint:rise(.18,.315)-rise(.765,.90),
        poles:sides(s=>vec(s*.61,-.22,-1.11)),legs:sides(s=>vec(.57*s,.21*s,.22))}
    }
    case 'point': {
      const aim=rise(.15,.35)-rise(.75,.94)
      const sweep=Math.sin(tau*(t-.2)*.7)
      const hands=sides(s=>s===side?vec(s*(.65+(.62+.21*sweep)*aim),.81+1.22*aim,
        4.11+.89*aim):vec(.68*s,.14,2.82))
      return {...base,lean:.09+.27*aim,tilt:.15*side,twist:side*.28*aim,
        drop:.13,shift:-.05,hands}
    }
    case 'cool': {
      const nod=beat(.34,.47,.69),lean=-.15+.34*nod
      const fold=rise(.02,.26)
      const hands=sides(s=>vec(s*(.81-1.24*fold),.70+lean+s*.06,2.58+(.92+s*.18)*fold))
      return {...base,lean,tilt:-.07,twist:.1,drop:.06+.1*nod,
        shift:0,hands,poles:sides(s=>vec(s*(.75-.83*fold),.64,-.74))}
    }
    case 'five': {
      const slap=rise(.23,.46)-rise(.54,.77)
      const hands=sides(s=>s===side?vec(s*(.76+1.11*slap),.32*(1-slap),4.62+.87*slap):
        vec(s*(.88+.39*slap),.36-.68*slap,2.81+.21*slap))
      return {...base,lean:.16-.26*slap,tilt:side*.19*slap,twist:0,
        drop:.24-.21*slap,shift:0,hands,open:1}
    }
  }
}
