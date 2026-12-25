import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { App } from '../src/app.ts'
import { createSeason } from '../src/season.ts'
import { slotKey } from '../src/seasonSaves.ts'
import { options } from '../src/ui/menu.ts'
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

test('manual switching stays off for new, older and malformed settings',()=>{
  assert.equal(defaults().manualSwitch,false)
  for(const manualSwitch of [undefined,'true',1,null,false,true]){
    disk.set(storageKey,JSON.stringify({manualSwitch,training:false}))
    const prefs=loadPrefs()
    assert.equal(prefs.training,false)
    assert.equal(matchSettings(prefs).manualSwitch,manualSwitch===true)
  }
})

test('ten-action controls gain free switch buttons without taking a key from either player',()=>{
  const b=defaults().bindings
  for(const row of [...b.keys,...b.mouse,b.pad])row.length=10
  disk.set(storageKey,JSON.stringify({bindings:b}))
  assert.deepEqual(loadPrefs().bindings,defaults().bindings)
  b.keys[0][6]='Numpad4'
  b.keys[1][6]='KeyU'
  b.mouse[0][6]=-1
  b.mouse[1][6]=3
  b.pad[6]=4
  disk.set(storageKey,JSON.stringify({bindings:b,manualSwitch:true}))
  const prefs=loadPrefs(),restored=prefs.bindings
  for(const seat of [0,1] as const){
    assert.deepEqual(restored.keys[seat].slice(0,10),b.keys[seat])
    assert.deepEqual(restored.mouse[seat],[...b.mouse[seat],-1])
  }
  assert.deepEqual(restored.pad.slice(0,10),b.pad)
  assert.equal(new Set(restored.keys.flat()).size,22)
  assert.equal(new Set(restored.pad).size,11)
  assert.ok(savePrefs(prefs))
  assert.deepEqual(loadPrefs().bindings,restored)
  assert.equal(loadPrefs().manualSwitch,true)
})

test('custom switch controls survive reload and reject incomplete or conflicting profiles',()=>{
  const prefs=defaults(),b=prefs.bindings
  b.keys[0][10]='KeyH'
  b.keys[1][10]='Numpad6'
  b.mouse[0][6]=-1
  b.mouse[1][10]=3
  b.pad[10]=7
  assert.ok(savePrefs(prefs))
  assert.deepEqual(loadPrefs().bindings,b)
  b.keys[0][10]=b.keys[0][6]
  assert.ok(savePrefs(prefs))
  assert.deepEqual(loadPrefs().bindings,defaults().bindings)
  b.keys[0].pop()
  assert.ok(savePrefs(prefs))
  assert.deepEqual(loadPrefs().bindings,defaults().bindings)
})

test('Options saves manual switching across matches without changing a franchise slot or drill',()=>{
  disk.clear()
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement),v=app.v
  v.seasons.start(createSeason(0,25,60,'pro'))
  const slot=disk.get(slotKey(0))
  v.seasons.prepare(v.prefs)
  app.newGame()
  app.go('options')
  app.nav('up')
  assert.deepEqual(options(v)[v.layer.row].slice(0,2),['Manual switching','OFF'])
  app.nav('ok')
  assert.equal(v.game.setup.manualSwitch,true)
  assert.equal(v.seasons.setup().manualSwitch,true)
  assert.equal(loadPrefs().manualSwitch,true)
  assert.equal(disk.get(slotKey(0)),slot)
  v.seasons.active=undefined
  app.practice(0)
  app.go('options')
  app.nav('up')
  app.nav('left')
  assert.equal(loadPrefs().manualSwitch,false)
  app.nav('right')
  assert.equal(v.game.setup.manualSwitch,false)
  app.newGame()
  assert.equal(v.game.setup.manualSwitch,true)
})
