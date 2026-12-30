import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createSimpleLesson as createLesson} from '../src/practice/simple.ts'
import {bodyPoint,matHeight} from '../src/physics/index.ts'
import {COURT} from '../src/preset.ts'
import {meterSample} from '../src/game/meter.ts'
import {createGame,lineUp,place} from '../src/game/flow.ts'
import {defaultConfig} from '../src/fixture.ts'
import {beginInbound} from '../src/rules/index.ts'
import {neutral} from '../src/shared.ts'
import {Controls,defaultKeys,mouseCode} from '../src/ui/input.ts'
import {stepGame} from '../src/game/step.ts'
import {actionHint} from '../src/game/actions.ts'
import {timedRelease} from '../src/game/shooting.ts'
import {touchTiming,touchActions} from '../src/ui/touchActions.ts'

test('both tapping and holding E pop up a non-live ball and catch it without a header',()=>{
  for(const tap of [true,false]){
    const c=new Controls(defaultKeys),g=createLesson(0)
    c.press('KeyE')
    if(tap)c.release('KeyE')
    for(let i=0;i<250;i++){
      stepGame(g,[c.sample(g),neutral()])
      if(g.ref.status==='live' && g.ball.holder===0)break
    }
    assert.equal(g.ref.status,'live')
    assert.equal(g.ball.holder,0)
    stepGame(g,[c.sample(g),neutral()])
    assert.equal(g.ref.shot,null)
  }
})

test('a single E press from the inbound survives the run onto the trampoline',()=>{
  const c=new Controls(defaultKeys),g=createGame({simpleControls:true})
  beginInbound(g.ref,0,0)
  lineUp(g)
  c.press('KeyE')
  c.release('KeyE')
  for(let n=0;n<260 && (g.ref.status!=='live' || g.ball.holder!==0);n++)stepGame(g,[c.sample(g),neutral()])
  assert.equal(g.ref.status,'live')
  assert.equal(g.ball.holder,0)
  assert.equal(g.ref.penalty,null)
})

test('right-click passes once and automatically hands control to the receiver',()=>{
  const c=new Controls(defaultKeys),g=createLesson(1)
  c.press(mouseCode(2))
  for(let i=0;i<100;i++){
    const input=c.sample(g)
    assert.ok(input.pass && !input.pump)
    stepGame(g,[input,neutral()])
    if(g.ball.holder===1)break
  }
  assert.equal(g.ball.holder,1)
  assert.equal(g.controlled[0],1)
  stepGame(g,[c.sample(g),neutral()])
  assert.equal(g.ball.holder,1)
  assert.equal(g.pass,null)
})

test('only legacy matches keep a recorded input window',()=>{
  const config={...defaultConfig,buffer:36}
  assert.ok(!('buffer' in defaultConfig))
  assert.equal(createGame({config}).ref.config.buffer,36)
  const g=createGame({simpleControls:true,config})
  assert.ok(!('buffer' in g.setup.config) && !('buffer' in g.ref.config))
})

test('a pass pressed during compression cannot fire on a later bounce',()=>{
  const g=createLesson(1),p=g.players[0]
  place(p,0,-2)
  p.compress=6
  for(let t=0;t<12;t++)stepGame(g,[{...neutral(),pass:t<8},neutral()])
  assert.ok(!p.grounded)
  assert.equal(g.ball.holder,0)
  assert.equal(g.pass,null)
  stepGame(g,[{...neutral(),pass:true},neutral()])
  assert.ok(g.contacts.some(c=>c.action==='pass' && c.player===0))
})

test('right-click strips a live windup at close range from any angle, even on a different bounce',()=>{
  for(const [x,y,z] of [[0,1.24,1],[1.24,0,0],[-2,0,1.4],[0,2.95,0],[0,-1.4,0],[1.4,0,2.3]]){
    for(const shot of ['shoot','mod'] as const){
      const g=createLesson(7),[d,,carrier]=g.players,owner=g.agents[2]
      g.setup.humans=2;g.controlled[1]=2
      d.p.x=carrier.p.x+x;d.p.y=carrier.p.y+y;d.p.z+=z
      const c=new Controls(defaultKeys),hold={...neutral(),[shot]:true}
      stepGame(g,[neutral(),hold])
      assert.ok(owner.charge>=0)
      assert.equal(actionHint(g,d)[1],'STEAL')
      assert.equal(touchActions(g).pass,'STEAL')
      c.press(mouseCode(2))
      stepGame(g,[c.sample(g),hold])
      assert.equal(g.ball.holder,d.id)
      assert.equal(g.ref.holder,d.id)
      assert.equal(g.agents[d.id].current.shoot,false)
      assert.equal(owner.charge,-1)
      assert.equal(owner.fire,-1)
      assert.equal(owner.finish,undefined)
      assert.equal(g.ball.rackArm,undefined)
      assert.equal(meterSample(g,carrier),undefined)
      for(let t=0;t<8;t++)stepGame(g,[c.sample(g),neutral()])
      assert.equal(g.ref.stats[d.id].steals,1)
      assert.equal(g.ball.holder,d.id)
      assert.equal(g.pass,null)
      assert.equal(g.ref.penalty,null)
    }
  }
})

