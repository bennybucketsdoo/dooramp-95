import { PHYSICS, playerSeedName } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Contact, Pair, Player, Snapshot, Vec } from '../shared.ts'
import { clamp, mix } from './pixels.ts'

const types=['showboat','cool','hype','competitor','goofball','veteran'] as const
export type Personality=typeof types[number]
export interface Reaction { kind:'miss'|'blocked'|'call'|'tired'; tick:number; stopped?:boolean }
interface Manner {
  lean:number; tilt:number; twist:number; drop:number; shift:number
  hands?:Pair<Vec>; handWeight:number; emotion:number; armSwing:number; stride:number
}

// A returning player keeps the same mannerisms through roster changes,
// substitutions and mirror matches. No match randomness is consumed.
export function personality(p:Player):Personality {
  let key=2166136261
  const name=playerSeedName(p.name)
  for(let i=0;i<name.length;i++)key=Math.imul(key^name.charCodeAt(i),16777619)
  return types[((key^(key>>>15))>>>0)%types.length]
}

const style={
  showboat:  {lean:-.13,tilt:.10,drop:.02,swing:1.15,stride:1.10,finish:-.13,emotion:1},
  cool:      {lean:-.08,tilt:-.04,drop:.05,swing:.82,stride:.88,finish:-.04,emotion:.54},
  hype:      {lean:.08,tilt:.04,drop:.12,swing:1.19,stride:1.16,finish:.08,emotion:.91},
  competitor:{lean:.17,tilt:-.05,drop:.18,swing:1.08,stride:1.05,finish:.15,emotion:1},
  goofball:  {lean:-.05,tilt:.13,drop:.10,swing:1.13,stride:1.23,finish:-.09,emotion:1},
  veteran:   {lean:.05,tilt:-.02,drop:.08,swing:.91,stride:.94,finish:.03,emotion:.68},
}

const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x))

// Wait for the ruling or a recorded rebound. A shot hitting iron or the
// ground can still score. Match each result to the most recent attempt.
export function reactionFor(s:Snapshot,p:Player):Reaction|undefined {
  if(!p.active)return
  const stopped=s.phase==='stoppage'||s.phase==='period'||s.phase==='final'
  const holding=s.ball.holder===p.id
  if(!stopped && (holding||s.windup?.[p.id]||s.target===p.id&&s.ready||
    Math.hypot(s.ball.p.x-p.p.x,s.ball.p.y-p.p.y)<2.4))return
  const tired=!holding&&p.energy<PHYSICS.fatigueThreshold&&p.pose==='idle'&&p.grounded&&!p.compress
  let result:Reaction|undefined
  for(let i=s.events.length-1;i>=0;i--){
    const e=s.events[i],age=s.tick-e.tick
    if(age<0)continue
    if(e.kind==='restart'||e.kind==='opening'||e.kind==='freeThrow')break
    if(e.kind==='score'){
      if(stopped&&e.team!==p.team&&tired)return {kind:'tired',tick:e.tick+14}
      return
    }
    if(e.kind==='review'){
      if(stopped&&age<120&&(e.stat==='void'?e.player===p.id:e.player==null&&e.team===p.team))
        return {kind:'call',tick:e.tick,stopped}
      return
    }
    if(stopped&&(e.kind==='penalty'||e.kind==='call')){
      if(age>=120)break
      if(e.player===p.id&&e.restart!==p.team)
        return {kind:'call',tick:e.tick,stopped}
      if(e.kind==='call'&&e.player==null&&(e.rule==='7'||e.rule==='5'))result={kind:'miss',tick:e.tick,stopped}
    }
    if(e.kind!=='stat')continue
    if(e.stat==='attempt'){
      if(result&&e.player===p.id&&(e.value??1)>0)return result
      break
    }
    if(e.stat==='steals'||stopped&&result&&e.stat==='rebounds')break
    if(age>=86||(e.value??1)<=0||e.player===p.id)continue
    if(e.stat==='blocks'&&e.team!==p.team)result={kind:'blocked',tick:e.tick,stopped}
    if(!result&&e.stat==='rebounds')result={kind:'miss',tick:e.tick,stopped}
  }
  if(tired)return {kind:'tired',tick:p.landTick}
}

// The idle might already own both wrists. Fade through that pose without
// jumping back to neutral for a frame on either end of a reaction.
function gesture(m:Manner,weight:number,hands:Pair<Vec>){
  if(weight===0)return
  m.emotion=weight
  const previous=m.handWeight*(1-weight)
  m.handWeight=previous+weight
  if(m.hands&&previous>0){
    const t=previous/m.handWeight
    for(let i=0;i<2;i++){
      const a=hands[i],b=m.hands[i]
      hands[i]=vec(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t))
    }
  }
  m.hands=hands
  m.tilt*=1-weight
  m.twist*=1-weight
}

