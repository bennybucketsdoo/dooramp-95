import type { App } from '../app.ts'
import { winterStage } from './breaks.ts'
import { actions, touchCode } from './input.ts'
import type { Controls, Key, Nav } from './input.ts'
import type { TouchSize } from './settings.ts'
import { actionSlots, touchActions, touchTiming } from './touchActions.ts'
import { course } from '../practice/tutorial.ts'
import { coach, type CoachAction } from '../practice/coach.ts'
import { canCoach } from '../online/protocol.ts'
import { glyphPath } from './pixel.ts'
import type { View } from './view.ts'

// A small desktop window alone should never bring up a second controller.
// iPadOS may identify itself as a Mac, even with a keyboard connected.
export function mobileDevice(){
  return navigator.maxTouchPoints>0 && (/Android|iPhone|iPod|iPad/i.test(navigator.userAgent)
    || navigator.platform==='MacIntel' && navigator.maxTouchPoints>1
    || matchMedia('(pointer: coarse) and (hover: none)').matches && !matchMedia('(any-pointer: fine)').matches)
}

export function touchSize(w:number,h:number,size:TouchSize='medium'){
  const stacked=w<=h
  const scale=size==='small'?.82:size==='large'?1.18:1
  const normal=Math.min(w*.212,Math.max(122,w*.179),178)
  const room=Math.max(Math.min(110,normal),normal*scale)
  const fit=Math.floor(stacked?Math.min(w,h*.72):Math.min(h*4/3,w-room*2))
  const width=fit>=640 && fit%640<83?fit-fit%640:fit
  const height=Math.round(width*.75)
  const space=stacked?w/2:(w-width)/2
  // On very wide screens shrink the controls themselves, even if there's
  // already enough space beside a full-height court. Leave room for thumbs.
  const gap=Math.max(3,Math.min(10,Math.floor(space*(size==='large'?.032:.049))))
  const rail=Math.floor(Math.min(184*scale,space-gap*2,Math.max(100,space*Math.min(1,scale)-gap*2)))
  const depth=Math.floor(Math.min((stacked?h-height-gap*2:h)-gap*2,rail*2.05,364*scale))
  const bar=Math.floor(Math.min(44*Math.max(1,scale),depth*.176))
  const key=Math.floor(Math.min(65*scale,depth*.219))
  const pad=Math.min(rail,depth-bar-key-gap*2)
  return {stacked,width,height,gap,rail,depth,bar,key,pad}
}

type Direction=Extract<Key,'up'|'down'|'left'|'right'>
// Centered normalized coordinates, with a neutral region and eight sectors.
export function directions(x:number,y:number,menu:boolean):Direction[]{
  if(x*x+y*y<.22**2)return []
  const a=Math.abs(x),b=Math.abs(y),hor=x>0?'right':'left',ver=y>0?'down':'up'
  if(menu)return [a>b?hor:ver]
  return b<a*.414?[hor]:a<b*.414?[ver]:[hor,ver]
}

// A single button can have more than one owner. Releasing a thumb or sliding
// through the D-pad center must not drop another finger's charged shot.
export class TouchHolds {
  private pointers=new Map<number,Key[]>()
  private keys=new Set<Key>()
  private input:Controls
  constructor(input:Controls){this.input=input}
  set(id:number,keys:Key[]){
    if(keys.length)this.pointers.set(id,keys)
    else this.pointers.delete(id)
    const next=new Set([...this.pointers.values()].flat())
    for(const k of this.keys)if(!next.has(k))this.input.release(touchCode(k))
    for(const k of next)if(!this.keys.has(k))this.input.press(touchCode(k))
    this.keys=next
  }
  clear(){
    this.pointers.clear()
    for(const k of this.keys)this.input.release(touchCode(k))
    this.keys.clear()
  }
}