test('at shoulder contact a rack can be stripped even with the ball held high behind the head',()=>{
  for(const [x,y] of [[0,1.35],[1.35,0],[0,-1.35]]){
    const g=createLesson(7),[d,,p]=g.players
    g.setup.humans=2;g.controlled[1]=2
    p.p.y=3.5;d.p.x=x;d.p.y=p.p.y+y
    g.ball.p=bodyPoint(p,'hands')
    const hold={...neutral(),shoot:true}
    for(let i=0;i<32;i++)stepGame(g,[neutral(),hold])
    assert.equal(g.ball.rackArm,1)
    assert.equal(touchActions(g).pass,'STEAL')
    stepGame(g,[{...neutral(),pass:true},hold])
    assert.equal(g.agents[0].current.toss,true)
    assert.equal(g.ref.stats[0].steals,1)
    assert.equal(g.ball.holder,d.id)
    assert.equal(g.ball.rackArm,undefined)
  }
})

test('a protected pre-pop tap does not spend the steal cooldown or take the ball automatically',()=>{
  const g=createLesson(7),defend={...neutral(),pass:true}
  g.freeze=[1,2,3]
  g.ref.status='half'
  const before=g.agents[0].stealAt
  stepGame(g,[defend,neutral()])
  assert.equal(g.agents[0].stealAt,before)
  assert.equal(g.ball.holder,2)
  g.ref.status='live'
  stepGame(g,[defend,neutral()])
  assert.equal(g.ball.holder,2)
  stepGame(g)
  stepGame(g,[defend,neutral()])
  assert.equal(g.ref.stats[0].steals,1)
})

test('a simultaneous windup allows a strip, releasing instead calls for a block in either seat order',()=>{
  for(const home of [true,false])for(const releasing of [false,true]){
    const g=createLesson(home?2:7),[d,p]=home?[g.players[2],g.players[0]]:[g.players[0],g.players[2]]
    g.setup.humans=2;g.controlled=[0,2];g.freeze=[1,3]
    Object.assign(d,{p:{...p.p,y:p.p.y+1.7},v:{...p.v},grounded:false,compress:0})
    const play=(shoot:boolean,pass:boolean)=>{
      const a={...neutral(),shoot},b={...neutral(),pass}
      stepGame(g,home?[a,b]:[b,a])
    }
    if(releasing)play(true,false)
    play(!releasing,true)
    assert.equal(g.agents[d.id].current.shoot,releasing)
    assert.equal(g.agents[d.id].current.toss,!releasing)
    assert.equal(g.ref.stats[d.id].steals,releasing?0:1)
  }
})

test('a close swipe spans compression only while the same carrier stays within reach',()=>{
  for(const escape of [true,false]){
    const g=createLesson(7),d=g.players[0]
    g.freeze=[1,2,3]
    d.grounded=true;d.compress=14;d.v.z=0
    stepGame(g,[{...neutral(),pass:true},neutral()])
    assert.equal(g.agents[0].reachingFor,2)
    assert.equal(g.ball.holder,2)
    if(escape)g.players[2].p.y=-5
    stepGame(g)
    g.players[2].p.y=-2.1
    for(let t=0;t<18;t++)stepGame(g)
    assert.equal(g.ref.stats[0].steals,escape?0:1)
    assert.equal(g.ref.penalty,null)
    assert.equal(g.agents[0].reachingFor,undefined)
  }
})

test('a high, distant or shielded windup beyond close contact stays a block',()=>{
  for(const [y,z] of [[-2.7,0],[3.7,0],[1.5,2.6]]){
    const g=createLesson(7),[d,,p]=g.players
    g.setup.humans=2;g.controlled[1]=2
    d.p.y=p.p.y+y;d.p.z+=z
    const hold={...neutral(),shoot:true}
    stepGame(g,[neutral(),hold])
    assert.equal(actionHint(g,d)[1],'BLOCK')
    assert.equal(touchActions(g).pass,'BLOCK')
    stepGame(g,[{...neutral(),pass:true},hold])
    assert.equal(g.agents[0].current.shoot,true)
    assert.equal(g.ball.holder,p.id)
    assert.equal(g.ref.stats[d.id].steals,0)
  }
})

