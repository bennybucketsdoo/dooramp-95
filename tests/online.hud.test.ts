import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGame, lineUp } from '../src/game/flow.ts'
import { frame, setSeatConnected } from '../src/game/model.ts'
import { projectBall } from '../src/physics/flight.ts'
import { COURT, HZ } from '../src/preset.ts'
import { beginInbound, callPenalty } from '../src/rules/book.ts'
import { between, positions } from '../src/ui/display.ts'
import { Controls,defaultKeys } from '../src/ui/input.ts'
import { playHud } from '../src/ui/hud.ts'
import { namePositions, playerCues } from '../src/ui/onCourt.ts'
import type { Ctx } from '../src/ui/pixel.ts'
import { touchActions, touchHint, touchTiming } from '../src/ui/touchActions.ts'

test('online guests get one local layout and their own player’s actions on either side',()=>{
  for(const multiplayer of ['versus','coop','duos'] as const){
    const g=createGame({multiplayer,simpleControls:true})
    for(const [i,seat] of g.seats!.entries()){
      beginInbound(g.ref,seat.team,seat.player)
      lineUp(g)
      const keys=touchActions(g,i)
      assert.ok(!('switch' in keys))
      assert.equal(keys.redirect,'POP UP')
      assert.equal(keys.pass,'PASS')
      assert.equal(touchHint(g,keys,i)[0],'MOVE')
      assert.match(touchHint(g,keys,i)[1],/CIRCLE.*STEP IN.*POP UP/)
      for(const [j,other] of g.seats!.entries()){
        if(j===i)continue
        const actions=touchActions(g,j)
        assert.notEqual(actions.shoot,'KICK 3')
        if(other.team!==seat.team){
          assert.ok(!('switch' in actions))
          assert.equal(actions.pass,'STEAL')
          assert.deepEqual(touchHint(g,actions,j),['STEAL','REACH FOR THE OPEN BALL'])
        }
      }
      const labels:string[]=[],controls=new Controls(defaultKeys)
      const hints=()=>playHud({fillRect(){}} as unknown as Ctx,frame(g),g,true,(key,layout)=>{
        assert.equal(layout,0)
        labels.push(controls.label(key))
        return key
      },false,undefined,i)
      hints()
      assert.ok(['A','D','W','E','RMB'].every(key=>labels.includes(key)))
      labels.length=0
      g.attempting=true
      hints()
      assert.ok(labels.includes('E') && labels.includes('LMB') && labels.includes('Q'))
    }
  }
})

test('only the receiver in a fixed team is invited to rack, and CPU handoff disables the controls',()=>{
  const g=createGame({multiplayer:'duos',simpleControls:true})
  beginInbound(g.ref,1,2)
  lineUp(g)
  g.ref.phase='play'
  g.ref.status='live'
  g.ball.holder=g.ref.holder=null
  g.pass={from:2,to:3,tick:0,arrive:60,aim:{x:0,y:1},redirect:false}
  for(let i=0;i<4;i++){
    const actions=touchActions(g,i)
    assert.equal(actions.shoot,i===3?'RACK':'-')
    assert.equal(touchTiming(g,actions,i),undefined)
    if(i===3)assert.equal(touchHint(g,actions,i)[0],'RACK')
  }
  setSeatConnected(g,3,false)
  assert.ok(Object.values(touchActions(g,3)).every(text=>text==='-'))
  setSeatConnected(g,3,true)
  assert.equal(touchActions(g,3).shoot,'RACK')
  g.agents[3].current.shoot=true
  g.players[3].grounded=false
  g.players[3].v.z=0
  const during=touchActions(g,3)
  assert.equal(during.shoot,'HOLD')
  assert.match(touchHint(g,during,3)[1],/CATCH/)
  assert.equal(touchTiming(g,during,3),undefined)
  g.pass=null
  g.ball.holder=g.ref.holder=3
  g.agents[3].finish='shot'
  g.agents[3].charge=g.tick
  const after=touchActions(g,3)
  assert.equal(after.shoot,'RELEASE')
  assert.equal(touchTiming(g,after,3),'shoot')
})

test('away penalty decisions are visible only to guests on the offended side',()=>{
  const g=createGame({multiplayer:'duos'})
  beginInbound(g.ref,1,3)
  lineUp(g)
  callPenalty(g.ref,{kind:'foul',player:0,victim:3})
  for(let i=0;i<4;i++){
    const actions=touchActions(g,i)
    assert.equal(actions.pass,i<2?'-':'ACCEPT')
    assert.equal(actions.redirect,i<2?'-':'PLAY ON')
  }
})

test('the network shot meter appears only on the device of the player holding Shoot',()=>{
  const g=createGame({multiplayer:'duos',simpleControls:true})
  beginInbound(g.ref,0,0)
  lineUp(g)
  g.ref.phase='play'
  g.ref.status='live'
  g.players[0].grounded=false
  const drawn=(seat?:number)=>{
    let marks=0
    const ctx={fillStyle:'',fillRect(){marks++}} as unknown as Ctx
    playerCues(ctx,frame(g),g,false,true,seat)
    return marks>0
  }
  g.agents[0].charge=g.tick
  g.agents[0].current.shoot=true
  g.agents[0].setupReady=true
  g.agents[0].finish='shot'
  assert.ok(drawn())
  for(let i=0;i<4;i++)assert.equal(drawn(i),i===0)
})

for(const multiplayer of ['versus','coop','duos'] as const){
  test(multiplayer+' tags only connected players and preserves seat numbers on rejoin',()=>{
    const g=createGame({multiplayer,simpleControls:true})
    const labels=()=>namePositions(frame(g),405).map(n=>n.name.split(' ')[0])
    const all=multiplayer==='duos'?['P1','P2','P3','P4']:['P1','P2']
    assert.deepEqual(labels(),all)
    setSeatConnected(g,0,false)
    assert.deepEqual(labels(),all.slice(1))
    setSeatConnected(g,0,true)
    assert.deepEqual(labels(),all)
  })
}

test('network interpolation follows both sides of a mat bounce and snaps to a new possession',()=>{
  const g=createGame({multiplayer:'duos'}),ball=g.ball
  ball.holder=null
  const p={x:0,y:0,z:.5},before={x:1,y:1,z:-6},after={x:1,y:1,z:7}
  ball.p=projectBall({p,v:before},-3/HZ)
  const from=positions(g)
  g.tick=6
  g.players[3].p.x+=.6
  g.recent.push({tick:3,kind:'bounce',surface:'mat',p,before,after})
  ball.p=projectBall({p,v:after},3/HZ)
  ball.v={...after,z:after.z-COURT.gravity*3/HZ}
  for(const fraction of [0,.25,.5,.75,1]){
    const s=between(g,from,fraction)
    const expected=projectBall({p,v:fraction<.5?before:after},(fraction*6-3)/HZ)
    assert.ok(Math.abs(s.ball.p.z-expected.z)<1e-8)
    assert.ok(Math.abs(s.players[3].p.x-(from.players[3].x+.6*fraction))<1e-8)
  }
  g.start=4
  assert.deepEqual(between(g,from,.2).ball.p,ball.p)
  assert.deepEqual(between(g,from,.2).players[3].p,g.players[3].p)
})