type Command=Key|Nav|'pause'|'mute'|'full'|'reset'|'injury'|'timeout'
const icons:Record<string,string>={
  '-':'M6 1h4v2H6z M4 3h2v4H4z M10 3h2v4h-2z M2 7h12v8H2z M7 9v4h2V9z',
  '↑':'M1 11L8 4l7 7v2H1z',
  '↓':'M1 5l7 7 7-7V3H1z',
  '←':'M11 1L4 8l7 7h2V1z',
  '→':'M5 1l7 7-7 7H3V1z',
  FULL:'M0 0h6v2H2v4H0z M10 0h6v6h-2V2h-4z M0 10h2v4h4v2H0z M10 14h4v-4h2v6h-6z',
  SOUND:'M0 5h3L8 1v14l-5-4H0z M10 5h2v6h-2z M13 2h1v2h1v8h-1v2h-1z',
  MUTE:'M0 5h3L8 1v14l-5-4H0z M10 5h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z',
}
function face(id:Command,text:string){
  const icon=icons[text],d=icon||glyphPath(text)
  const width=icon?16:text.length*6-1
  const size=icon?19:width*(id==='ok'||id==='shoot'?2.45:1.92)
  const svg='<svg viewBox="0 0 '+width+' '+(icon?16:7)+'" aria-hidden="true"><path d="'+d+'"/></svg>'
  return {size,svg}
}
function button(id:Command,text:string,label=text){
  const {size,svg}=face(id,text)
  return '<button type="button" data-action="'+id+'" data-label="'+text+'" aria-label="'+label+'" style="--label:'+size+'px">'+svg+'</button>'
}
// The otherwise empty pop-up slot on the title screen. Never covers the game.
const rotateHint='<svg class="rotate-hint" viewBox="0 0 114 28" role="img" aria-label="Turn sideways for a wider view">'+
  '<path fill="#ffca36" d="M2 14h2V7h3V4H4v3H2z M7 2h7v2H7z M14 4h3v3h3V4h2v7h-7V9h3V7h-4z"/>'+
  '<path fill="#a7cff5" d="M5 14h20v12H5z M7 16v8h14v-8z M22 19v2h1v-2z"/>'+
  '<path d="'+glyphPath('TURN SIDEWAYS')+'" transform="translate(32 5)"/>'+
  '<path d="'+glyphPath('FOR WIDE VIEW')+'" transform="translate(32 17)"/></svg>'
const stick=button('up','↑','Up')+button('left','←','Left')+button('right','→','Right')+button('down','↓','Down')

