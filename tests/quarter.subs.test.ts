import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { App } from '../src/app.ts'
import { command, createGame } from '../src/game/flow.ts'
import { HZ } from '../src/preset.ts'
import { callPenalty } from '../src/rules/book.ts'
import { options } from '../src/ui/menu.ts'
import { choices } from '../src/ui/overlay.ts'
import { loadPrefs, starters } from '../src/ui/settings.ts'

// Exercise the same menu stack, input clearing and fixed-step clock as a
// browser. The separate browser runs cover the pixels and pointer targets.
const documentStub={getElementById:()=>({}),hidden:false}
Object.defineProperty(globalThis,'document',{configurable:true,value:documentStub})
after(()=>{Reflect.deleteProperty(globalThis,'document')})

function match(humans:1|2,broadcast=true,ben=false){
  const canvas={dataset:{},getContext:()=>({canvas})} as unknown as HTMLCanvasElement
  const app=new App(canvas,{} as HTMLImageElement)
  app.draw=()=>{}
  Object.assign(app.v.prefs,{broadcast,benny:ben,highlights:false})
  app.newGame()
  // Exercise referee and substitution logic for both teams without
  // adding a second input device or a local two-player menu option.
  if(humans===2)app.v.game=createGame({...app.v.game.setup,humans})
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

test('both coaches can change lineups and Ben stays available for the inbound',()=>{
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
  assert.equal(v.layer.page,'benWarning')
  assert.equal(v.layer.row,0)
  app.nav('ok')
  assert.equal(v.layer.page,'sub')
  assert.equal(v.layer.note,'')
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

test('a timeout warning can be cancelled twice before committing a replacement for this inbound',()=>{
  const app=match(1,false,true),v=app.v,g=v.game,r=g.ref,ben=r.config.ben!
  app.nav('back')
  v.layer.row=choices(v).findIndex(([action])=>action==='timeout')
  app.nav('ok')
  assert.equal(v.layer.page,'sub')
  const before=structuredClone(r)
  app.nav('down');app.nav('ok')
  assert.equal(v.layer.page,'benWarning')
  idle(app)
  app.nav('right');app.nav('back')
  assert.equal(v.layer.page,'sub')
  assert.deepEqual(r,before)
  app.nav('ok');app.nav('right');app.nav('ok')
  assert.equal(v.layer.note,String(ben))
  app.nav('back')
  assert.deepEqual(r,before)
  app.nav('down');app.nav('ok')
  assert.equal(v.layer.page,'benWarning')
  app.nav('down');app.nav('ok')
  const substitute=Number(choices(v)[0][0].slice(4))
  app.nav('ok')
  assert.equal(r.timeout,0)
  assert.equal(r.holder,substitute)
  assert.equal(g.ball.holder,substitute)
  app.nav('ok');app.nav('back')
  assert.equal(r.timeout,null)
  assert.equal(v.layer.page,'game')
  horn(app);app.nav('ok')
  assert.equal(g.ball.holder,ben)
})

test('a quarter override survives reopening substitutions and expires after one quarter',()=>{
  const app=match(2,false,true),v=app.v,g=v.game,r=g.ref,ben=r.config.ben!
  horn(app)
  app.nav('extra');app.nav('down');app.nav('ok')
  assert.equal(v.layer.page,'benWarning')
  app.nav('next');app.nav('ok')
  const substitute=Number(choices(v)[0][0].slice(4))
  app.nav('ok');app.nav('ok')
  app.nav('extra')
  assert.ok(!r.active.includes(ben))
  app.nav('back');app.nav('ok')
  assert.equal(g.ball.holder,substitute)
  assert.equal(r.period,2)
  horn(app);app.nav('ok')
  assert.equal(g.ball.holder,ben)
  assert.equal(r.period,3)
})

test('Options defers both Ben Rule switches until the next regulation quarter',()=>{
  const app=match(1,false,true),v=app.v,g=v.game,r=g.ref,ben=r.config.ben!
  const toggle=()=>{
    app.nav('back')
    v.layer.row=choices(v).findIndex(([action])=>action==='options')
    app.nav('ok');v.layer.row=options(v).findIndex(([label])=>label==='Ben Rule')
    assert.match(options(v)[v.layer.row][2],/next quarter/i)
    app.nav('right');app.nav('back');app.nav('back')
  }
  toggle()
  assert.equal(v.prefs.benny,false)
  assert.equal(r.config.ben,ben)
  assert.equal(g.ball.holder,ben)
  assert.equal(r.benRequired,true)
  horn(app);app.nav('ok')
  assert.equal(r.config.ben,null)
  const before=r.holder
  toggle()
  assert.equal(v.prefs.benny,true)
  assert.equal(r.config.ben,null)
  assert.equal(r.holder,before)
  horn(app)
  app.nav('extra');app.nav('down');app.nav('ok')
  assert.equal(v.layer.page,'benWarning')
  app.nav('back');app.nav('back');app.nav('ok')
  assert.equal(r.period,3)
  assert.equal(g.ball.holder,ben)
})

test('the starter warning saves explicit overrides by roster and seat, while reset restores automatic Ben',()=>{
  for(const club of [0,5])for(const side of [0,1] as const){
    const app=match(2,false,true),v=app.v,p=v.prefs
    p.home=side?1:club;p.away=side?club:1
    p.lineups[side][club]=[2,3]
    app.root('matchup')
    v.layer.row=side;app.nav('ok')
    assert.deepEqual(starters(p,side),[2,1])
    app.nav('down');app.nav('ok');app.nav('down');app.nav('down');app.nav('ok')
    assert.equal(v.layer.page,'benWarning')
    app.nav('back')
    assert.deepEqual(starters(p,side),[2,1])
    app.nav('ok');app.nav('up');app.nav('up');app.nav('ok')
    assert.equal(v.layer.page,'benWarning')
    app.nav('right');app.nav('ok')
    assert.deepEqual(starters(p,side),[2,3])
    const saved=JSON.stringify(p)
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>saved}})
    try{v.prefs=loadPrefs()}finally{Reflect.deleteProperty(globalThis,'localStorage')}
    app.newGame()
    const g=v.game,ben=g.ref.config.ben!
    assert.equal(g.players[ben].name,'Ben Martinsen')
    assert.equal(g.players[ben].active,false)
    assert.equal(g.ball.holder,2*side+1)
    horn(app);app.nav('ok')
    assert.equal(g.ball.holder,ben)
    app.root('matchup');v.layer.row=side;app.nav('ok')
    v.layer.row=g.players.filter(player=>player.team===side).length
    app.nav('ok')
    assert.deepEqual(starters(v.prefs,side),[0,1])
    assert.equal(v.prefs.benBench[side][club],undefined)
  }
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
    else {v.input.press('KeyE');app.tick()}
    assert.equal(v.layer.page,'interval')
    assert.equal(v.game.tick,0)
    assert.equal(r.period,1)
    assert.equal(r.phase,'period')
    idle(app)
    app.nav('extra')
    assert.equal(v.layer.page,'sub')
  }
})
