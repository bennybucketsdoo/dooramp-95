import { P, box, panel, print, stripe } from './pixel.ts'
import { footer, mast } from './brand.ts'
import { button, tabs } from './menu.ts'
import type { View } from './view.ts'
import { buttonName, keyName } from './input.ts'

export function guideDevice(v:View) {
  if(v.layer.note==='keys')return 0
  if(v.layer.note==='pad')return 1
  if(v.layer.note==='touch')return 2
  return v.input.device==='pad'?1:v.input.device==='touch'?2:0
}

const plays=[
  [
    ['MOVE','Move around the mat. Your player bounces on their own.'],
    ['MOVE','Meet the ball to catch it automatically.'],
    ['MOVE','Inbound from the grass. Left/right circle, up enters.'],
    ['E','Drop a live ball. Tap again for a knee pop.'],
    ['E','Before it is live, tap once to pop on landing.'],
    ['K','Pass to your teammate or send the ball in.'],
    ['L','Hold to show the meter. Release in green.'],
    ['L','Shoot a live ball with your hands for one.'],
    ['L','Kick a loose ball on the mat for three.'],
    ['TWO','Hold for a two. Release in the tighter green zone.'],
  ],
  [
    ['MOVE','Stay between the ball and the dome.'],
    ['K','Get beside the carrier to steal before release.'],
    ['K','The same button blocks when they shoot.'],
    ['MOVE','Meet the ball with your hands in its path.'],
    ['AUTO','On a pass, control follows the closer defender.'],
    ['MOVE','Keep both feet on black at takeoff and landing.'],
    ['K','Accept a penalty at the whistle.'],
    ['E','Decline the penalty and play on.'],
  ],
  [
    ['L','Hold to shoot. The meter shows the point value.'],
    ['L','Release in green for the best accuracy.'],
    ['L','Longer shots have a smaller green zone.'],
    ['TWO','Lift a live ball to your forehead. Release for two.'],
    ['TWO','Before the pop, trap with your legs for a Spens two.'],
    ['TWO','Get close for a header. A shot from the back is harder.'],
    ['K','Pass to an open teammate near the front.'],
    ['L','Hold through the high pass. Release after the catch.'],
    ['L','Shoot near the dome to rack the net for one.'],
  ],
]
const rules=[
  ['OPENING','Shoot for possession. The shot adds no points.'],
  ['BEN RULE','Ben inbounds. Changes start next quarter.'],
  ['SUBS','Free at breaks. Confirm Bench Ben to sub him out.'],
  ['CLOCK','Ball hits mat or springs to start. Ground pauses.'],
  ['MAKE IT LIVE','The ball rebounds off the mat onto your knee.'],
  ['SCORING','Hand shot 1, self header 2, kick from the mat 3.'],
  ['SPENS','Leg catch to leg shot scores two without a pop.'],
  ['LINE','A made shot launched beyond your line is erased.'],
  ['TIMING','Twos need a tighter release. Threes are tighter still.'],
  ['DEFENSE','Keep clear of the goal when blocking.'],
  ['RE-POP','Catch your next knee pop to set a new line.'],
]
const system=[
  ['ESC','Pause, resume or go back. Gamepad uses Start.'],
  ['R','Replay. Space pauses, arrows step or set speed, Z zooms.'],
  ['C','Open the court picker from Team Select.'],
  ['T','Team timeout with possession between plays.'],
  ['B / F4','Box score or game plan for CPU teammates.'],
  ['G / TAB','Retry a lesson or return to Lessons after a play.'],
  ['F3','Toggle physics view. Change training cues in Options.'],
  ['M / F','Toggle mute or fullscreen.'],
]
const touchSystem=[
  ['D-PAD','Slide to move. Your player bounces automatically.'],
  ['SHOOT','Hold until the meter reaches green, then release.'],
  ['DROP','Drop a live ball, then tap Pop Up for a new line.'],
  ['HEADER 2','Becomes Spens 2 before the pop. Hold to shoot.'],
  ['PASS','This button becomes Steal or Block on defense.'],
  ['AUTO','Follow the marker to see who you control.'],
  ['ACCEPT','Take the call or tap Play On to decline.'],
  ['NEXT','Continue after a whistle.'],
  ['REPLAY','Left/right steps. Up/down changes speed.'],
  ['RESET','Restart a practice drill.'],
  ['PAUSE','Resume, change players or open the game plan.'],
]
function binding(v:View,combo:string) {
  const device=guideDevice(v),pad=device===1
  if(combo==='MOVE'){
    if(pad)return 'L STICK'
    if(device===2)return 'D-PAD'
    return v.prefs.bindings.keys.slice(0,4).map(keyName).join('')
  }
  return v.input.label(combo,pad,device===2)
}
export function guide(v:View) {
  const c=v.ctx, n=v.layer.tab
  mast(c,'PLAYBOOK')
  tabs(v,['ATTACK','DEFEND','MOVES','RULES','SYSTEM'])
  panel(c,20,130,600,256)
  const touch=guideDevice(v)===2
  const lines=n===3?rules:n===4?(touch?touchSystem:system):plays[n]
  const height=Math.floor(243/lines.length)
  const mode=v.remoteSeat==null?undefined:v.game.setup.multiplayer
  const fixed=mode==='coop'||mode==='duos'
  lines.forEach(([key,help],i)=>{
    if(fixed && key==='AUTO'){
      key='TEAM'
      help='Keep your position. A sub becomes your new player.'
    }
    if(touch && n===1 && key==='K')key=i===1?'STEAL':i===2?'BLOCK':'ACCEPT'
    if(touch && n===1 && key==='E')key='PLAY ON'
    if(n===0 && guideDevice(v)===0 && key==='L' && i===6 && binding(v,key)==='LMB')
      help='Hold left click. Release when the meter turns green.'
    if(n===0 && key==='K' && binding(v,key)==='RMB')
      help='Right-click to pass or send the ball in.'
    const y=136+i*height
    if(i%2) box(c,26,y,587,height,'#102b55')
    const bindingText=touch && n===0 && i===3?'DROP':n<3?binding(v,key):key
    if(n!==3){
      box(c,38,y+5,100,22,P.black);box(c,38,y+4,99,20,P.edge);box(c,39,y+6,97,17,P.steel)
    }
    print(c,bindingText,88,y+10,1.42,P.yellow,'center',n===3?108:87,true)
    print(c,help,151,y+10,1.57,P.white,'left',447)
  })
  if(n<3){
    const pad=v.input.device==='pad'
    const name=['KEYS + MOUSE','GAMEPAD','TOUCH'][guideDevice(v)]
    stripe(c,27,401,125,25,P.steel)
    print(c,name,94,408,1.45,P.ice,'center',110,true)
    print(c,pad?buttonName(4)+'  DEVICE':v.input.device==='touch'?'TAP DEVICE TO SWITCH':'Q  DEVICE',173,409,1.45,P.white)
  } else print(c,n===3?'NDL RULES  /  OCT 2026':touch?'TOUCH CONTROLS':'DESKTOP SHORTCUTS',28,405,1.6,P.ice)
  button(v,0,touch?'KEY BINDINGS':'REMAP',401,395,212,35)
  footer(v,touch?'← →  PAGE     BUTTON NAMES CHANGE DURING PLAY':'← →  PAGE     ENTER  REMAP')
}