function menuButtons(v:View){
  const {page,row,tab}=v.layer
  let extra='',back=page==='home'?'':button('back','BACK'),confirm='SELECT'
  if(page==='home')extra=button('view','NEWS')
  if(page==='online')confirm=row?'JOIN':'HOST'
  if(page==='join')confirm='JOIN'
  if(page==='invite')confirm='COPY'
  if(page==='seasonSlots'&&v.seasons.slots[row])extra=button('extra','NEW')
  if(page==='seasonExtras')confirm='RETURN'
  if(page==='seasonStage'){confirm='SKIP';back=''}
  if(page==='seasonSetup'&&row===3)confirm='DRAFT'
  if(page==='seasonDraft'){
    extra=button('extra','LISTS')
    confirm=tab?'RETURN':v.seasons.current?.franchise?.phase==='cuts'?'CUT':'DRAFT'
  }
  if(page==='seasonHub'){
    if(tab===5)extra=button('prev','PREV','Previous team')+button('extra','NEXT','Next team')
    else if(tab===1||tab===2||tab===4)extra=button('extra','PAGE')
    confirm=['PLAY','SIM','LINEUP','SLOTS',v.seasons.current?.franchise?.offer?'OFFER':'TRADE','SETTINGS'][row]
    if(row===0&&v.seasons.current?.champion!=null)confirm='NEXT'
  }
  if(page==='seasonTrade'&&v.layer.trade?.phase==='select')
    extra=button('prev','PREV','Previous team')+button('extra','NEXT','Next team')
  if(page==='seasonTrade'&&v.layer.trade?.phase==='incoming')confirm=['DECLINE','COUNTER','ACCEPT'][row]
  if(page==='seasonConfirm')confirm=v.layer.note==='settings'?
    (row===3?'SAVE':row===4?'CANCEL':'CHANGE'):row?'YES':'CANCEL'
  if(page==='benWarning')confirm=row?'BENCH':'KEEP'
  if(page==='paper'){confirm='CONTINUE';back=''}
  if(page==='news')confirm='NEXT'
  if(page==='matchup'){
    extra=button('view','PLAN')+button(row<2?'extra':'courts',row<2?'RENAME':'COURT')
    if(row===5)confirm='START'
  }
  if(page==='rename')confirm='SAVE'
  if(page==='courts')extra=button('view','TOUR')
  if(page==='lessons'){
    const state=v.tutorial.assist?'ON':'OFF'
    extra=button('extra','HELP '+state,'Green release assist '+state)
    confirm='START'
  }
  if(page==='controls' && tab!==3)extra=button('extra','DEVICE')
  if(page==='interval'){
    if(winterStage(v))confirm='SKIP'
    else extra=button('extra','SUBS')+button('view','REPLAY')
  }
  if(page==='sub' && v.game.ref.timeout==='injury')extra=button('injury','FALSE')
  if(page==='replay'){
    if(v.clip?.highlight){confirm='SKIP';back=''}
    else{
      extra=button('extra','ZOOM')
      confirm=v.clip?.paused?'PLAY':'PAUSE'
    }
  }
  if(page==='hustle'||page==='crowd'||page==='celebrations')confirm=v.layer.paused?'PLAY':'PAUSE'
  if(page==='game'){
    const success=v.lesson?.result==='success'
    back=button('pause','PAUSE')
    extra=button('extra','LESSONS','Return to lesson menu')+(success?button('reset','RETRY'):'')
    confirm=success?(v.game.practice===course.at(-1)?'FINISH':'NEXT'):'RETRY'
  }
  if(v.binding)return {bar:'',middle:button('back','CANCEL'),bottom:''}
  return {bar:extra,middle:back,bottom:button('ok',confirm)}
}

