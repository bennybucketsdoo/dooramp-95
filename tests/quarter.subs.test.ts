import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { App } from '../src/app.ts'
import { command } from '../src/game/flow.ts'
import { HZ } from '../src/preset.ts'
import { callPenalty } from '../src/rules/book.ts'
import { choices } from '../src/ui/overlay.ts'

// Exercise the same menu stack, input clearing and fixed-step clock as a
// browser. The separate browser runs cover the pixels and pointer targets.
const documentStub={getElementById:()=>({}),hidden:false}
Object.defineProperty(globalThis,'document',{configurable:true,value:documentStub})
after(()=>{Reflect.deleteProperty(globalThis,'document')})

function match(humans:1|2,broadcast=true,ben=false){
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement)
  app.draw=()=>{}
  app.v.humans=humans
  Object.assign(app.v.prefs,{broadcast,benny:ben,highlights:false})
  app.newGame()
  if(broadcast)app.nav('ok')
  return app
}
function horn(app:App){
  const r=app.v.game.ref
  Object.assign(r,{phase:'play',clock:1,clockTick:r.tick,attempt:null,shooter:null,benRequired:false})
  app.tick()
  assert.equal(r.phase,'period')
  assert.equal(app.v.layer.page,'interval')
}
function idle(app:App){
  const g=app.v.game,before=[g.tick,g.ref.clock,g.ref.period,...g.ref.timeouts]
  for(let i=0;i<100;i++)app.update(app.last+100)
  assert.deepEqual([g.tick,g.ref.clock,g.ref.period,...g.ref.timeouts],before)
}

test('each quarter waits for the coach, even without broadcast or a timeout',()=>{
  for(const broadcast of [true,false]){
    const app=match(1,broadcast),v=app.v,g=v.game,r=g.ref
    const lineup=structuredClone(v.prefs.lineups)
    for(const period of [1,2,3]){
      r.timeouts=[0,0]
      v.input.press('ArrowRight')
      horn(app)
      app.key('ArrowRight',v.input.press('ArrowRight'),'ArrowRight')
      v.input.release('ArrowRight')
      assert.equal(v.layer.row,0)
      assert.equal(app.segment(),broadcast?'interval':undefined)
      assert.deepEqual(choices(v).map(i=>i[1]),['START Q'+(period+1),'SUBSTITUTIONS'])
      idle(app)
      app.key('KeyT',undefined,'t')
      assert.equal(v.layer.page,'sub')
      app.nav('right')
      assert.equal(v.layer.tab,0)
      const before=r.active.slice()
      app.nav('ok')
      const reserve=Number(choices(v)[0][0].slice(4))
      idle(app)
      app.nav('ok')
      assert.ok(r.active.includes(reserve))
      assert.deepEqual(r.active.slice(2),before.slice(2))
      assert.deepEqual(r.timeouts,[0,0])
      assert.equal(r.timeout,null)
      app.nav('ok')
      assert.equal(choices(v)[0][0],'quarter')
      app.nav('ok')
      assert.equal(r.period,period+1)
      assert.equal(r.clock,HZ*r.config.quarter)
      assert.equal(r.phase,'inbound')
      assert.equal(g.ball.holder,r.holder)
      assert.ok(g.players[reserve].active)
      assert.deepEqual(r.timeouts,period===2?[1,1]:[0,0])
    }
    assert.deepEqual(v.prefs.lineups,lineup)
  }
})

test('local coaches can change both lineups and Ben stays available for the inbound',()=>{
  const app=match(2,true,true),v=app.v,g=v.game,r=g.ref
  const ben=r.config.ben!
  assert.equal(r.holder,ben)
  r.benRequired=false
  assert.ok(command(g,{kind:'timeout',team:0}))
  assert.ok(command(g,{kind:'sub',out:ben,into:4}))
  assert.ok(command(g,{kind:'resume'}))
  horn(app)
  app.nav('right');app.nav('ok')
  assert.equal(v.layer.page,'sub')
  assert.ok(r.active.includes(ben))
  v.layer.row=choices(v).findIndex(([action])=>action==='slot'+ben)
  app.nav('ok')
  assert.equal(v.layer.note,'')
  assert.match(v.tip,/BEN RULE/)
  v.layer.row=0
  app.nav('ok');app.nav('down');app.nav('ok')
  app.nav('right')
  assert.equal(v.layer.tab,1)
  app.nav('ok');app.nav('ok')
  assert.deepEqual(r.active,[6,ben,5,3])
  app.nav('back')
  assert.equal(v.layer.row,0)
  app.nav('ok')
  assert.equal(r.holder,ben)
  assert.equal(g.controlled[0],ben)
  assert.deepEqual(r.active,[6,ben,5,3])
  assert.equal(r.period,2)
})

test('a tied fourth quarter offers changes before the overtime shoot-off',()=>{
  const app=match(2,true,true),v=app.v,r=v.game.ref
  r.period=4
  horn(app)
  assert.equal(choices(v)[0][1],'START OT1')
  app.nav('start')
  assert.equal(v.layer.page,'pause')
  assert.ok(choices(v).some(([id])=>id==='subs'))
  app.nav('back')
  app.nav('extra');app.nav('down');app.nav('ok');app.nav('ok')
  assert.ok(!r.active.includes(r.config.ben!))
  app.nav('ok');app.nav('ok')
  assert.equal(r.phase,'opening')
  assert.equal(r.period,5)
  assert.equal(r.clock,r.config.overtime*HZ)
  assert.equal(r.benRequired,false)
})

test('accepting or declining a call at zero opens the report before the next tick',()=>{
  for(const decision of ['accept','decline']){
    const app=match(1),v=app.v,r=v.game.ref
    Object.assign(r,{phase:'play',clock:0,attempt:null,shooter:null})
    callPenalty(r,{kind:'technical',player:2})
    if(decision==='accept')app.key('Enter','ok','Enter')
    else {v.input.press('KeyJ');app.tick()}
    assert.equal(v.layer.page,'interval')
    assert.equal(v.game.tick,0)
    assert.equal(r.period,1)
    assert.equal(r.phase,'period')
    idle(app)
    app.nav('extra')
    assert.equal(v.layer.page,'sub')
  }
})
