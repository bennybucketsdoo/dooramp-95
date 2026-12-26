import assert from 'node:assert/strict'
import { test } from 'node:test'
import { command, createGame, lineUp, place } from '../src/game/flow.ts'
import { setSeatConnected } from '../src/game/model.ts'
import { stepGame } from '../src/game/step.ts'
import { beginInbound, endPlay } from '../src/rules/index.ts'
import { neutral, type MatchInputs, type Multiplayer, type TeamId } from '../src/shared.ts'

function inbound(team:TeamId,multiplayer?:Multiplayer){
  const g=createGame({humans:2,multiplayer,simpleControls:true})
  beginInbound(g.ref,team,2*team)
  lineUp(g)
  const defense=(1-team)*2
  place(g.players[defense],-4,-2)
  place(g.players[defense+1],3.75,.1)
  return g
}

for(const team of [0,1] as const)test('team '+team+' follows the catch and the defense picks up the receiver',()=>{
  for(const mode of [undefined,'versus'] as const){
    const g=inbound(team,mode)
    const inputs:MatchInputs=[neutral(),neutral()]
    inputs[team].pass=true
    stepGame(g,inputs)
    assert.equal(g.pass?.to,2*team+1)
    for(let i=0;i<90 && g.ball.holder==null;i++){
      assert.deepEqual(g.controlled,[0,2],'do not switch during flight')
      stepGame(g,inputs)
    }
    assert.equal(g.ball.holder,2*team+1)
    assert.deepEqual(g.controlled,[1,3])
    if(g.seats)assert.deepEqual(g.seats.map(s=>s.player),g.controlled)
    // Holding Pass through the catch cannot send it straight back.
    stepGame(g,inputs)
    assert.equal(g.pass,null)
    assert.equal(g.ball.holder,2*team+1)
    // A change of distance alone must not steal movement control.
    const other=g.players[(1-team)*2],carrier=g.players[g.ball.holder!]
    place(other,carrier.p.x,carrier.p.y-1)
    stepGame(g)
    assert.deepEqual(g.controlled,[1,3])
  }
})

test('fixed online teammates each retain their own player on a completed pass',()=>{
  for(const mode of ['duos','coop'] as const){
    const g=inbound(0,mode),slots=g.seats!.map(s=>s.player)
    g.freeze=[2,3]
    stepGame(g,[{...neutral(),pass:true},neutral()])
    for(let t=0;t<90 && g.ball.holder==null;t++)stepGame(g)
    assert.equal(g.ball.holder,1)
    assert.deepEqual(g.seats!.map(s=>s.player),slots)
  }
})

test('retired switch inputs cannot change players or trigger defense',()=>{
  const g=inbound(1)
  for(let i=0;i<8;i++)stepGame(g,[{...neutral(),switch:true},neutral()])
  assert.deepEqual(g.controlled,[0,2])
  assert.equal(g.ball.holder,2)
  assert.ok(g.agents[0].stealAt<0)
  stepGame(g,[{...neutral(),pass:true},neutral()])
  assert.equal(g.controlled[0],0)
  assert.equal(g.agents[0].stealAt,g.tick)
})

test('restarts and free throws always give control to the assigned ball carrier',()=>{
  const g=inbound(1),r=g.ref
  endPlay(r,0,'OUT')
  assert.ok(command(g,{kind:'next'}))
  assert.equal(g.controlled[0],g.ball.holder)
  endPlay(r,0,'FOUL')
  r.freeThrow={team:0,player:1}
  assert.ok(command(g,{kind:'shooter',player:1}))
  assert.equal(g.ball.holder,1)
  assert.equal(g.controlled[0],1)
  r.phase='period';r.shooter=null;r.attempt=null
  assert.ok(command(g,{kind:'next'}))
  assert.equal(g.controlled[r.possession],g.ball.holder)
})

test('only replacing the controlled player moves control to the substitute',()=>{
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

test('a returning Versus player takes the ball carrier even if the CPU received the pass',()=>{
  const g=inbound(0,'versus')
  stepGame(g,[{...neutral(),pass:true},neutral()])
  setSeatConnected(g,0,false)
  for(let t=0;t<90 && g.ball.holder==null;t++)stepGame(g)
  assert.equal(g.ball.holder,1)
  assert.equal(g.controlled[0],null)
  setSeatConnected(g,0,true)
  assert.equal(g.seats![0].player,1)
  assert.equal(g.controlled[0],1)
})
