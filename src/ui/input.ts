import type { Game } from '../game/model.ts'
import type { Input } from '../shared.ts'

export const actions=['up','down','left','right','pass','shoot','redirect','two'] as const
export type Key=typeof actions[number]
export type Bindings={ keys:string[]; mouse:number[]; pad:number[] }
export const defaultKeys:Bindings={
  keys:['KeyW','KeyS','KeyA','KeyD','Space','KeyL','KeyE','KeyQ'],
  mouse:[-1,-1,-1,-1,2,0,-1,-1],
  pad:[12,13,14,15,1,3,5,0],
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
// Touch targets follow actions independently of remapped keys.
export const touchCode=(key:Key)=>'Touch.'+key
const touchLabels=['↑','↓','←','→','PASS','SHOOT','POP UP','SHOOT 2']
const navKeys:Record<string,Nav>={
  KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down',
  ArrowLeft:'left',ArrowRight:'right',Enter:'ok',Space:'ok',NumpadEnter:'ok',
  Escape:'back',Backspace:'back',KeyP:'start',KeyE:'extra',KeyQ:'prev',Tab:'next',
}
const padNav:Record<number,Nav>={
  0:'ok',1:'back',2:'extra',3:'view',4:'prev',5:'next',8:'view',9:'start',12:'up',13:'down',14:'left',15:'right',
}
type Pad={id:string; axes:number[]; buttons:boolean[]}
export function readInput(keys:Set<string>,pad:Pad|undefined,b:Bindings):Input {
  const down=(key:Key)=>{
    const i=actions.indexOf(key)
    return !!pad?.buttons[b.pad[i]] || keys.has(touchCode(key)) ||
      keys.has(b.keys[i]) || b.mouse[i]>=0 && keys.has(mouseCode(b.mouse[i]))
  }
  const stick=(v:number=0)=>Math.abs(v)<.2 ? 0 : Math.sign(v)*Math.min(1,(Math.abs(v)-.2)/.8)
  const x=Number(down('right'))-Number(down('left')) || stick(pad?.axes[0])
  const y=Number(down('up'))-Number(down('down')) || -stick(pad?.axes[1]) || 0
  // In the new controls the old modifier bit carries only the two-point shot.
  // Keep the original packet shape for online play and recorded games.
  return {x,y,pump:false,toss:false,mod:down('two'),pass:down('pass'),shoot:down('shoot'),
    redirect:down('redirect'),switch:false}
}
// The old toss field carries a decision only during a penalty. Nothing on
// the court can request a manual bobble, a modifier or a jumping action.
function atWhistle(input:Input,game?:Game){
  if(game?.ref.penalty && input.redirect){
    input.toss=true
    input.redirect=false
  }
  return input
}
export class Controls {
  bindings:Bindings
  held=new Set<string>()
  tapped=new Set<string>()
  blocked=new Set<string>()
  private skipHeld=new Set<string>()
  pad?:Pad
  device:Device='keyboard'
  hasTouchPanel=false
  private suppressPad=false
  private padsBlocked=false
  constructor(bindings:Bindings){this.bindings=bindings}
  press(code:string){
    // A shot pressed while the intro skip is still held belongs to that
    // gesture. Keep it blocked until release, without delaying a fresh pass.
    if(this.skipHeld.size || this.suppressPad && this.pad?.buttons[0]){
      for(const action of ['shoot','two'] as const){
        const i=actions.indexOf(action)
        if(code===touchCode(action) || this.bindings.keys[i]===code ||
            mouseCode(this.bindings.mouse[i])===code)this.blocked.add(code)
      }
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
    this.suppressPad=!!this.pad?.buttons.some(Boolean)
  }
  blur(){this.clear();this.blocked.clear();this.skipHeld.clear()}
  poll(onPress:(nav:Nav|undefined,id:number)=>void, lost:()=>void) {
    const old=this.pad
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
    // Keep one controller even if another pad connects at a lower index.
    const connected=available.filter((p):p is Gamepad=>!!p?.connected)
    const active=connected.find(p=>p.index+' '+p.id===old?.id)??connected[0]
    const pad=this.pad=active?{id:active.index+' '+active.id,axes:[...active.axes],
      buttons:active.buttons.map(b=>b.pressed||b.value>.54)}:undefined
    if(old && old.id!==pad?.id){
      if(this.device==='pad')this.device='keyboard'
      lost()
      // Don't inherit a held shot or stick direction from a replacement.
      this.suppressPad=true
    }
    if(!pad)return
    if(this.skipHeld.size && (pad.buttons[this.bindings.pad[actions.indexOf('shoot')]] ||
        pad.buttons[this.bindings.pad[actions.indexOf('two')]]))this.suppressPad=true
    if(this.suppressPad) {
      if(!pad.buttons.some(Boolean) && !pad.axes.slice(0,2).some(v=>Math.abs(v)>.2))this.suppressPad=false
      return
    }
    for(let i=0;i<pad.buttons.length;i++){
      if(pad.buttons[i] && !old?.buttons[i]) {this.device='pad';onPress(padNav[i],i)}
    }
    for(let axis=0;axis<2;axis++){
      const v=pad.axes[axis]??0
      if(Math.abs(v)>.65 && Math.abs(old?.axes[axis]??0)<.65){
        this.device='pad'
        onPress(axis===0?v>0?'right':'left':v>0?'down':'up',-1)
      }
    }
  }
  sample(game?:Game):Input {
    const keys=this.tapped.size?new Set([...this.held,...this.tapped]):this.held
    this.tapped.clear()
    return atWhistle(readInput(keys,this.suppressPad?undefined:this.pad,this.bindings),game)
  }
  label(key:string,pad=this.device==='pad',touch=this.device==='touch') {
    const idx=key==='SPACE' || key==='K'?actions.indexOf('pass'):
      key==='POPUP'?actions.indexOf('redirect'):key==='TWO'?actions.indexOf('two'):
      defaultKeys.keys.findIndex(k=>keyName(k)===key)
    if(idx<0)return key
    if(touch && !pad)return touchLabels[idx]
    if(pad)return buttonName(this.bindings.pad[idx])
    const mouse=this.bindings.mouse[idx]
    if(mouse>=0 && idx>=4)return ['LMB','MMB','RMB','SIDE 1','SIDE 2'][mouse]
    return keyName(this.bindings.keys[idx])
  }
}
