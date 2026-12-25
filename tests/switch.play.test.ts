import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultConfig } from '../src/fixture.ts'
import { command, createGame, lineUp } from '../src/game/flow.ts'
import { stepGame } from '../src/game/step.ts'
import { beginInbound, endPlay } from '../src/rules/index.ts'
import { neutral } from '../src/shared.ts'
import type { Input,Pair,TeamId } from '../src/shared.ts'
import { touchActions } from '../src/ui/touchActions.ts'
import { actions, Controls, defaultKeys, mouseCode } from '../src/ui/input.ts'

function inbound(team:TeamId,manualSwitch=true){
  const g=createGame({humans:2,manualSwitch,config:{...defaultConfig,assisted:!manualSwitch}})
  beginInbound(g.ref,team,2*team)
  lineUp(g)
  return g
}

for(const team of [0,1] as const)test('P'+(team+1)+' keeps the passer even with catching assistance off and can take over cleanly',()=>{
  for(const manual of [false,true]){
    const g=inbound(team,manual),receiver=2*team+1
    const input:Pair<Input>=[neutral(),neutral()]
    input[team].pass=true
    stepGame(g,input)
    assert.equal(g.pass?.to,receiver)
    for(let i=0;i<90&&g.ball.holder==null;i++)stepGame(g)
    assert.equal(g.ball.holder,receiver)
    assert.equal(g.controlled[team],manual?receiver-1:receiver)
    if(!manual)continue
    if(!team)assert.equal(touchActions(g).pass,'SWITCH')
    stepGame(g,input)
    assert.equal(g.controlled[team],receiver-1)
    input[team]={...neutral(),switch:true}
    Object.assign(g.agents[receiver],{charge:g.tick-1,fire:g.tick,passUntil:g.tick+12})
    stepGame(g,input)
    stepGame(g,input)
    assert.equal(g.controlled[team],receiver)
    assert.equal(g.controlled[1-team],team?0:2)
    assert.equal(g.ball.holder,receiver)
    assert.equal(g.agents[receiver].charge,-1)
    assert.equal(g.agents[receiver].fire,-1)
  }
})

test('only the dedicated switch button can take over mid-pass in manual mode',()=>{
  const g=inbound(0)
  const pass:Pair<Input>=[{...neutral(),pass:true},neutral()]
  for(let i=0;i<10;i++)stepGame(g,pass)
  assert.equal(g.controlled[0],0)
  assert.equal(touchActions(g).pass,'SWITCH')
  stepGame(g)
  stepGame(g,pass)
  assert.equal(g.controlled[0],0)
  stepGame(g,[{...neutral(),switch:true},neutral()])
  assert.equal(g.controlled[0],1)
  assert.equal(g.pass?.to,1)
})

test('Switch Only transfers control without releasing the ball or repeating while held',()=>{
  for(const mode of ['P1','P2','pad','mouse','remapped']){
    const team=mode==='P2'?1:0,id=team*2
    const g=inbound(team)
    const controls=new Controls(structuredClone(defaultKeys))
    const index=actions.indexOf('switch')
    if(mode==='pad'){
      controls.pads=[{id:'one',axes:[],buttons:[false,false,false,false,true]}]
    }else if(mode==='mouse'){
      controls.bindings.mouse[0][index]=controls.bindings.mouse[0][6]
      controls.bindings.mouse[0][6]=-1
      controls.press(mouseCode(3))
    }else if(mode==='remapped'){
      controls.bindings.keys[0][index]='KeyO'
      controls.press('KeyO')
    }else controls.press(team?'Numpad4':'KeyU')
    g.agents[id].passUntil=20
    for(let i=0;i<2;i++){
      const sample=controls.sample(mode==='pad'?1:2)
      assert.ok(sample[team].switch && !sample[team].pass,mode)
      stepGame(g,sample)
      assert.equal(g.controlled[team],id+1,mode)
      assert.equal(g.ball.holder,id,mode)
      assert.equal(g.pass,null,mode)
    }
    for(let i=0;i<120 && g.ref.phase==='inbound';i++)stepGame(g)
    assert.notEqual(g.ref.phase,'inbound',mode)
    assert.equal(g.controlled[team],id+1,mode)
  }
})

test('automatic mode retains pass/switch and ignores the manual key',()=>{
  const g=inbound(1,false)
  stepGame(g,[{...neutral(),switch:true},neutral()])
  assert.equal(g.controlled[0],0)
  stepGame(g,[{...neutral(),pass:true},neutral()])
  assert.equal(g.controlled[0],1)
})

test('manual selection survives restarts, a teammate free throw and the next period',()=>{
  const g=inbound(1),r=g.ref
  stepGame(g,[{...neutral(),switch:true},neutral()])
  assert.equal(g.controlled[0],1)
  endPlay(r,0,'OUT')
  assert.ok(command(g,{kind:'next'}))
  assert.equal(g.ball.holder,0)
  assert.equal(g.controlled[0],1)
  endPlay(r,0,'FOUL')
  r.freeThrow={team:0,player:0}
  assert.ok(command(g,{kind:'shooter',player:0}))
  for(let i=0;i<300 && !r.attempt?.released && r.phase==='freeThrow';i++)stepGame(g)
  assert.ok(r.attempt?.released)
  assert.equal(g.controlled[0],1)
  r.phase='period';r.shooter=null;r.attempt=null
  assert.ok(command(g,{kind:'next'}))
  assert.equal(g.controlled[0],1)
})

test('only replacing the selected player moves manual control to the substitute',()=>{
  const g=inbound(0)
  assert.ok(command(g,{kind:'timeout',team:0}))
  assert.ok(command(g,{kind:'sub',out:1,into:4}))
  assert.equal(g.controlled[0],0)
  assert.ok(command(g,{kind:'sub',out:0,into:1}))
  assert.equal(g.controlled[0],1)
  assert.ok(command(g,{kind:'resume'}))
  lineUp(g)
  assert.equal(g.controlled[0],1)
  assert.equal(g.ball.holder,1)
})
