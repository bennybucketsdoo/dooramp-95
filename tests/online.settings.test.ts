import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { App } from '../src/app.ts'
import { Match } from '../src/online/match.ts'
import { hostHasTitle, initialSettings, type ClientMessage, type Room } from '../src/online/protocol.ts'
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

function roomView(seat:number,court:Room['settings']['court']='home'){
  disk.clear()
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement),v=app.v
  const members=[0,1,2,3].map(seat=>({id:'player'+seat,seat,ready:true}))
  const room:Room={code:'ABCDEF',host:members[0].id,members,phase:'lobby',
    settings:{...initialSettings('duos'),court,benny:true}}
  if(court==='winterdome')room.members[0].winterdomeUnlocked=true
  const sent:ClientMessage[]=[]
  v.online.room=room
  v.online.id=members[seat].id
  v.online.send=msg=>{sent.push(msg)}
  v.online.onMessage!({type:'room',room,id:v.online.id})
  const match=new Match(room.settings,undefined,hostHasTitle(room))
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

function openCourtSetting(app:App){
  app.nav('down');app.nav('down');app.nav('down');app.nav('ok')
  app.nav('down')
  assert.equal(app.v.layer.page,'roomSettings')
  assert.equal(app.v.layer.row,1)
}

test('a host without a title skips Winterdome in either direction even if a guest has won',()=>{
  const {app,v,room,sent}=roomView(0)
  room.members[1].winterdomeUnlocked=true
  openCourtSetting(app)
  app.nav('left')
  assert.deepEqual(sent,[{type:'settings',patch:{court:'hills'}}])
  assert.match(v.tip,/WINTERDOME.*GRAND FINALS IN FRANCHISE/)
  room.settings.court='hills'
  v.tip=''
  app.nav('ok')
  assert.deepEqual(sent.slice(1),[{type:'settings',patch:{court:'home'}}])
  assert.match(v.tip,/WINTERDOME.*GRAND FINALS IN FRANCHISE/)
})

test('the Winterdome choice follows the current host even while match settings stay open',()=>{
  const {app,v,room,sent}=roomView(2)
  room.members[2].winterdomeUnlocked=true
  openCourtSetting(app)
  app.nav('left')
  assert.deepEqual(sent,[])
  assert.match(v.tip,/ONLY THE HOST/)
  room.host=v.online.id
  v.tip=''
  app.nav('left')
  assert.deepEqual(sent,[{type:'settings',patch:{court:'winterdome'}}])
  assert.equal(v.tip,'')
  room.settings.court='winterdome'
  app.nav('right')
  assert.deepEqual(sent.slice(1),[{type:'settings',patch:{court:'home'}}])
})

test('a guest can play at the host’s Winterdome without unlocking it locally',()=>{
  const {app,v,room,sent,frame}=roomView(1,'winterdome')
  openCourtSetting(app)
  app.nav('right')
  assert.deepEqual(sent,[])
  assert.equal(room.settings.court,'winterdome')
  frame()
  assert.equal(v.layer.page,'game')
  assert.equal(v.game.setup.court,'winterdome')
  assert.equal(v.seasons.winterdomeUnlocked,false)
})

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