export function touchPanel(app:App,canvas:HTMLCanvasElement){
  const v=app.v, input=v.input
  input.device='touch'
  input.hasTouchPanel=true
  canvas.setAttribute('aria-label','Dooramp 95. Tap an option or use the direction pad and Select.')
  const panel=document.createElement('div')
  panel.id='touch'
  panel.innerHTML='<section class="rail left" aria-label="Movement"><div class="row"></div>'+
    '<div data-stick>'+stick+'</div><div class="bottom"></div></section>'+
    '<section class="rail right" aria-label="Actions"><div class="row"></div>'+
    '<div class="middle"></div><div class="bottom"></div></section>'
  const find=(s:string)=>panel.querySelector<HTMLElement>(s)!
  canvas.replaceWith(panel)
  panel.insertBefore(canvas,find('.right'))
  const audio=find('.left .row'),pop=find('.left .bottom'),pad=find('[data-stick]')
  const bar=find('.right .row'),middle=find('.middle'),bottom=find('.right .bottom')
  // Keep the same touch targets and finger ownership when a label changes.
  // Only draw new glyphs for the buttons that actually changed.
  const keys=actionSlots.map(id=>{
    // Retain the input even when the current move temporarily locks a slot.
    const el=document.createElement('button')
    el.type='button'
    el.dataset.action=id
    return {id,el}
  })
  function relabel(guide?:CoachAction){
    const current=touchActions(v.game,v.remoteSeat)
    const perfect=v.prefs.meter?touchTiming(v.game,current,v.remoteSeat):undefined
    for(const {id,el} of keys){
      el.toggleAttribute('data-perfect',id===perfect)
      const text=current[id]
      const release=(guide==='release' || v.lesson?.green===true) && text==='RELEASE'
      el.toggleAttribute('data-guide',text!=='-' && (id===guide || release))
      if(el.dataset.label===text)continue
      const {size,svg}=face(id,text)
      el.dataset.label=text
      el.setAttribute('aria-label',text==='-'?'Unavailable':text)
      el.setAttribute('aria-disabled',String(text==='-'))
      el.style.setProperty('--label',size+'px')
      el.innerHTML=svg
    }
  }
  const holds=new TouchHolds(input)
  const fingers=new Map<number,string[]>()
  let layer=v.layer,last='',stickID:number|undefined
  function clear(){
    holds.clear()
    input.release('Touch.skip')
    fingers.clear()
    stickID=undefined
    paint()
  }
  function paint(){
    const pressed=new Set([...fingers.values()].flat())
    for(const el of panel.querySelectorAll('button'))el.toggleAttribute('data-held',pressed.has(el.dataset.action!))
  }
  let fitted:TouchSize|undefined
  function layout(){
    clear()
    fitted=v.prefs.touchSize
    panel.dataset.size=fitted
    const size=touchSize(panel.clientWidth,panel.clientHeight,fitted)
    panel.classList.toggle('stacked',size.stacked)
    canvas.style.width=size.width+'px'
    canvas.style.height=size.height+'px'
    canvas.style.imageRendering=size.width<640?'auto':'pixelated'
    for(const [name,value] of Object.entries({w:size.rail,h:size.depth,bar:size.bar,key:size.key,pad:size.pad,gap:size.gap}))
      panel.style.setProperty('--'+name,value+'px')
    if(!editor.hidden)placeEditor()
  }

  // Present a real input for software keyboards only while editing a name.
  const editor=document.createElement('input')
  editor.hidden=true
  editor.maxLength=18
  editor.setAttribute('aria-label','Team name')
  editor.enterKeyHint='done'
  panel.append(editor)
  function placeEditor(){
    editor.style.left=canvas.offsetLeft+canvas.clientWidth*.5+'px'
    editor.style.top=canvas.offsetTop+canvas.clientHeight*.485+'px'
    editor.style.width=canvas.clientWidth*.67+'px'
    editor.style.height=Math.max(26,canvas.clientHeight*.108)+'px'
  }
  editor.addEventListener('input',()=>{v.editing=editor.value=editor.value.replace(/[^a-z0-9 .'&-]/ig,'')})
  editor.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();app.nav(e.key==='Enter'?'ok':'back')}
  })
  function update(){
    const {game,lesson,clip,prefs}=v,l=v.layer
    if(fitted && prefs.touchSize!==fitted)layout()
    if(layer!==l){
      clear()
      layer=l
      if(l.page==='rename'){
        editor.hidden=false;editor.value=v.editing;placeEditor()
        editor.focus();editor.select()
      }else editor.hidden=true
    }
    const play=l.page==='game'&&(!lesson||lesson.result==='playing')
    const guide=play && lesson?coach(game).action:undefined
    pad.toggleAttribute('data-guide',guide==='move')
    if(play)relabel(guide)
    const skip=play && app.segment()!=null || winterStage(v)
    const r=game.ref
    const timeout=play && v.remoteSeat!=null && v.online.room?.phase==='playing' && r.timeout===null &&
      !r.penalty && (r.phase==='inbound'||r.phase==='stoppage') && r.timeouts[r.possession]>0 &&
      game.seats?.[v.remoteSeat]?.team===r.possession && canCoach(v.online.room,v.online.id,game)
    const state=[l.page,l.row,l.tab,play,skip,v.remoteSeat,timeout,game.ref.timeout,game.ref.phase,!!game.ref.penalty,l.paused,clip?.paused,prefs.mute,v.binding,
      l.page==='lessons' && v.tutorial.assist,lesson?.result,game.practice].join('|')
    if(state===last)return
    last=state
    const sound=button('mute',prefs.mute?'MUTE':'SOUND',prefs.mute?'Unmute':'Mute')
    audio.innerHTML=sound+(document.fullscreenEnabled?button('full','FULL','Toggle fullscreen'):'')
    if(play)pop.replaceChildren(keys.find(k=>k.id==='redirect')!.el)
    else pop.innerHTML=l.page==='home'?rotateHint:''
    middle.classList.toggle('menu',!play)
    if(play){
      bar.innerHTML=v.remoteSeat!=null?button('pause','MENU')+(timeout?button('timeout','TIME','Team timeout'):''):button('pause','PAUSE')+(skip?button('ok','SKIP'):lesson?button('reset','RESET'):
        game.ref.phase==='stoppage' && !game.ref.penalty?button('ok','NEXT'):button('view','REPLAY'))
      middle.replaceChildren(...keys.filter(k=>k.id==='pass' || k.id==='two').map(k=>k.el))
      bottom.replaceChildren(keys.find(k=>k.id==='shoot')!.el)
    }else{
      const buttons=menuButtons(v)
      bar.innerHTML=buttons.bar
      middle.innerHTML=buttons.middle
      bottom.innerHTML=buttons.bottom
    }
    paint()
  }
  function command(id:Command){
    if(v.binding){
      if(id==='back')app.key('Escape','back','')
      return
    }
    if(id==='full')app.fullscreen()
    else if(id==='mute')app.key('KeyM',undefined,'')
    else if(id==='pause')app.nav('start')
    else if(id==='timeout')app.timeout()
    else if(id==='injury')app.key('F2',undefined,'')
    else if(id==='reset')app.key('KeyG',undefined,'')
    else if(id==='ok' && v.layer.page==='game')app.key('Enter','ok','')
    else app.nav(id as Nav)
  }
  function move(e:PointerEvent){
    const r=pad.getBoundingClientRect()
    const menu=v.layer.page!=='game'
    const dirs=directions((e.clientX-r.left)*2/r.width-1,(e.clientY-r.top)*2/r.height-1,menu)
    const prev=fingers.get(e.pointerId)
    if(prev?.join()===dirs.join())return
    fingers.set(e.pointerId,dirs)
    if(menu){
      if(dirs.length)command(dirs[0])
    }else{
      holds.set(e.pointerId,dirs)
      app.sendOnlineInput()
    }
    paint()
  }
  panel.addEventListener('pointerdown',e=>{
    if(e.button!==0 || !(e.target instanceof Element) || !e.target.closest('.rail'))return
    const id=e.target.closest('button')?.dataset.action as Command|undefined
    const onPad=pad.contains(e.target)
    if(onPad?stickID!=null:!id)return
    e.preventDefault()
    panel.setPointerCapture(e.pointerId)
    input.device='touch'
    app.unlock()
    if(onPad){
      stickID=e.pointerId;move(e)
    }else if(id){
      fingers.set(e.pointerId,[id])
      if(actions.includes(id as Key)){
        holds.set(e.pointerId,[id as Key])
        if(v.remoteSeat==null)app.openingInput()
        else app.sendOnlineInput()
      }else{
        if(id==='ok' && v.layer.opening!=null)input.press('Touch.skip')
        command(id)
      }
      paint()
    }
    update()
  })
  panel.addEventListener('pointermove',e=>{if(e.pointerId===stickID)move(e)})
  function end(e:PointerEvent){
    if(fingers.get(e.pointerId)?.includes('ok'))input.release('Touch.skip')
    if(!fingers.delete(e.pointerId))return
    if(stickID===e.pointerId)stickID=undefined
    holds.set(e.pointerId,[])
    app.sendOnlineInput()
    paint()
  }
  panel.addEventListener('pointerup',end)
  panel.addEventListener('pointercancel',end)
  panel.addEventListener('lostpointercapture',end)
  panel.addEventListener('contextmenu',e=>{if(e.target!==editor)e.preventDefault()})
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})
  update()
  return {layout,update}
}