test('after a miss, a fresh close swipe recovers in half the usual cooldown',()=>{
  const g=createLesson(7),defend={...neutral(),pass:true}
  g.freeze=[1,2,3]
  g.players[2].p.y=-5
  stepGame(g,[defend,neutral()])
  const missed=g.tick
  g.players[2].p.y=-1.7
  for(let i=0;i<7;i++)stepGame(g)
  stepGame(g,[defend,neutral()])
  assert.equal(g.agents[0].stealAt,missed)
  assert.equal(g.ball.holder,2)
  while(g.tick-missed<28)stepGame(g)
  stepGame(g,[defend,neutral()])
  assert.equal(g.ref.stats[0].steals,1)
})

test('a missed steal cannot take a ball that comes into reach on a later tick',()=>{
  const g=createLesson(7)
  g.freeze=[1,2,3]
  g.players[2].p.y=-5
  stepGame(g,[{...neutral(),pass:true},neutral()])
  assert.equal(g.agents[0].stealAt,g.tick)
  assert.equal(g.ball.holder,2)
  g.ball.holder=g.ref.holder=null
  g.ball.p=bodyPoint(g.players[0],'hands')
  stepGame(g)
  assert.equal(g.ball.holder,null)
  assert.equal(g.ref.stats[0].steals,0)
})

test('releasing before the alley catch leaves the receiver holding the ball',()=>{
  const g=createLesson(10)
  for(let t=0;t<90 && g.pass;t++){
    if(t>0 && t<30){
      const sample=meterSample(g,g.players[0])
      assert.ok(sample && sample.vz>sample.window)
    }
    stepGame(g,[{...neutral(),shoot:t<30},neutral()])
  }
  assert.equal(g.ball.holder,1)
  for(let i=0;i<16;i++)stepGame(g)
  assert.equal(g.ball.holder,1)
  assert.equal(g.agents[1].charge,-1)
  assert.equal(g.ref.shot,null)
})

test('letting go during the leg pickup does not queue a Spens release',()=>{
  const g=createLesson(4)
  for(let t=0;t<40;t++)stepGame(g,[{...neutral(),mod:t<4},neutral()])
  assert.equal(g.ref.clamp,0)
  assert.equal(g.agents[0].charge,-1)
  assert.equal(g.ref.shot,null)
  stepGame(g,[{...neutral(),mod:true},neutral()])
  assert.equal(meterSample(g,g.players[0])?.points,2)
})

test('right-click steals or blocks a simultaneous shot without switching players',()=>{
  for(const shot of ['shoot','mod',null]){
    const c=new Controls(defaultKeys),g=createGame({humans:2,simpleControls:true})
    beginInbound(g.ref,1,2)
    lineUp(g)
    const defender=g.controlled[0]!
    c.press(mouseCode(2))
    stepGame(g,[c.sample(g),{...neutral(),shoot:shot==='shoot',mod:shot==='mod'}])
    const a=g.agents[defender]
    assert.equal(a.current.shoot,!!shot)
    assert.equal(a.current.toss,!shot)
    assert.equal(a.current.pump,false)
    assert.equal(g.controlled[0],defender)
    stepGame(g,[c.sample(g),neutral()])
    assert.ok(!a.current.shoot && !a.current.toss)
    assert.equal(g.controlled[0],defender)
  }
})

test('green left-click kick scores three before the pop, live click scores one, very early releases miss',()=>{
  for(const [i,value] of [[5,3],[2,1]]){
    for(const early of [true,false]){
      const g=createLesson(i),c=new Controls(defaultKeys)
      let released=false
      c.press(mouseCode(0))
      for(let t=0;t<300 && g.ref.phase==='play';t++){
        if(!released && !g.players[0].grounded && (early?t>=2:value===3?t===61:g.players[0].v.z<=0)){
          released=true
          assert.equal(touchTiming(g,touchActions(g)),early?undefined:'shoot')
          c.release(mouseCode(0))
        }
        stepGame(g,[c.sample(g),neutral()])
        if(g.agents[0].lastMeter && !g.ref.shot)break
      }
      const result=g.agents[0].lastMeter
      assert.ok(result)
      assert.equal(result.points,value)
      assert.equal(timedRelease(result.vz,result.window).green,!early)
      assert.equal(g.ref.score[0],early?0:value)
      assert.equal(g.ref.stats[0].attempts[value-1],1)
    }
  }
})