function react(m:Manner,p:Player,kind:Personality,r:Reaction,tick:number){
  const t=tick-r.tick
  const breath=Math.sin(t*.085+p.number)
  if(r.kind==='tired'){
    // Fold over the thighs and brace just above each bent knee.
    const strength=ease((PHYSICS.fatigueThreshold-p.energy)/10)*ease(t/25)
    m.lean=mix(m.lean,.85+.055*breath,strength)
    m.drop=mix(m.drop,.46+.04*breath,strength)
    m.shift=-.25*strength
    gesture(m,strength,[vec(-.45,.52,1.59),vec(.45,.57,1.62)])
    return
  }
  const length=r.stopped?120:86
  const gain=ease((t-5)/18)*(1-ease((t-length*.62)/(length*.38)))
  const weight=gain*style[kind].emotion*(p.grounded||r.stopped?1:ease(p.p.z/.8))
  const beat=Math.sin((t-8)*.137)
  if(r.kind==='call'){
    // Question the whistle with both palms out, alternating shoulders.
    gesture(m,weight,[vec(-1.76,.95,4.54-.35*beat),vec(1.76,.95,4.54+.35*beat)])
    m.lean=mix(m.lean,-.31,weight)
    m.tilt+=.16*beat*weight
    m.twist+=.2*weight
  }else if(r.kind==='blocked'){
    // A sharp pull down on the shooting side, followed by a slump.
    const pull=ease((t-20)/13)
    gesture(m,weight,[vec(-1.3,.39,3.35),vec(.98,1.2-.91*pull,4.99-2.41*pull)])
    m.lean=mix(m.lean,.56*pull-.14,weight)
    m.drop=mix(m.drop,.26*pull,weight)
    m.twist+=(.29-.59*pull)*weight
  }else{
    // Catch the sides of the head. At the whistle the turn brings the
    // forearms toward the camera, so keep the wrists behind the temples.
    const x=r.stopped?.43:.26,y=r.stopped?-.23:.04
    gesture(m,weight,[vec(-x,y,5.37),vec(x,y,5.37)])
    m.lean=mix(m.lean,-.27+.12*breath,weight)
    m.tilt+=.09*beat*weight
  }
}

/** Add only visual offsets to the underlying stride, jump or release. */
export function manner(p:Player,tick:number,hit?:Contact,reaction?:Reaction):Manner|undefined {
  if(!p.active)return
  const free=p.pose==='idle'||p.pose==='run'||p.pose==='rise'||p.pose==='fall'
  const follow=p.pose==='shoot'&&hit?.kind==='release'&&hit.action==='shot'&&hit.player===p.id
  if(!free&&!follow&&!reaction?.stopped)return
  const kind=personality(p),a=style[kind]
  const m:Manner={lean:0,tilt:0,twist:0,drop:0,shift:0,handWeight:0,emotion:0,armSwing:1,stride:1}
  if(follow&&!reaction?.stopped){
    // Keep the grip, measured release and final recovery identical.
    const age=tick-hit.tick
    const push=ease((age-4)/9)*(1-ease((age-16)/14))
    m.lean=a.finish*push
    m.tilt=a.tilt*push
    m.twist=.68*a.finish*push
  }else if(free&&!p.compress)move(m,p,kind,tick)
  if(reaction&&(free||reaction.stopped))react(m,p,kind,reaction,tick)
  return m
}

function move(m:Manner,p:Player,kind:Personality,tick:number){
  const a=style[kind]
  const air=!p.grounded
  const pace=air?1:ease(Math.hypot(p.v.x,p.v.y)/3.6)
  const amplitude=air?.7*ease(p.p.z/1.5):1
  const wave=Math.sin(tick*(kind==='hype'?.11:.049)+p.number*2)
  m.lean=a.lean*amplitude
  m.tilt=(a.tilt+(kind==='goofball'?.13:.042)*wave)*amplitude
  m.drop=a.drop*(1-.76*pace)*(1+(kind==='hype'?.69:.18)*wave)*amplitude
  m.twist=(a.tilt+.043*wave)*amplitude*(1-.8*pace)
  m.armSwing=1+(a.swing-1)*pace*amplitude
  m.stride=1+(a.stride-1)*pace*amplitude
  if(pace<1){
    m.handWeight=1-pace
    switch(kind){
      case 'showboat': m.hands=[vec(-.57,.08,2.76),vec(.94,.51,2.84+.11*wave)];break
      case 'cool': m.hands=[vec(-.65,.08,2.54),vec(.79,.17,2.59)];break
      case 'hype': m.hands=[vec(-.87,1.14,3.77+.2*wave),vec(.91,1.22,3.81-.2*wave)];break
      case 'competitor': m.hands=[vec(-1.26,1.27,3.13),vec(1.26,1.27,3.21)];break
      case 'goofball': m.hands=[vec(-1.16,.59,3.01-.22*wave),vec(.62,.97,3.97+.28*wave)];break
      case 'veteran': m.hands=[vec(-.52,.85,3.32),vec(.52,.85,3.34)];break
    }
  }
}
