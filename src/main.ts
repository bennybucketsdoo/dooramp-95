import { mouseCode } from './ui/input.ts'
import { mobileDevice, touchPanel } from './ui/touch.ts'
import { App } from './app.ts'
import HostWorker from './online/host.worker.ts?worker&inline'
import { openInternet } from './online/internet.ts'
import { openEditor } from './ui/rooms.ts'
import type { HitArea } from './ui/view.ts'
const canvas=document.querySelector<HTMLCanvasElement>('#game')!
const cover=document.querySelector<HTMLImageElement>('#cover')!
const app=new App(canvas,cover)
const v=app.v
v.online.createWorker=()=>new HostWorker({name:'Dooramp match'})
v.online.openInternet=openInternet
const touch=mobileDevice()?touchPanel(app,canvas):undefined
// Only the text entry itself leaves the pixel canvas. Native editing provides
// mobile keyboards, paste, selection and an accessible copy-link fallback.
const entry=document.createElement('input')
entry.id='room-entry';entry.hidden=true
entry.type='text';entry.autocomplete='off';entry.spellcheck=false;entry.maxLength=350
entry.style.cssText='position:fixed;z-index:5;background:#07132d;color:#fff8df;border:2px solid #6791ce;text-align:center;font-family:monospace;user-select:text;box-sizing:border-box;outline-color:#5fe8ff;border-radius:0'
document.body.append(entry)
function placeEntry(){
  if(entry.hidden)return
  const box=canvas.getBoundingClientRect(),scale=box.width/640
  const short=entry.value.length<=6
  Object.assign(entry.style,{left:box.left+50*scale+'px',top:box.top+201*scale+'px',
    width:540*scale+'px',height:60*scale+'px',fontSize:Math.max(16,(short?34:17)*scale)+'px',
    fontWeight:short?'bold':'normal',letterSpacing:short?10*scale+'px':'normal',
    textTransform:short?'uppercase':'none'})
}
entry.addEventListener('input',()=>{v.editing=entry.value;v.online.error='';placeEntry()})
entry.addEventListener('keydown',e=>{
  e.stopPropagation()
  if(entry.readOnly && ['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)){
    e.preventDefault()
    if(!e.repeat)app.nav(e.key==='ArrowRight'||e.key==='ArrowDown'?'right':'left')
  }else if(e.key==='Enter'||e.key==='Escape'){
    e.preventDefault()
    if(!e.repeat && !e.isComposing){app.unlock();app.nav(e.key==='Enter'?'ok':'back')}
  }
})
app.onPageChange=()=>{
  const page=v.layer.page
  entry.hidden=page!=='join' && page!=='invite'
  if(entry.hidden){entry.blur();return}
  entry.readOnly=page==='invite'
  entry.enterKeyHint='go'
  entry.placeholder=entry.readOnly?'':'------'
  entry.autocapitalize='characters'
  entry.setAttribute('aria-label',page==='join'?'Room code or invite link':v.editing.length===6?'Room code':'Invite link')
  entry.value=v.editing
  placeEntry();entry.focus();entry.select()
}
function layout(){
  if(touch)return touch.layout()
  const fit=Math.min(window.innerWidth/640,window.innerHeight/480)
  // Prefer integer scaling near an exact fit. Use the remaining area on laptops.
  const scale=fit>=1 && fit%1<.13?Math.floor(fit):fit
  canvas.style.width=Math.round(640*scale)+'px'
  canvas.style.height=Math.round(480*scale)+'px'
}
layout()
window.addEventListener('resize',()=>{layout();placeEntry()})
const roomCode=v.online.invitedCode
if(roomCode){
  v.layer.row=1;app.go('online',1)
  openEditor(app,'join',roomCode)
}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||['F5','F11','F12'].includes(e.code)) return
  // Keep keyboard navigation back to the host page available when embedded.
  if(e.code==='Tab' && window.self!==window.top && (e.shiftKey || v.layer.page!=='remap'))return
  e.preventDefault()
  app.unlock()
  if(e.repeat && !['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Backspace'].includes(e.code))return
  const nav=v.input.press(e.code)
  app.key(e.code,nav,e.key)
  app.sendOnlineInput()
})
window.addEventListener('keyup',e=>{
  v.input.release(e.code)
  app.sendOnlineInput()
})
window.addEventListener('blur',()=>app.pauseOnLoss('GAME PAUSED'))
document.addEventListener('visibilitychange',()=>{if(document.hidden) app.pauseOnLoss('GAME PAUSED')})
function point(e:MouseEvent) {
  const r=canvas.getBoundingClientRect()
  const x=(e.clientX-r.left)*640/r.width,y=(e.clientY-r.top)*480/r.height
  const hit=(a:HitArea)=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h
  return {x,y,target:v.targets.slice().reverse().find(hit)}
}
canvas.addEventListener('pointermove',e=>{
  const {target}=point(e)
  canvas.style.cursor=target?'pointer':'default'
  if(!v.binding && target && target.row>=0) v.layer.row=target.row
})
// Keep mouse button presses independent of keyboard and gamepad input.
canvas.addEventListener('contextmenu',e=>e.preventDefault())
canvas.addEventListener('auxclick',e=>e.preventDefault())
window.addEventListener('mouseup',e=>{
  if(e.target===canvas)e.preventDefault()
  v.input.release(mouseCode(e.button))
  app.sendOnlineInput()
})
canvas.addEventListener('mousedown',e=>{
  e.preventDefault()
  canvas.focus()
  app.unlock()
  if(e.button<0 || e.button>4)return
  if(v.binding){
    app.key(mouseCode(e.button),undefined,'')
    return
  }
  if(v.layer.page==='game' && (!v.lesson || v.lesson.result==='playing')){
    // A click on the skip label never fires a mouse-bound shot. Elsewhere
    // a bound button can go straight into the opening possession attempt.
    const {x,y}=point(e)
    v.input.press(mouseCode(e.button))
    if(e.button===0&&(app.segment()==='interval'||x>=508&&y<=57)&&app.skipShow())return
    if(v.layer.opening!=null&&v.input.bindings.mouse.includes(e.button))app.openingInput()
    app.sendOnlineInput()
    return
  }
  if(e.button===0)activate(e)
})
canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'){
    if(v.layer.page==='game')canvas.setPointerCapture(e.pointerId)
    return
  }
  e.preventDefault()
  if(!v.binding)activate(e)
})
function activate(e:MouseEvent){
  canvas.focus()
  app.unlock()
  v.input.device=touch && e instanceof PointerEvent && e.pointerType!=='mouse'?'touch':'keyboard'
  const {target,x}=point(e)
  if(!target || v.binding)return
  if(target.row<=-10){
    v.layer.tab=-10-target.row
    if(v.layer.page==='seasonHub')v.layer.newsPage=0
    app.sound.cue('move')
    return
  }
  if(v.layer.page==='replay' && !target.row && v.clip){
    const c=v.clip
    c.paused=true;c.tick=c.frames[0].tick+Math.max(0,Math.min(1,(x-26)/586))*(c.frames.at(-1)!.tick-c.frames[0].tick)
    return
  }
  if(target.row>=0) v.layer.row=target.row
  app.nav(target.action??'ok')
}
function loop(t:number){
  app.update(t)
  touch?.update()
  if(!entry.hidden)placeEntry()
  requestAnimationFrame(loop)
}
window.addEventListener('pagehide',()=>{v.online.close(false);app.sound.destroy()},{once:true})
requestAnimationFrame(loop)
