import {featuredGame} from '../game/replay.ts'
import type {Game} from '../game/model.ts'
import type {Input} from '../shared.ts'
import type {Lesson, LessonResult} from './index.ts'
import { lessons } from './index.ts'
import { shotWindow } from '../game/shooting.ts'
import { TIMING } from '../preset.ts'

export const rallyIndex=lessons.length
export const rallyLesson:Lesson={
  name:'THE FULL RALLY',goal:'Run the Replay Booth play. Choose your own finish.',keys:'SPACE TO ENTER',
}

/** Use the exact opening lineup, seed, assistance and defender positions of the
 * two recordings. The second seat is neutral. No contact, score, trajectory or
 * movement is scripted. Only the clock pauses to give time to read a cue. */
export function createRally(){
  const game=featuredGame()
  game.practice=rallyIndex
  return game
}

interface Cue {keys:string; text:string; ready:(input:Input)=>boolean}
export function rallyCue(g:Game,touch=false):Cue|null{
  if(g.pass?.low && g.pass.arrive-TIMING.kickLead===g.tick+1){
    return {keys:'I',text:touch?'Tap Kick now for three.':'Tap I to kick the low pass for three.',ready:i=>i.redirect}
  }
  switch(g.tick){
    case 0:return {keys:'SPACE',text:'Step in with the ball. Leave movement neutral.',ready:i=>i.pump}
    case 45:return {keys:'J',text:'Toss before landing. The ball is up for grabs.',ready:i=>i.toss}
    case 137:return {keys:'I',text:'Send it to the mat and pop the falling ball up.',ready:i=>i.redirect}
    case 272:
      if(g.ref.status==='live' && g.ball.holder===0)
        return {keys:touch?'BOBBLE / HEADER / PASS / LOW PASS':'J  /  I  /  K  /  SHIFT+K',
          text:touch?'Bobble to set up a shot or pass for a finish.':'J sets up a shot. I heads. K lobs. SHIFT+K passes low.',ready:i=>i.pass||i.redirect||i.toss||i.shoot}
      break
    case 323:
      if(g.ball.holder===0 && g.ref.status==='live')
        return {keys:touch?'SHOOT':'L',text:'Hold to shoot. Release in the green zone.',ready:i=>i.shoot}
      break
    case 282:
      if(g.pass && !g.pass.low && !g.pass.redirect && !g.pass.tip)
        return {keys:'I   /   L',text:touch?'Header for three or Tip for one. Aim left for the bar.':'I heads for three. Aim left for the bar. L tips.',ready:i=>i.redirect||i.shoot}
  }
  return null
}
export function inspectRally(g:Game):LessonResult{
  const r=g.ref, shot=r.review?.shot
  if(r.score[0] && shot){
    const call=shot.action==='tip'?'HAND TIP':shot.action==='shot'?'HAND SHOT':
      shot.action==='header'?(shot.value===3?'CLEAN HEADER':'SELF HEADER'):
      shot.action.toUpperCase()
    return {result:'success',message:call+'   +'+shot.value,hint:'TRY ANOTHER FINISH FROM THE SAME PLAY.'}
  }
  const bar=g.recent.find(c=>c.surface==='bar' && c.kind==='bounce')
  if(bar && g.tick-bar.tick>=6){
    return {result:'success',message:'OFF THE BAR. NO SCORE.',hint:'THE REBOUND IS LOOSE. TRY NEUTRAL AIM TO SCORE.'}
  }
  if(r.penalty || r.phase==='stoppage'|| g.tick>540 || (g.tick===272 && g.ball.holder!==0)){
    return {result:'miss',message:r.penalty?.text??'THE BALL GOT AWAY.',hint:'LET GO OF MOVEMENT AND FOLLOW THE BUTTON CUES.'}
  }
  const hint=g.tick<46?'WATCH THE FIRST LEAP.':g.tick<138?'LAND WHILE THE BALL IS LOOSE.':
    g.tick<255?'MAT FIRST. WAIT FOR THE KNEE POP.':g.tick<273?'LIVE. THE NEXT CATCH IS YOURS.':
    g.ball.holder===0 && g.agents[0].charge>=0 ?
      (g.players[0].v.z>shotWindow(1,g.players[0].p)?'HOLD THROUGH THE RISE.':'RELEASE IN GREEN.') :
    g.pass?'WATCH YOUR TEAMMATE BREAK WIDE.':'TRACK THE BALL THROUGH THE TRIANGLE.'
  return {result:'playing',message:'',hint}
}
