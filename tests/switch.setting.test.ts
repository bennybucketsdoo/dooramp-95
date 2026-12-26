import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { App } from '../src/app.ts'
import { createSeason } from '../src/season.ts'
import { slotKey } from '../src/seasonSaves.ts'
import { options } from '../src/ui/menu.ts'
import { guideDevice } from '../src/ui/guide.ts'
import { actions,Controls,defaultKeys } from '../src/ui/input.ts'
import { defaults, loadPrefs, matchSettings, savePrefs, storageKey } from '../src/ui/settings.ts'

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

test('assist rows skip automatic bobbling and pop timing while retaining independent reach and aim',()=>{
  disk.clear()
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement),v=app.v
  const config=v.prefs.config
  config.assisted=true
  config.assists={bobbling:false,pop:false}
  app.go('options',2)
  assert.equal(options(v)[2][1],'ON')
  app.nav('ok')
  assert.equal(v.layer.page,'assists')
  for(const key of ['shooting','catching','kicking','spens'] as const){
    app.nav('ok')
    assert.equal(config.assists?.[key]??config.assisted,false,key)
    app.nav('down')
  }
  assert.equal(v.layer.row,0)
  assert.equal(options(v)[2][1],'OFF')
  app.nav('ok')
  assert.equal(options(v)[2][1],'ON')
  assert.equal(loadPrefs().config.assisted,true)
})

test('previous input buffers have no effect on current preferences or new matches',()=>{
  disk.set(storageKey,JSON.stringify({config:{quarter:30,buffer:36}}))
  const prefs=loadPrefs()
  assert.equal(matchSettings(prefs).config.quarter,30)
  assert.equal(matchSettings(prefs).config.buffer,undefined)
  assert.ok(savePrefs(prefs))
  assert.ok(!('buffer' in JSON.parse(disk.get(storageKey)!).config))
})

test('saved manual switching preferences cannot override automatic selection',()=>{
  assert.ok(!('manualSwitch' in defaults()))
  for(const manualSwitch of [undefined,'true',1,null,false,true]){
    disk.set(storageKey,JSON.stringify({manualSwitch,training:false}))
    const prefs=loadPrefs()
    assert.equal(prefs.training,false)
    assert.ok(!('manualSwitch' in matchSettings(prefs)))
    assert.ok(savePrefs(prefs))
    assert.ok(!('manualSwitch' in JSON.parse(disk.get(storageKey)!)))
  }
})

