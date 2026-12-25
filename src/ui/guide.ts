import { P, box, panel, print, stripe } from './pixel.ts'
import { footer, mast } from './brand.ts'
import { button, tabs } from './menu.ts'
import type { View } from './view.ts'
import { buttonName, keyName } from './input.ts'

export function guideDevice(v:View) {
  if(v.layer.note==='p1')return 0
  if(v.layer.note==='p2')return 1
  if(v.layer.note==='pad')return 2
  return v.input.device==='pad'?2:v.input.device==='touch'?3:0
}

const plays=[
  [
    ['MOVE','Move and aim. Let go to aim at center.'],
    ['SPACE','Pump the bounce or enter from the yard.'],
    ['J','Toss before landing. Hold for assisted bobbles.'],
    ['I','Before LIVE, bounce to the mat and pop up.'],
    ['L','Green gives the most arc. Early or late flies lower.'],
    ['I','With a live ball, head your own toss for two.'],
    ['K','Pass or inbound to the marked teammate.'],
    ['K+I','Pass and hold redirect for a clean header.'],
    ['J+I','Head your own bobble for two.'],
    ['K+L','Tip a live pass toward the goal for one.'],
  ],
  [
    ['MOVE','Move toward the flight path or cover a pass.'],
    ['SPACE','Block with both feet on black at launch and landing.'],
    ['SPACE','Hold on landing to charge. Release to jump.'],
    ['SWITCH','Switch to your teammate off the ball.'],
    ['J','Reach to catch a live ball or steal a bobble.'],
    ['L','Reach up to block. Stay out of the goal area.'],
    ['I','Redirect without hands or save over the edge.'],
    ['J','Bobble after catching a shot toward the dome.'],
    ['K','Passing also clears that one-bobble rule.'],
  ],
  [
    ['J','Tap again on descent for an explosion.'],
    ['S+I','Send a held ball back down to the mat.'],
    ['SHIFT+K','Low pass. Tap I in the green to kick for three.'],
    ['SHIFT+I','Scoop off the mat. Release in air for Spens 2.'],
    ['SHIFT+I','Face away to redirect a loose ball from behind.'],
    ['SPACE','Jump from behind your line. Drift forward.'],
    ['L','Free throw for one. Release at the peak.'],
    ['I','Head your own toss for a two-point free throw.'],
    ['SHIFT+I','Free throw for three. Release at the peak.'],
  ],
]
const rules=[
  ['OPENING','Shoot for possession. The shot adds no points.'],
  ['BEN RULE','Ben inbounds. Changes start next quarter.'],
  ['SUBS','Free at breaks. Confirm Bench Ben to sub him out.'],
  ['CLOCK','Ball hits mat or springs to start. Ground pauses.'],
  ['MAKE IT LIVE','Touch mat or springs, then pop a falling ball upward.'],
  ['SCORING','Hand shot 1, self header 2, clean redirect 3.'],
  ['SPENS','Leg catch to leg shot scores two without a pop.'],
  ['LINE','A made shot launched beyond your line is erased.'],
  ['BOUNDS','Leaving the mat plane still allows an airborne save.'],
  ['DEFENSE','No goaltending on threes or rear shots.'],
  ['SPECIAL','A clean three from a rear redirect ends the match.'],
]
const system=[
  ['ESC','Pause, resume or go back. Gamepad uses Start.'],
  ['R','Replay. Space pauses, arrows step or set speed, Z zooms.'],
  ['C','Open the court picker from Team Select.'],
  ['T','Team timeout with possession between plays.'],
  ['B / F4','Box score or game plan for CPU teammates.'],
  ['G','Reset the current practice drill.'],
  ['F3','Toggle physics view. Change training cues in Options.'],
  ['M / F','Toggle mute or fullscreen.'],
]
// The same touch button can have different names even within a single move.
const touchPlays=[
  [
    ['D-PAD','Move and aim. Let go to aim at center.'],
    ['ENTER','Step in from the yard. Jump pumps the bounce.'],
    ['BOBBLE','Toss before landing. Use Catch on the rise.'],
    ['DROP','Before live play, keep holding through Pop Up.'],
    ['SHOOT','Hold Shoot. Let go on green for the most arc.'],
    ['HEADER','With a live ball, head your own toss for two.'],
    ['PASS','Pass or inbound to the marked teammate.'],
    ['HEADER','Hold Header on a pass for a clean three.'],
    ['BOBBLE','Tap Header during your toss for two.'],
    ['TIP','Tap Tip during a live pass to score one.'],
  ],
  [
    ['D-PAD','Move toward the flight path or cover a pass.'],
    ['JUMP','Keep both feet on black at takeoff and landing.'],
    ['JUMP','Hold on landing to charge. Release to jump.'],
    ['SWITCH','Take control of your teammate.'],
    ['STEAL','Grab a bobble or intercept a pass.'],
    ['BLOCK','Reach up to block. Stay out of the goal area.'],
    ['SAVE','Redirect the ball from beyond the edge.'],
    ['BOBBLE','Bobble after catching a shot toward the dome.'],
    ['PASS','Passing also clears that one-bobble rule.'],
  ],
  [
    ['BOBBLE','Tap again on descent for an explosion.'],
    ['↓+HEADER','Send a held live ball back down to the mat.'],
    ['LOW PASS','Hold Shift to pass low. Tap Kick on green.'],
    ['SPENS','Hold Shift + Spens. Release at the peak.'],
    ['REAR','Face away. Hold Shift and tap Rear.'],
    ['JUMP','Jump from behind your line. Drift forward.'],
    ['SHOOT','Free throw for one. Release at the peak.'],
    ['HEADER','Head your own toss on a free throw for two.'],
    ['KICK','Hold Shift + Kick. Release at the peak for 3.'],
  ],
]
const touchSystem=[
  ['D-PAD','Slide to move. Release to aim at the center.'],
  ['SHOOT','Hold to charge. On defense this becomes Block.'],
  ['BOBBLE','Look here for Catch, Steal or Rebound.'],
  ['SHIFT','Hold to see Low Pass, Spens or Rear.'],
  ['ACCEPT','Take the call or tap Play On to decline.'],
  ['NEXT','Continue after a whistle.'],
  ['REPLAY','Left/right steps. Up/down changes speed.'],
  ['RESET','Restart a practice drill.'],
  ['PAUSE','Resume, change players or open the game plan.'],
]
function binding(v:View,combo:string) {
  const device=guideDevice(v),pad=device===2,seat=device===1?1:0
  if(combo==='MOVE'){
    if(pad)return 'L STICK'
    if(device===3)return 'D-PAD'
    return v.prefs.bindings.keys[seat].slice(0,4).map(keyName).join('')
  }
  return combo.split('+').map(k=>v.input.label(k,seat,pad,device===3)).join('+')
}
export function guide(v:View) {
  const c=v.ctx, n=v.layer.tab
  mast(c,'PLAYBOOK')
  tabs(v,['ATTACK','DEFEND','MOVES','RULES','SYSTEM'])
  panel(c,20,130,600,256)
  const touch=guideDevice(v)===3
  const lines=n===3?rules:n===4?(touch?touchSystem:system):touch?touchPlays[n]:plays[n]
  const height=Math.floor(243/lines.length)
  lines.forEach(([key,help],i)=>{
    if(!touch && key==='SWITCH'){
      key=v.prefs.manualSwitch?'U':'K'
      if(v.prefs.manualSwitch)help='Switch players with or without the ball.'
    }
    const y=136+i*height
    if(i%2) box(c,26,y,587,height,'#102b55')
    const bindingText=n<3 && !touch?binding(v,key):key
    if(n!==3){
      box(c,38,y+5,100,22,P.black);box(c,38,y+4,99,20,P.edge);box(c,39,y+6,97,17,P.steel)
    }
    print(c,bindingText,88,y+10,1.42,P.yellow,'center',n===3?108:87,true)
    const text=n===2 && key==='SHIFT+K'?help.replace(' I ',' '+binding(v,'I')+' '):help
    print(c,text,151,y+10,1.57,P.white,'left',447)
  })
  if(n<3){
    const pad=v.input.device==='pad'
    const name=['KEYBOARD 1','KEYBOARD 2','GAMEPAD','TOUCH'][guideDevice(v)]
    stripe(c,27,401,125,25,P.steel)
    print(c,name,94,408,1.45,P.ice,'center',110,true)
    print(c,pad?buttonName(4)+'  DEVICE':v.input.device==='touch'?'TAP DEVICE TO SWITCH':'Q  DEVICE',173,409,1.45,P.white)
  } else print(c,n===3?'NDL RULES  /  OCT 2026':touch?'TOUCH CONTROLS':'DESKTOP SHORTCUTS',28,405,1.6,P.ice)
  button(v,0,touch?'KEY BINDINGS':'REMAP',401,395,212,35)
  footer(v,touch?'← →  PAGE     BUTTON NAMES CHANGE DURING PLAY':'← →  PAGE     ENTER  REMAP')
}
