import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { App } from '../src/app.ts'
import { Match } from '../src/online/match.ts'
import { initialSettings, type ClientMessage, type Room } from '../src/online/protocol.ts'
import { neutral } from '../src/shared.ts'
import { actions } from '../src/ui/input.ts'
import { options } from '../src/ui/menu.ts'
import { loadPrefs } from '../src/ui/settings.ts'

const disk=new Map<string,string>()
const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:(key:string)=>disk.get(key)??null,
  setItem:(key:string,value:string)=>disk.set(key,value),
}})
Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:()=>({}),hidden:false}})
after(()=>{
  if(original)Object.defineProperty(globalThis,'localStorage',original)
  else Reflect.deleteProperty(globalThis,'localStorage')
  Reflect.deleteProperty(globalThis,'document')
})

function roomView(seat:number){
  disk.clear()
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement),v=app.v
  const members=[0,1,2,3].map(seat=>({id:'player'+seat,seat,ready:true}))
  const room:Room={code:'ABCDEF',host:members[0].id,members,phase:'lobby',
    settings:{...initialSettings('duos'),benny:true}}
  const sent:ClientMessage[]=[]
  v.online.room=room
  v.online.id=members[seat].id
  v.online.send=msg=>{sent.push(msg)}
  v.online.onMessage!({type:'room',room,id:v.online.id})
  const match=new Match(room.settings)
  function frame(){
    room.phase='playing'
    v.online.onMessage!({type:'frame',data:structuredClone(match.packet())})
  }
  const select=(label:string)=>{
    v.layer.row=options(v).findIndex(([name])=>name===label)
    assert.ok(v.layer.row>=0,label)
    app.nav('ok')
  }
  return {app,v,room,match,frame,sent,select}
}

test('lobby settings save to this device without changing readiness or room rules',()=>{
  const {app,v,room,sent,select,frame}=roomView(1)
  const before=structuredClone(room)
  v.input.hasTouchPanel=true
  app.nav('up')
  app.nav('ok')
  assert.equal(v.layer.page,'options')
  select('Touch size')
  select('Mute')
  assert.equal(loadPrefs().touchSize,'large')
  assert.equal(loadPrefs().mute,true)
  assert.deepEqual(room,before)
  assert.deepEqual(sent,[])
  frame()
  assert.equal(v.layer.page,'game')
  assert.equal(v.remoteSeat,1)
})

test('every seat has the same personal options and opening them sends no team commands',()=>{
  for(const seat of [0,1,2,3]){
    const {app,v,room,frame,sent,select}=roomView(seat)
    frame()
    const before=structuredClone(room),config=structuredClone(v.game.ref.config)
    v.prefs.config.assisted=!config.assisted
    app.nav('back')
    app.nav('up')
    app.nav('up')
    app.nav('ok')
    assert.equal(v.layer.page,'options')
    assert.deepEqual(options(v).map(([label])=>label),[
      'Training cues','Court audio','Music','Effects','Mute','Control mapping',
      'Broadcast','Landing marker','Shot timing','Player names',
    ])
    select('Court audio')
    select('Shot timing')
    select('Player names')
    assert.equal(loadPrefs().ambience,.7)
    assert.equal(loadPrefs().meter,false)
    assert.equal(loadPrefs().nameplates,false)
    assert.deepEqual(v.game.ref.config,config)
    assert.deepEqual(room,before)
    for(const msg of sent){
      assert.equal(msg.type,'input')
      assert.deepEqual(msg.input,neutral())
    }
    app.nav('back')
    assert.equal(v.layer.page,'remotePause')
    app.nav('back')
    assert.equal(v.layer.page,'game')
    assert.equal(v.remoteSeat,seat)
  }
})

test('a guest can finish rebinding when the captain ends a shared timeout',()=>{
  const {app,v,match,frame,select}=roomView(1)
  frame()
  match.coach(0,{kind:'timeout'})
  frame()
  assert.equal(v.layer.page,'remotePause')
  app.nav('up')
  app.nav('up')
  app.nav('ok')
  select('Control mapping')
  v.layer.row=actions.indexOf('two')
  app.nav('ok')
  assert.equal(v.binding,true)
  match.coach(0,{kind:'resume'})
  match.step()
  frame()
  assert.equal(v.layer.page,'remap')
  assert.equal(v.binding,true)
  app.key('Numpad2',undefined,'2')
  assert.equal(loadPrefs().bindings.keys[actions.indexOf('two')],'Numpad2')
  for(let i=0;i<3;i++)app.nav('back')
  assert.equal(v.layer.page,'game')
  assert.equal(v.remoteSeat,1)
  assert.deepEqual(v.input.sample(v.game),neutral())
})
