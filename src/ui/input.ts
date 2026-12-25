import { neutral } from '../shared.ts'
import type { Input, Pair } from '../shared.ts'

export const actions=['up','down','left','right','pump','toss','pass','shoot','redirect','mod','switch'] as const
export type Key=typeof actions[number]
export type Bindings={ keys:Pair<string[]>; mouse:Pair<number[]>; pad:number[] }
export const defaultKeys:Bindings={
  keys:[
    ['KeyW','KeyS','KeyA','KeyD','Space','KeyJ','KeyK','KeyL','KeyI','ShiftLeft','KeyU'],
    ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Numpad0','Numpad1','Numpad2','Numpad3','Numpad5','ShiftRight','Numpad4'],
  ],
  // Each mouse button belongs to one action across the two local seats.
  mouse:[[-1,-1,-1,-1,4,1,3,0,2,-1,-1],Array(actions.length).fill(-1)],
  pad:[12,13,14,15,0,2,1,3,5,6,4],
}
export const mouseName=(button:number)=>['LEFT','MIDDLE','RIGHT','SIDE 1','SIDE 2'][button]??'-'
export const mouseCode=(button:number)=>'Mouse'+button
const xbox=['A','B','X','Y','LB','RB','LT','RT','VIEW','START','LS','RS','↑','↓','←','→','HOME']
export const buttonName=(idx:number)=>xbox[idx]??('B'+idx)
export function keyName(code:string) {
  const name:Record<string,string>={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
    ShiftLeft:'SHIFT',ShiftRight:'R SHIFT',ControlLeft:'CTRL',ControlRight:'R CTRL',Backspace:'BKSP',Space:'SPACE',
    Semicolon:'SEMICOLON',Quote:"'",Backslash:'SLASH',BracketLeft:'[',BracketRight:']',Slash:'/',Period:'.',Comma:',',
    CapsLock:'CAPS',Minus:'-',Equal:'=',Backquote:'TILDE',AltLeft:'ALT',AltRight:'R ALT'}
  return name[code]??code.replace(/^Key|^Digit/g,'').replace('Numpad','NUM ').toUpperCase()
}
export const reserved=['Escape','Enter','Backspace','Tab','F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F12',
  'KeyT','KeyG','KeyM','KeyP','KeyR','KeyB','KeyF','KeyZ','MetaLeft','MetaRight','ContextMenu']