test('a held defensive Space cannot cause a pass when possession changes',()=>{
  const g=createLesson(7)
  stepGame(g,[{...neutral(),pass:true},neutral()])
  assert.equal(g.ball.holder,0)
  stepGame(g,[{...neutral(),pass:true},neutral()])
  assert.equal(g.pass,null)
  assert.equal(g.ball.holder,0)
})

test('ground control stays on the mat and an opponent can interrupt the kick before release',()=>{
  const g=createLesson(5),p=g.players[0],b=g.ball,shoot={...neutral(),shoot:true}
  const start=g.ref.clock
  for(let n=0;n<36;n++){
    stepGame(g,[shoot,neutral()])
    assert.equal(b.holder,0)
    assert.equal(b.groundSet,1)
    assert.ok(Math.abs(b.p.z-matHeight(g.players,b.p.x,b.p.y)-COURT.ball)<1e-6)
    assert.equal(b.v.z,0)
    assert.equal(meterSample(g,p)?.points,3)
  }
  assert.ok(g.ref.clock<start && p.p.z>1)
  place(g.players[2],b.p.x+1.3,b.p.y)
  g.freeze=[1,3]
  g.setup.humans=2
  g.controlled[1]=2
  stepGame(g,[shoot,{...neutral(),pass:true}])
  assert.equal(b.holder,null)
  assert.equal(g.ref.holder,null)
  assert.equal(g.agents[0].lostKick,true)
  assert.equal(g.ref.lastTouch,2)
  assert.equal(meterSample(g,p),undefined)
  for(let n=0;n<50;n++)stepGame(g,[n<24?shoot:neutral(),neutral()])
  assert.equal(g.ref.shot,null)
  assert.equal(g.ref.stats[0].attempts[2],0)
})

test('left-click cannot take control of distant or airborne loose balls',()=>{
  for(const offset of [{x:3},{z:2}]){
    const g=createLesson(5)
    Object.assign(g.ball.p,offset)
    stepGame(g,[{...neutral(),shoot:true},neutral()])
    assert.equal(g.ball.groundSpot,undefined)
    assert.equal(g.ball.holder,null)
    assert.equal(meterSample(g,g.players[0]),undefined)
  }
})

test('a stale switch packet cannot interrupt a ground kick',()=>{
  const g=createLesson(5)
  stepGame(g,[{...neutral(),shoot:true},neutral()])
  assert.equal(g.ball.holder,0)
  stepGame(g,[{...neutral(),shoot:true,switch:true},neutral()])
  assert.equal(g.controlled[0],0)
  assert.equal(g.ball.holder,0)
  assert.equal(g.ref.holder,0)
  assert.equal(meterSample(g,g.players[0])?.points,3)
})

test('Q on a loose, unpopped ball at the feet makes a Spens pickup and two',()=>{
  const g=createLesson(5),c=new Controls(defaultKeys)
  c.press('KeyQ')
  let clamped=false
  for(let i=0;i<270 && g.ref.phase==='play';i++){
    const m=meterSample(g,g.players[0])
    if(m && Math.abs(m.vz)<.2)c.release('KeyQ')
    stepGame(g,[c.sample(g),neutral()])
    if(g.ref.clamp===0)clamped=true
  }
  assert.ok(clamped)
  assert.equal(g.ref.review?.shot?.action,'spens')
  assert.deepEqual(g.ref.score,[2,0])
})

test('only close one-pointers wind up behind the head and finish with a rack',()=>{
  for(const close of [true,false]){
    const g=createLesson(close?11:2),p=g.players[0],c=new Controls(defaultKeys)
    c.press(mouseCode(0))
    let windup=false
    for(let i=0;i<240 && g.ref.phase==='play';i++){
      if(g.ball.rackArm===1 && g.ball.p.y<p.p.y && g.ball.p.z>p.p.z+5)windup=true
      if(!p.grounded && p.v.z<=0)c.release(mouseCode(0))
      stepGame(g,[c.sample(g),neutral()])
    }
    assert.equal(windup,close)
    assert.equal(g.ref.review?.shot?.rack,close?'solo':undefined)
    assert.equal(g.ref.review?.shot?.part,'hands')
    assert.deepEqual(g.ref.score,[1,0])
  }
})
