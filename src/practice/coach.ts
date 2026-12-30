import type { Game } from '../game/model.ts'
import { distance, toScreen } from '../game/model.ts'
import { meterSample } from '../game/meter.ts'
import { timedRelease } from '../game/shooting.ts'
import type { LessonResult } from './index.ts'
import { comboStage, movementRadius, movementTarget, simpleLessons } from './simple.ts'

export type CoachAction='move'|'redirect'|'pass'|'shoot'|'two'|'watch'|'release'
export type Cue={direction?:'LEFT'|'RIGHT'|'UP'|'DOWN';step:number;total:number;instruction:string;detail:string;action:CoachAction}
type Kind=typeof simpleLessons[number]['kind']
type ShotKind=Exclude<Kind,'move'|'pop'|'pass'|'defense'|'steal'|'block'>

function cue(step:number,total:number,action:CoachAction,instruction:string,detail:string):Cue{
  return {step,total,action,instruction,detail}
}

const shots:Record<ShotKind,[string,string]> = {
  one:['HOLD L FOR ONE','A LIVE BALL IN YOUR HANDS SETS UP A ONE POINTER.'],
  header:['HOLD Q TO HEAD THE BALL','WITH A LIVE BALL, LIFT IT TO YOUR FOREHEAD FOR TWO.'],
  spens:['HOLD Q BEFORE THE POP','TRAP THE BALL BETWEEN YOUR LEGS FOR TWO.'],
  kick:['HOLD L TO SET UP A KICK','START WITH A LOOSE BALL ON THE MAT FOR THREE.'],
  free:['HOLD L FOR A FREE THROW','SHOOT FOR ONE AND LAND BEHIND THE MAT.'],
  alley:['HOLD L AS THE PASS ARRIVES','KEEP HOLDING THROUGH THE CATCH TO SET UP A RACK.'],
  solo:['HOLD L AT THE FRONT','AN OPEN SHOT UP CLOSE CAN TURN INTO A RACK.'],
  combo:['HOLD L FOR ONE','YOU CONTROL THE RECEIVER NOW. FIND THE GREEN ZONE.'],
}

const shooter=(kind:Kind)=>kind==='alley'||kind==='combo'?1:0

// Match the sample shown by the in-game meter. The receiver has no usable
// release window while the ball is still traveling to them.
function shotCue(g:Game,kind:ShotKind):Cue{
  const id=shooter(kind),a=g.agents[id],total=kind==='combo'?5:3
  const two=kind==='header'||kind==='spens',key=two?'Q':'L',action=two?'two':'shoot'
  if(a.fire>=0 || a.lastMeter || g.ref.shot || g.ref.review?.shot){
    if(kind==='free')return cue(total,total,'watch','WATCH THE LANDING','BOTH FEET MUST LAND BEHIND THE MAT.')
    if(kind==='kick')return cue(total,total,'watch','WATCH THE KICK','THE FOOT STRIKES THE BALL RIGHT OFF THE MAT.')
    if(kind==='header')return cue(total,total,'watch','WATCH THE HEADER','THE BALL LEAVES YOUR HANDS AND MEETS YOUR HEAD.')
    if(a.rack)return cue(total,total,'watch','WATCH THE RACK','THE BALL COMES OVER YOUR HEAD AND DOWN AT THE NET.')
    return cue(total,total,'watch','FOLLOW YOUR SHOT','WATCH THE BALL TRAVEL TOWARD THE DOME.')
  }
  if(kind==='alley' && g.pass && g.agents[0].current.shoot)
    return cue(1,total,'shoot','KEEP HOLDING L','WAIT FOR THE CATCH, THEN LOOK FOR GREEN.')
  if(kind==='spens' && a.finish==='spens' && a.setupReady===false)
    return cue(1,total,'two','KEEP HOLDING Q','LET YOUR LEGS CLOSE AROUND THE BALL FIRST.')
  if(kind==='combo' && g.ball.holder===null)
    return cue(3,total,'shoot','KEEP HOLDING L','THE BALL RETURNS ON YOUR NEXT RISE.')
  const sample=meterSample(g,g.players[id])
  if(!sample)return cue(total-2,total,action,...shots[kind])
  if(timedRelease(sample.vz,sample.window).green)
    return cue(total-1,total,'release','RELEASE '+key+' NOW','THE MARKER IS IN GREEN. LET GO TO SHOOT.')
  if(sample.vz<0 && kind==='combo')
    return cue(total-2,total,action,'KEEP HOLDING L','YOU ARE COMING DOWN. AIM FOR GREEN NEXT BOUNCE.')
  if(sample.vz<0)
    return cue(total-1,total,action,'LET GO OF '+key,'PAST GREEN. RELEASE SOONER ON THE NEXT SHOT.')
  return cue(total-2,total,action,'KEEP HOLDING '+key,kind==='kick'
    ?'RELEASE IN GREEN. THREES HAVE THE TIGHTEST WINDOW.'
    :'WATCH THE ARC BESIDE YOU. LET GO IN GREEN.')
}

