import { nextHint, ownToss, selfHeader } from '../game/controls.ts'
import { restartTeam, stopped } from '../game/flow.ts'
import { kickTiming } from '../game/kicking.ts'
import { attempt } from '../game/model.ts'
import type { Game } from '../game/model.ts'
import { releaseLabel } from '../game/shooting.ts'
import { insidePlane, jumpPower } from '../physics/index.ts'
import { HZ } from '../preset.ts'

export const actionSlots=['toss','pump','pass','redirect','shoot'] as const
export type TouchActions=Record<typeof actionSlots[number],string>
const idle:TouchActions={toss:'-',pump:'-',pass:'-',redirect:'-',shoot:'-'}

// Name the action, not its underlying key. Touch stays on seat one, including
// during a pass when the receiving teammate takes the redirect input.
export function touchActions(g:Game,shift=false):TouchActions{
  const id=g.controlled[0], r=g.ref, ball=g.ball
  if(id==null)return idle
  if(stopped(g)){
    if(r.penalty)return restartTeam(g)===0?{...idle,toss:'PLAY ON',pass:'ACCEPT'}:idle
    return {...idle,pass:'NEXT'}
  }
  const p=g.players[id],a=g.agents[id],defense=r.possession!==p.team
  const held=ball.holder===id,live=r.status==='live',set=attempt(g)
  const shoot=a.charge>=0 && a.fire<0?'RELEASE':'SHOOT'
  // The ball has already left the hands during a timed drop-kick, including
  // one taken for possession or on a free throw.
  const kicking=!held && a.drop==='dropkick' && a.kick
  if(set){
    if(kicking)return {...idle,redirect:'KICK'}
    if(r.shooter!==id || !held)return idle
    const foot=ball.setupFoot || (shift && !g.attempting && a.charge<0)
    return {...idle,pump:'JUMP',shoot,redirect:foot?(g.attempting?'RELEASE':'KICK'):'DROP'}
  }
  if(r.openingRebound && defense)return idle
  const pump=held && r.phase==='inbound'?'ENTER':jumpPower(p)?'RELEASE':'JUMP'
  if(selfHeader(g,p))return {...idle,pump,redirect:'HEADER'}
  if(held){
    if(r.clamp===id)return {...idle,pump,redirect:'RELEASE'}
    return {pump,toss:'BOBBLE',pass:live && shift?'LOW PASS':'PASS',shoot,redirect:shift?'SPENS':'DROP'}
  }

  const feed=g.pass && g.players[g.pass.to].team===p.team?g.pass:null
  if(feed?.low)return {...idle,pump,redirect:'KICK'}
  if(a.drop==='ground'||a.drop==='clamp')return {...idle,pump,redirect:'SPENS'}
  const toss=defense?'STEAL':r.shot?'REBOUND':'CATCH'
  const pass=feed?'-':'SWITCH'
  const receiver=feed?g.players[feed.to]:p
  const behind=(ball.p.x-receiver.p.x)*receiver.face.x+(ball.p.y-receiver.p.y)*receiver.face.y<-.08
  let redirect='-'
  if(!shift && ownToss(g,p) && g.tick<ball.ignoreUntil)redirect='HEADER'
  else if(kicking)redirect='KICK'
  else if(ball.holder==null && (feed || g.tick-a.popAt>=.76*HZ)){
    if(!live && shift && !r.shot && (r.entitled==null || r.entitled===p.team))redirect='SPENS'
    else if(!live && !defense && (r.mat || g.tick-a.matAt<2.25*HZ))redirect='POP UP'
    else if(r.out && !insidePlane(ball.p))redirect='SAVE'
    else if(live && shift)redirect=behind?'REAR':'SPENS'
    else if(live)redirect=feed || ball.p.z-p.p.z>3.65?'HEADER':'KICK'
  }
  return {pump,toss,pass,redirect,shoot:defense?'BLOCK':live && (feed || shift)?'TIP':'-'}
}

// Follow the meter's live timing window. A recorded grade can stay on the
// meter after a tap, but the button should only invite an actionable input.
export function touchTiming(g:Game,keys:TouchActions):'shoot'|'redirect'|'pump'|undefined{
  const id=g.controlled[0]
  if(id==null || stopped(g) || g.ref.mustBobble===id)return
  if(keys.pump==='RELEASE' && jumpPower(g.players[id])===1)return 'pump'
  if(keys.redirect==='KICK'){
    const target=g.pass?.low && g.pass.from===id?g.pass:g.agents[id].kick
    if(!target)return
    // An early low pass can be retried. A drop-kick gets one swing.
    if(target.kickAt!=null && (!target.low || kickTiming(g,target,target.kickAt).grade!=='EARLY'))return
    if(kickTiming(g,target).grade==='ON TIME')return 'redirect'
    return
  }
  const p=g.players[id]
  if(g.ball.holder!==id || p.grounded || releaseLabel(p.v.z)!=='ON TIME')return
  if(keys.redirect==='RELEASE')return 'redirect'
  if(keys.shoot==='RELEASE' && (attempt(g) || g.ref.status==='live'))return 'shoot'
}

