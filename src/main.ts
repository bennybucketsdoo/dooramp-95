import { mouseCode } from './ui/input.ts'
import { mobileDevice, touchPanel } from './ui/touch.ts'
import { App } from './app.ts'
import type { HitArea } from './ui/view.ts'
const canvas=document.querySelector<HTMLCanvasElement>('#game')!
const cover=document.querySelector<HTMLImageElement>('#cover')!
const app=new App(canvas,cover)
const v=app.v
const touch=mobileDevice()?touchPanel(app,canvas):undefined
function layout(){
  if(touch)return touch.layout()
  const fit=Math.min(window.innerWidth/640,window.innerHeight/480)
  // Prefer integer scaling near an exact fit. Use the remaining area on laptops.
  const scale=fit>=1 && fit%1<.13?Math.floor(fit):fit
  canvas.style.width=Math.round(640*scale)+'px'
  canvas.style.height=Math.round(480*scale)+'px'
}
layout()
window.addEventListener('resize',layout)
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||['F5','F11','F12'].includes(e.code)) return
  // Keep keyboard navigation back to the host page available when embedded.
  if(e.code==='Tab' && window.self!==window.top && (e.shiftKey || !['remap','review'].includes(v.layer.page)))return
  e.preventDefault()
  app.unlock()
  if(e.repeat && !['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Backspace'].includes(e.code))return
  const nav=v.input.press(e.code)
  app.key(e.code,nav,e.key)
})
window.addEventListener('keyup',e=>v.input.release(e.code))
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
// Mouse events report each button separately, including pass + redirect chords.
canvas.addEventListener('contextmenu',e=>e.preventDefault())
canvas.addEventListener('auxclick',e=>e.preventDefault())
window.addEventListener('mouseup',e=>{
  if(e.target===canvas)e.preventDefault()
  v.input.release(mouseCode(e.button))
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
    if(e.button===0&&(app.segment()==='interval'||x>=508&&y<=57)&&app.skipShow())return
    if(v.layer.opening!=null&&v.input.bindings.mouse.some(row=>row.includes(e.button)))
      v.layer.opening=undefined
    v.input.press(mouseCode(e.button))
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
  requestAnimationFrame(loop)
}
window.addEventListener('pagehide',()=>app.sound.destroy(),{once:true})
requestAnimationFrame(loop)