export function coach(g:Game):Cue{
  const {kind}=simpleLessons[g.practice!]
  const a=g.agents[0],p=g.players[0]
  switch(kind){
    case 'move': {
      const target=movementTarget(g)
      if(distance(p.p,target)<=movementRadius)
        return cue(2,2,'watch','STOP INSIDE THE RING','LET GO OF MOVEMENT. YOU BOUNCE AUTOMATICALLY.')
      const {x,y}=toScreen({x:target.x-p.p.x,y:target.y-p.p.y})
      const direction=Math.abs(x)>=Math.abs(y)?x>0?'RIGHT':'LEFT':y>0?'UP':'DOWN'
      return {...cue(1,2,'move','MOVE '+direction+' TO THE RING','LINE UP YOUR FEET WITH THE HIGHLIGHTED RING.'),direction}
    }
    case 'pop':
    case 'combo': {
      const combo=kind==='combo',total=combo?5:3
      const stage=combo?comboStage(g):'pop'
      if(stage==='shoot' || stage==='finish')return shotCue(g,'combo')
      if(stage==='catch')return cue(2,total,'watch','WATCH THE CATCH','CONTROL MOVES TO YOUR TEAMMATE ON THE CATCH.')
      if(stage==='pass'){
        if(p.grounded || g.ball.holder!==0)
          return cue(2,total,'watch','WAIT FOR LIFTOFF','THE PASS OPENS AS YOU RISE WITH THE BALL.')
        return cue(2,total,'pass','TAP K TO PASS','THE BALL IS LIVE. FIND YOUR OPEN TEAMMATE.')
      }
      if(g.ref.status==='live')return cue(combo?1:3,total,'watch','BALL IS LIVE','THE CATCH AND THE NEXT BOUNCE ARE AUTOMATIC.')
      if(a.popping || g.ball.holder===null)
        return cue(combo?1:2,total,'watch','WATCH THE KNEE POP','YOUR FEET PLANT AND YOUR KNEE POPS THE BALL UP.')
      return cue(1,total,'redirect','TAP E TO POP UP','ON THE INBOUND, A KNEE POP MAKES THE BALL LIVE.')
    }
    case 'pass':
      return g.pass || g.ball.holder===1
        ?cue(2,2,'watch','WATCH THE CATCH','YOUR TEAMMATE CATCHES AN OPEN PASS AUTOMATICALLY.')
        :cue(1,2,'pass','TAP K TO PASS','SEND THE LIVE BALL TO YOUR OPEN TEAMMATE.')
    case 'defense':
      return g.tick>g.start
        ?cue(2,2,'watch','FOLLOW YOUR MARKER','WATCH WHO YOU CONTROL WHEN THE OTHER TEAM CATCHES.')
        :cue(1,2,'move','MOVE TO START','FIND THE MARKER OVER YOUR DEFENDER.')
    case 'steal':
      return cue(1,1,'pass','TAP K TO STEAL','YOU ARE IN REACH. TAKE THE BALL BEFORE THE SHOT.')
    case 'block':
      return a.blockUntil>g.start
        ?cue(2,2,'watch','WATCH YOUR REACH','YOUR HANDS RISE TO MEET THE SHOT.')
        :cue(1,2,'pass','TAP K TO BLOCK','THE SHOT IS IN THE AIR. REACH UP NOW.')
    default:
      return shotCue(g,kind)
  }
}