// One hint for the current move. Avoid expanding keyboard cues like "L BLOCK"
// into "BLOCK BLOCK", or describing a future tap with the current button name.
export function touchHint(g:Game,keys:TouchActions):[string,string]{
  const id=g.controlled[0]!,a=g.agents[id],r=g.ref
  if(keys.pump==='RELEASE')return ['RELEASE','LIFT YOUR THUMB TO JUMP']
  if(selfHeader(g,g.players[id]))return ['HEADER','AIM YOUR SELF HEADER FOR TWO']
  if(keys.redirect==='HEADER' && ownToss(g,g.players[id]))return ['HEADER','TAP TO HEAD YOUR TOSS FOR TWO']
  if(a.kick || (g.pass?.low && g.pass.from===id)){
    const [key,note]=nextHint(g,g.players[id])
    return [key==='I'?'KICK':key,note.replace('TAP I','TAP KICK')]
  }
  if(attempt(g)){
    if(keys.redirect==='RELEASE')return ['RELEASE','AT THE PEAK FOR THREE']
    if(keys.redirect==='KICK')return ['KICK','HOLD TO LEAP   RELEASE AT PEAK']
    return [keys.shoot,keys.shoot==='RELEASE'?'AT THE PEAK':'HOLD TO LEAP']
  }
  if(keys.redirect==='RELEASE')return ['RELEASE','AT THE PEAK FOR SPENS 2']
  if(keys.shoot==='RELEASE')return ['RELEASE','GREEN FOR HIGH ARC']
  if(keys.pump==='ENTER' && keys.redirect!=='SPENS')return ['ENTER','STEP IN OR TAP PASS TO INBOUND']
  if(r.mustBobble===id && g.ball.holder===id)return ['BOBBLE','OR PASS TO YOUR TEAMMATE']
  if(keys.redirect==='SAVE')return ['SAVE','RETURN THE BALL BEFORE IT LANDS']
  if(keys.shoot==='BLOCK')return ['BLOCK','STEAL TO CATCH   SWITCH TO CHANGE PLAYER']
  if(keys.pass==='LOW PASS')return ['LOW PASS','TAP TO FEED A KICK   SPENS TO TRAP']
  if(keys.redirect==='SPENS')return ['SPENS','HOLD TO CATCH WITH YOUR LEGS']
  if(keys.redirect==='POP UP')return ['POP UP','KEEP HOLDING AS THE BALL FALLS']
  if(g.ball.holder===id){
    if(r.status!=='live')return ['DROP','HOLD THROUGH POP UP   SHIFT FOR SPENS']
    return ['SHOOT','BOBBLE + DROP FOR A SELF HEADER']
  }
  if(g.pass && r.status==='live')return [keys.redirect,'OR TIP FOR ONE']
  return [keys.toss,keys.redirect==='-'?'MEET THE BALL IN THE AIR':'OR '+keys.redirect+' WITHOUT HANDS']
}

// A drill can describe several future taps at once, before the labels change.
export const touchLessonKeys=[
  'HOLD DROP THROUGH POP UP, THEN CATCH',
  'HOLD BOBBLE',
  '↑+→ WITH SHOOT, RELEASE AT PEAK',
  'PASS + DROP OR PASS THEN HEADER',
  'STEAL, THEN BOBBLE',
  'HOLD SAVE TO RETURN THE BALL',
  'SHOOT 1 / DROP 2 / SHIFT + KICK 3',
  'SHIFT + LOW PASS, THEN KICK',
  'SHIFT + SPENS, RELEASE AT PEAK',
  'TAP DROP, THEN KICK ON GREEN',
]
export function touchLessonButton(i:number,key:string,labels?:TouchActions){
  const current=(value:string|undefined,fallback:string)=>value && value!=='-'?value:fallback
  if(key==='I'){
    if(i===7)return 'KICK'
    if(i===8)return 'SPENS'
    if(i===5)return 'SAVE'
    if(i===3)return 'HEADER'
    return current(labels?.redirect,'DROP')
  }
  if(key==='J')return current(labels?.toss,i===4?'STEAL':'BOBBLE')
  if(key==='L')return labels?.shoot==='TIP'?'TIP':'SHOOT'
  if(key==='K')return i===7?'LOW PASS':'PASS'
  return ({SPACE:'ENTER',W:'↑',D:'→'} as Record<string,string>)[key]??key
}
