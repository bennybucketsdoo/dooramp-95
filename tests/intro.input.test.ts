import assert from 'node:assert/strict'
import {after,test} from 'node:test'
import {App} from '../src/app.ts'
import {actions,mouseCode,touchCode} from '../src/ui/input.ts'

Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:()=>({}),hidden:false}})
after(()=>{Reflect.deleteProperty(globalThis,'document')})

function matchup(ben:boolean){
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement)
  app.draw=()=>{}
  app.v.prefs.benny=ben
  app.nav('ok')
  assert.equal(app.v.layer.page,'matchup')
  return app
}

function down(app:App,code:string){
  app.key(code,app.v.input.press(code),'')
}

function stillWaiting(app:App,ben:boolean){
  const g=app.v.game
  assert.equal(app.segment(),undefined)
  for(let i=0;i<185;i++)app.tick()
  assert.equal(g.ref.phase,ben?'inbound':'opening')
  assert.equal(g.ball.holder,ben?1:0)
  assert.equal(g.attempting,false)
  assert.equal(g.ref.penalty,null)
  assert.equal(g.ref.possession,0)
}

function firstPress(app:App,ben:boolean){
  const code=app.v.input.bindings.keys[actions.indexOf(ben?'pass':'shoot')]
  down(app,code)
  app.tick()
  app.v.input.release(code)
  if(ben)assert.equal(app.v.game.ball.holder,null,'first pass must leave Ben’s hands')
  else assert.equal(app.v.game.attempting,true,'first fresh shot must start the attempt')
}

test('Enter skips the broadcast without carrying a held or buffered shot through the cut',()=>{
  for(const ben of [true,false])for(const skip of ['Enter','NumpadEnter']){
    const app=matchup(ben),input=app.v.input
    // A saved shoot binding can share a confirmation key. Starting from
    // Team Select must discard both the held key and its one-tick tap.
    input.bindings.keys[actions.indexOf('shoot')]=skip
    down(app,skip)
    down(app,skip)
    assert.equal(app.segment(),'pregame')
    input.release(skip)
    down(app,skip)
    down(app,skip)
    input.release(skip)
    stillWaiting(app,ben)
    firstPress(app,ben)
  }
})

test('skip takes priority over a shot in either order, with no delay on the next press',()=>{
  for(const ben of [true,false])for(const key of ['KeyL','KeyQ'])for(const first of ['Enter',key]){
    const app=matchup(ben),input=app.v.input
    app.nav('ok')
    down(app,first)
    down(app,first==='Enter'?key:'Enter')
    input.release('Enter')
    stillWaiting(app,ben)
    input.release(key)
    firstPress(app,ben)
  }
})

test('Ben retains his inbound when a mouse or touch action dismisses the pregame',()=>{
  for(const code of [mouseCode(0),mouseCode(2),touchCode('shoot'),touchCode('two'),touchCode('redirect')]){
    const app=matchup(true),input=app.v.input
    app.nav('ok')
    input.press(code)
    app.openingInput()
    stillWaiting(app,true)
    firstPress(app,true)
    input.release(code)
  }
})

test('an intentional opening shot can still start directly from the normal broadcast',()=>{
  const app=matchup(false)
  app.nav('ok')
  down(app,'KeyL')
  app.update(1000)
  app.update(1010)
  assert.equal(app.segment(),undefined)
  assert.equal(app.v.game.attempting,true)
})

test('controller skip and shot stay out of play until release, then the next pass works',t=>{
  let pressed:number[]=[]
  const old=Object.getOwnPropertyDescriptor(navigator,'getGamepads')
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{
    index:0,id:'pad',connected:true,axes:[0,0],
    buttons:Array.from({length:17},(_,i)=>({pressed:pressed.includes(i),value:0}))
  }]})
  t.after(()=>{if(old)Object.defineProperty(navigator,'getGamepads',old);else Reflect.deleteProperty(navigator,'getGamepads')})
  for(const buttons of [[0],[3],[0,3]]){
    const app=matchup(true)
    app.nav('ok')
    pressed=buttons
    app.update(1000)
    stillWaiting(app,true)
    pressed=[]
    app.update(1010)
    pressed=[1]
    app.update(1020)
    assert.equal(app.v.game.ball.holder,null)
  }
})