const wins:Record<Kind,[string,string]>={
  move:['RIGHT ON TARGET','STEER WHILE YOU BOUNCE. JUMPS HAPPEN ON THEIR OWN.'],
  pop:['LIVE BALL','YOU CAN NOW PASS OR SHOOT FROM YOUR HANDS.'],
  pass:['PASS COMPLETE','THE RECEIVER CAUGHT THE BALL WITHOUT A BUTTON.'],
  one:['ONE POINT','SHOOT CLOSER TO THE FRONT FOR A WIDER GREEN ZONE.'],
  header:['HEADER FOR TWO','YOUR HANDS TOUCHED THE LIVE BALL BEFORE THE HEADER.'],
  spens:['SPENS FOR TWO','BEFORE THE POP, YOUR LEGS CAN THROW FOR TWO.'],
  kick:['THREE POINTS','YOU KICKED THE LOOSE BALL STRAIGHT OFF THE MAT.'],
  defense:['DEFENDER SWITCHED','YOU NOW CONTROL THE DEFENDER NEAREST THE CATCH.'],
  steal:['CLEAN STEAL','YOU GOT IN REACH BEFORE THEY RELEASED THE BALL.'],
  block:['SHOT BLOCKED','THE SAME BUTTON STEALS BEFORE THE SHOT GOES UP.'],
  free:['FREE THROW MADE','YOU SCORED AND LANDED BEHIND THE MAT.'],
  alley:['ALLEY OOP FOR ONE','HOLDING THROUGH THE CATCH SET UP AN OVERHEAD RACK.'],
  solo:['RACK FOR ONE','YOU TURNED AN OPEN SHOT UP FRONT INTO A RACK.'],
  combo:['FULL PLAY COMPLETE','YOU MADE THE BALL LIVE, PASSED AND SCORED FOR ONE.'],
}

function note(title:string,detail:string){return {title,detail}}

export function feedback(g:Game,result:LessonResult){
  const {kind,points}=simpleLessons[g.practice!]
  if(result.result==='success')return note(...wins[kind])
  const a=g.agents[shooter(kind)],meter=a.lastMeter
  const key=points===2?'Q':'L'
  if(result.message==='DIFFERENT FINISH.' && kind in shots)
    return note('DIFFERENT FINISH',shots[kind as ShotKind][0]+'.')
  if(meter && !timedRelease(meter.vz,meter.window).green)
    return meter.vz>0
      ?note('EARLY RELEASE','HOLD '+key+' LONGER. LET GO IN THE GREEN ZONE.')
      :note('LATE RELEASE','LET GO OF '+key+' SOONER, AS THE MARKER ENTERS GREEN.')
  switch(kind){
    case 'move':return note('OUTSIDE THE RING','STOP MOVING WHEN YOUR FEET REACH THE RING.')
    case 'defense':return note('WATCH THE PASS','MOVE ONCE, THEN FOLLOW THE MARKER TO THE CATCH.')
    case 'steal':return note('OUT OF REACH','TAP K BESIDE THE CARRIER BEFORE THEY SHOOT.')
    case 'block':return note('SHOT GOT THROUGH','TAP K AS THE BALL LEAVES THE SHOOTER.')
    case 'pass':return note('PASS MISSED','TAP K ONCE AND LET YOUR TEAMMATE MAKE THE CATCH.')
    case 'pop':return note('POP NOT COMPLETE','TAP E ONCE. STAY IN PLACE FOR THE CATCH.')
    case 'combo':
      if(g.agents[0].popAt<=g.start)return note('START WITH A POP','TAP E ONCE AND WAIT FOR THE BALL TO COME BACK.')
      if(a.got<=g.start)return note('FIND YOUR TEAMMATE','AFTER THE POP, TAP K AS YOUR NEXT BOUNCE STARTS.')
      if(result.message==='FINISH WITH A ONE.')return note('FINISH WITH A ONE','HOLD L AFTER THE CATCH AND RELEASE IN GREEN.')
      break
    case 'free':
      if(g.ref.penalty)return note('CHECK YOUR LANDING','STAY BEHIND THE MAT THROUGH THE LANDING.')
      break
    case 'spens':
      if(!meter)return note('SECURE THE BALL','HOLD Q THROUGH THE LEG CATCH. RELEASE IN GREEN.')
      break
    case 'alley':
      if(!meter)return note('CATCH AND SHOOT','HOLD L BEFORE THE CATCH AND KEEP IT DOWN TO GREEN.')
      break
  }
  return meter
    ?note('GOOD TIMING','KEEP THAT TIMING. STAY STILL TO LINE UP THE SHOT.')
    :note('SET UP YOUR SHOT','HOLD '+key+' UNTIL THE MARKER REACHES GREEN, THEN LET GO.')
}