test('old profiles migrate to one device without overwriting settings for earlier games',()=>{
  for(const size of [10,11]){
    const legacy={
      keys:[['KeyW','KeyS','KeyA','KeyD','Space','KeyJ','KeyK','KeyL','KeyI','ShiftLeft','KeyU'],
        ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Numpad0','Numpad1','Numpad2','Numpad3','Numpad5','ShiftRight','Numpad4']],
      mouse:[[-1,-1,-1,-1,4,1,3,0,2,-1,-1],Array(11).fill(-1)],pad:[12,13,14,15,0,2,1,3,5,6,4],
    }
    for(const row of [...legacy.keys,...legacy.mouse,legacy.pad])row.length=size
    disk.set(storageKey,JSON.stringify({bindings:legacy}))
    assert.deepEqual(loadPrefs().bindings,defaults().bindings)
    legacy.keys[0][6]='KeyN'
    legacy.keys[1][8]='Numpad6'
    legacy.mouse[0][7]=-1
    legacy.mouse[1][7]=0
    legacy.pad[6]=7
    disk.set(storageKey,JSON.stringify({bindings:legacy,manualSwitch:true}))
    const prefs=loadPrefs(),restored=prefs.bindings
    assert.equal(restored.keys[actions.indexOf('pass')],'KeyN')
    assert.equal(restored.keys[actions.indexOf('redirect')],'KeyE')
    assert.equal(restored.mouse[actions.indexOf('shoot')],-1)
    assert.equal(restored.pad[actions.indexOf('pass')],7)
    assert.equal(new Set(restored.keys).size,actions.length)
    assert.ok(savePrefs(prefs))
    assert.deepEqual(loadPrefs().bindings,restored)
    assert.deepEqual(JSON.parse(disk.get(storageKey)!).bindings,legacy)
    assert.ok(!('manualSwitch' in loadPrefs()))
  }
})

test('two-layout profiles move only untouched defaults and preserve custom rebinds',()=>{
  const simpleBindings={
    keys:[['KeyW','KeyS','KeyA','KeyD','Space','KeyL','KeyE','KeyQ','KeyI'],['ArrowUp']],
    mouse:[[-1,-1,-1,-1,-1,0,-1,-1,2],[]],pad:[12,13,14,15,1,3,5,4,0],
  }
  disk.set(storageKey,JSON.stringify({simpleBindings}))
  assert.deepEqual(loadPrefs().bindings,defaults().bindings)
  simpleBindings.keys[0][7]='KeyH'
  simpleBindings.keys[0][8]='KeyN'
  simpleBindings.mouse[0][7]=3
  simpleBindings.mouse[0][8]=1
  disk.set(storageKey,JSON.stringify({simpleBindings}))
  const prefs=loadPrefs()
  assert.deepEqual(prefs.bindings.keys.slice(7),['KeyN'])
  assert.deepEqual(prefs.bindings.mouse.slice(7),[1])
  assert.ok(savePrefs(prefs))
  assert.deepEqual(JSON.parse(disk.get(storageKey)!).simpleBindings,simpleBindings)
  assert.deepEqual(loadPrefs().bindings,prefs.bindings)
})

test('nine-action saves drop the old switch slot and retain custom shots and mouse assignments',()=>{
  const old={
    keys:['KeyW','KeyS','KeyA','KeyD','Space','KeyL','KeyE','KeyU','KeyQ'],
    mouse:[-1,-1,-1,-1,-1,0,-1,2,-1],pad:[12,13,14,15,1,3,5,4,0],
  }
  disk.set(storageKey,JSON.stringify({deviceBindings:old,manualSwitch:true}))
  assert.deepEqual(loadPrefs().bindings,defaultKeys)
  for(const [pass,two] of [[-1,2],[1,-1],[-1,1]]){
    const custom=structuredClone(old)
    custom.keys.splice(7,2,'KeyF','KeyH')
    custom.pad[8]=6
    custom.mouse.splice(7,2,3,two)
    custom.mouse[4]=pass
    disk.set(storageKey,JSON.stringify({deviceBindings:custom}))
    const prefs=loadPrefs()
    const c=new Controls(prefs.bindings)
    assert.equal(c.label('K'),two===2?'SPACE':pass===1?'MMB':'RMB')
    assert.equal(c.label('TWO'),two===2?'RMB':two===1?'MMB':'H')
    assert.equal(c.label('TWO',true),'LT')
    assert.ok(!prefs.bindings.keys.includes('KeyF'))
    assert.equal(prefs.bindings.mouse.includes(3),false)
    assert.ok(savePrefs(prefs))
    assert.deepEqual(JSON.parse(disk.get(storageKey)!).deviceBindings,custom)
    assert.deepEqual(loadPrefs().bindings,prefs.bindings)
  }
})

test('keyboard and mouse expose four game actions with no switch, jump or manual toss',()=>{
  const input=new Controls(defaultKeys)
  assert.deepEqual(actions.slice(4),['pass','shoot','redirect','two'])
  for(const [code,action] of [['Space','pass'],['Mouse0','shoot'],['Mouse2','pass'],['KeyQ','mod'],['KeyL','shoot'],['KeyE','redirect']] as const){
    input.press(code)
    const keys=input.sample()
    assert.ok(keys[action])
    assert.deepEqual(Object.keys(keys).filter(k=>keys[k as keyof typeof keys]),[action])
    input.release(code)
  }
  for(const code of ['KeyU','Touch.switch','KeyJ','KeyK','KeyI','ShiftLeft','Mouse1','Mouse3','Mouse4'])input.press(code)
  assert.ok(!Object.values(input.sample()).some(Boolean))
  input.pad={id:'controller',buttons:[false,false,false,false,true],axes:[]}
  assert.ok(!Object.values(input.sample()).some(Boolean))
  input.pad.buttons[0]=true
  assert.equal(input.sample().mod,true)
})

test('custom pass controls survive reload and reject incomplete or conflicting profiles',()=>{
  const prefs=defaults(),b=prefs.bindings
  const index=actions.indexOf('pass')
  b.keys[index]='KeyH'
  b.mouse[index]=3
  b.pad[index]=7
  assert.ok(savePrefs(prefs))
  assert.deepEqual(loadPrefs().bindings,b)
  b.keys[index]=b.keys[6]
  assert.ok(savePrefs(prefs))
  assert.deepEqual(loadPrefs().bindings,defaults().bindings)
  b.keys.pop()
  assert.ok(savePrefs(prefs))
  assert.deepEqual(loadPrefs().bindings,defaults().bindings)
})

test('Playbook opens a single keyboard and mouse layout or the controller layout',()=>{
  disk.clear()
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement),v=app.v
  app.go('controls')
  assert.equal(guideDevice(v),0)
  app.nav('prev')
  assert.equal(guideDevice(v),1)
  app.nav('ok')
  assert.equal(v.layer.page,'remap')
  assert.equal(v.layer.tab,1)
  app.nav('next')
  assert.equal(v.layer.tab,0)
  v.layer.row=actions.indexOf('two')
  app.nav('ok')
  app.key('Numpad2',undefined,'2')
  assert.equal(v.input.label('TWO'),'NUM 2')
  assert.equal(loadPrefs().bindings.keys[actions.indexOf('two')],'Numpad2')
  v.layer.row=actions.indexOf('pass')
  app.nav('ok')
  app.key('Delete',undefined,'')
  assert.equal(v.input.label('K'),'SPACE')
  assert.equal(loadPrefs().bindings.mouse[actions.indexOf('pass')],-1)
  v.layer.row=actions.length
  app.nav('ok')
  assert.equal(v.input.label('K'),'RMB')
  assert.equal(v.input.label('Q'),'Q')
  assert.deepEqual(loadPrefs().bindings,defaultKeys)
})

test('automatic selection applies across Franchise and Practice and has no toggle',()=>{
  disk.clear()
  disk.set(storageKey,JSON.stringify({manualSwitch:true}))
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement),v=app.v
  v.seasons.start(createSeason(0,25,60,'pro'))
  const slot=disk.get(slotKey(0))
  v.seasons.prepare(v.prefs)
  app.newGame()
  app.go('options')
  app.nav('up')
  assert.equal(options(v)[v.layer.row][0],'NDL News')
  assert.ok(!options(v).some(row=>/switch/i.test(row[0])))
  assert.ok(!('manualSwitch' in v.game.setup))
  assert.ok(!('manualSwitch' in v.seasons.setup()))
  assert.equal(disk.get(slotKey(0)),slot)
  v.seasons.active=undefined
  app.practice(0)
  assert.ok(!('manualSwitch' in v.game.setup))
  v.input.hasTouchPanel=true
  app.go('options')
  app.nav('up')
  assert.equal(options(v)[v.layer.row][0],'Touch size')
  app.nav('right')
  assert.equal(loadPrefs().touchSize,'large')
})