export type Nav='up'|'down'|'left'|'right'|'ok'|'back'|'start'|'extra'|'prev'|'next'|'view'|'courts'|'trade'
export type Device='keyboard'|'pad'|'touch'
// Touch buttons are fixed P1 actions, independent of both keyboard layouts.
export const touchCode=(key:Key)=>'Touch.'+key
const touchLabels=['↑','↓','←','→','JUMP','TOSS','PASS','SHOOT','KICK','SHIFT','SWITCH']
const navKeys:Record<string,Nav>={
  KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down',
  ArrowLeft:'left',ArrowRight:'right',Enter:'ok',Space:'ok',NumpadEnter:'ok',
  Escape:'back',Backspace:'back',KeyP:'start',KeyE:'extra',KeyQ:'prev',Tab:'next',
}
const padNav:Record<number,Nav>={
  0:'ok',1:'back',2:'extra',3:'view',4:'prev',5:'next',8:'view',9:'start',12:'up',13:'down',14:'left',15:'right',
}
type Pad={id:string; axes:number[]; buttons:boolean[]}
export function readInput(keys:Set<string>,pad:Pad|undefined,b:Bindings,seat:0|1):Input {
  const down=(key:Key)=>{
    const idx=actions.indexOf(key)
    return keys.has(b.keys[seat][idx]) || keys.has(mouseCode(b.mouse[seat][idx])) || !!pad?.buttons[b.pad[idx]]
      || seat===0 && keys.has(touchCode(key))
  }
  const stick=(v:number=0)=>Math.abs(v)<.2 ? 0 : Math.sign(v)*Math.min(1,(Math.abs(v)-.2)/.8)
  const x=Number(down('right'))-Number(down('left')) || stick(pad?.axes[0])
  const y=Number(down('up'))-Number(down('down')) || -stick(pad?.axes[1])
  return {x,y,pump:down('pump'),toss:down('toss'),pass:down('pass'),shoot:down('shoot'),
    redirect:down('redirect'),mod:down('mod'),switch:down('switch')}
}
export class Controls {
  bindings:Bindings
  held=new Set<string>()
  tapped=new Set<string>()
  blocked=new Set<string>()
  private skipHeld=new Set<string>()
  pads:Pad[]=[]
  device:Device='keyboard'
  hasTouchPanel=false
  suppressPads=false
  private padsBlocked=false
  constructor(bindings:Bindings){this.bindings=bindings}
  press(code:string){
    // A shot pressed while the intro skip is still held belongs to that
    // gesture. Keep it blocked until release, without delaying a fresh pass.
    if(this.skipHeld.size || this.suppressPads && this.pads.some(p=>p.buttons[0])){
      const shoot=actions.indexOf('shoot')
      if(code===touchCode('shoot') || this.bindings.keys.some(row=>row[shoot]===code) ||
          this.bindings.mouse.some(row=>mouseCode(row[shoot])===code))this.blocked.add(code)
    }
    if(!this.blocked.has(code)) {this.held.add(code);this.tapped.add(code)}
    this.device=code.startsWith('Touch.')?'touch':'keyboard'
    return navKeys[code]
  }
  release(code:string){this.blocked.delete(code);this.held.delete(code);this.skipHeld.delete(code)}
  clear(skipIntro=false) {
    for(const code of this.held){
      this.blocked.add(code)
      if(skipIntro)this.skipHeld.add(code)
    }
    this.held.clear();this.tapped.clear()
    this.suppressPads=this.pads.some(p=>p.buttons.some(Boolean))
  }
  blur(){this.clear();this.blocked.clear();this.skipHeld.clear()}
  poll(onPress:(nav:Nav|undefined,id:number,seat:number)=>void, lost:()=>void) {
    const old=this.pads
    // Hosts can deny controller access to an iframe. Do not let that stop
    // the frame loop or retry a permissions error on every animation frame.
    let available:(Gamepad|null)[]=[]
    if(!this.padsBlocked){
      try{available=navigator.getGamepads?.()??[]}
      catch(error){
        if(!(error instanceof DOMException && error.name==='SecurityError'))throw error
        this.padsBlocked=true
        if(this.device==='pad')this.device='keyboard'
      }
    }
    const list=available.filter((p):p is Gamepad=>!!p?.connected)
    this.pads=list.slice(0,2).map(p=>({id:p.index+' '+p.id,axes:[...p.axes],buttons:p.buttons.map(b=>b.pressed||b.value>.54)}))
    if(old.some(prev=>!this.pads.some(p=>p.id===prev.id))) lost()
    if(this.skipHeld.size && this.pads.some(p=>p.buttons[this.bindings.pad[actions.indexOf('shoot')]]))this.suppressPads=true
    if(this.suppressPads) {
      if(!this.pads.some(p=>p.buttons.some(Boolean))) this.suppressPads=false
      return
    }
    this.pads.forEach((pad,seat)=>{
      const prev=old.find(x=>x.id===pad.id)
      for(let i=0;i<pad.buttons.length;i++){
        if(pad.buttons[i] && !prev?.buttons[i]) {this.device='pad';onPress(padNav[i],i,seat)}
      }
      for(let axis=0;axis<2;axis++){
        const v=pad.axes[axis]??0
        if(Math.abs(v)>.65 && Math.abs(prev?.axes[axis]??0)<.65){
          this.device='pad'
          onPress(axis===0?v>0?'right':'left':v>0?'down':'up',-1,seat)
        }
      }
    })
  }
  sample(humans:number):Pair<Input> {
    const keys=this.tapped.size?new Set([...this.held,...this.tapped]):this.held
    this.tapped.clear()
    const pads=this.suppressPads?[]:this.pads
    const duo=humans===2 && pads.length===1
    return [readInput(keys,duo?undefined:pads[0],this.bindings,0),
      humans===2?readInput(keys,duo?pads[0]:pads[1],this.bindings,1):neutral()]
  }
  label(key:string,seat:0|1=0,pad=this.device==='pad',touch=this.device==='touch') {
    const idx=defaultKeys.keys[0].findIndex(k=>keyName(k)===key)
    if(idx<0) return key
    if(touch && seat===0 && !pad)return touchLabels[idx]
    return pad?buttonName(this.bindings.pad[idx]):keyName(this.bindings.keys[seat][idx])
  }
}
