import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createGame,lineUp,stopped} from '../src/game/flow.ts'
import type {Game} from '../src/game/model.ts'
import {stepGame} from '../src/game/step.ts'
import {bodyPoint} from '../src/physics/index.ts'
import {COURT,HZ,PRESET} from '../src/preset.ts'
import {beginFreeThrow,beginInbound} from '../src/rules/index.ts'
import {neutral,type Input} from '../src/shared.ts'

const tick=(g:Game,input:Partial<Input>={})=>stepGame(g,[{...neutral(),...input},neutral()])
function inbound(benny=false){
  const g=createGame({simpleControls:true,benny})
  if(!benny){
    beginInbound(g.ref,0,0)
    lineUp(g)
  }
  const p=g.players[g.ref.restartPlayer!]
  g.freeze=g.ref.active.filter(id=>id!==p.id)
  return {g,p}
}

test('the inbounder can circle the whole trampoline either way on grass, including under the Ben Rule',()=>{
  for(const x of [-1,1]){
    const {g,p}=inbound(x===-1),clock=g.ref.clock
    let turn=0
    for(let i=0;i<7*HZ && turn<2*Math.PI;i++){
      const {x:ax,y:ay}=p.p
      tick(g,{x})
      turn+=x*Math.atan2(ax*p.p.y-ay*p.p.x,ax*p.p.x+ay*p.p.y)
      assert.ok(p.grounded && p.feet.every(f=>f.surface==='ground'))
      assert.equal(g.ref.phase,'inbound')
      assert.equal(g.ball.holder,p.id)
      assert.equal(g.attempting,false)
    }
    assert.ok(turn>=2*Math.PI)
    assert.equal(g.ref.clock,clock)
    assert.deepEqual(g.ball.p,bodyPoint(p,'hands'))
    assert.equal(g.ref.benRequired,x===-1)
    // Circling never restarts the eight-second delay clock.
    while(g.tick<HZ*PRESET.delaySeconds)tick(g,{x})
    assert.ok(stopped(g))
  }
})

test('down steps back on the grass and passing still works from the new spot',()=>{
  const {g,p}=inbound()
  const before=Math.hypot(p.p.x,p.p.y)
  for(let i=0;i<HZ/2;i++)tick(g,{y:-1})
  assert.ok(Math.hypot(p.p.x,p.p.y)>before+1)
  assert.equal(g.ref.phase,'inbound')
  tick(g,{pass:true})
  assert.equal(g.ref.phase,'play')
  assert.equal(g.pass?.from,p.id)
})

test('from each side, Up jumps inward and E, a pass, a ground kick and a Spens can start play',()=>{
  for(const [dir,steps] of [[1,0],[-1,185],[1,185],[-1,370]]){
    const {g,p}=inbound(dir<0)
    for(let i=0;i<steps;i++)tick(g,{x:dir})
    if(steps===185)assert.ok(p.p.x*dir>COURT.ring)
    if(steps===370)assert.ok(p.p.y>COURT.ring)
    // Commit while moving, without a neutral frame to brake first.
    for(const action of ['walk','pop','pass','kick','spens']){
      const play=structuredClone(g),player=play.players[p.id]
      let done=false
      for(let i=0;i<3*HZ && !stopped(play) && !done;i++){
        tick(play,{y:action==='walk' && !i?1:0,redirect:action==='pop' && !i,
          pass:action==='pass' && !i,shoot:action==='kick' && i<HZ,mod:action==='spens' && i<HZ})
        if(action==='walk')done=!player.grounded && player.p.x*player.v.x+player.p.y*player.v.y<0
        else if(action==='pop')done=play.ref.status==='live' && play.ball.holder===player.id
        else if(action==='pass')done=play.pass?.from===player.id
        else done=play.contacts.some(c=>c.kind==='release' && c.player===player.id && c.action===action)
        if(action==='kick')assert.ok(player.grounded)
      }
      assert.ok(done,`${action} after ${steps} ticks in direction ${dir}`)
      assert.equal(play.ref.phase,'play')
      assert.equal(play.ref.benRequired,false)
    }
  }
})

test('the possession shot and a foul free throw keep the fixed starting spot',()=>{
  for(const foul of [false,true]){
    const g=createGame({simpleControls:true}),r=g.ref
    if(foul){
      r.freeThrow={team:0,player:0}
      assert.ok(beginFreeThrow(r,0))
      lineUp(g)
    }
    const start={...g.players[0].p}
    for(let i=0;i<HZ;i++)tick(g,{x:1})
    assert.equal(r.phase,foul?'freeThrow':'opening')
    assert.deepEqual(g.players[0].p,start)
  }
})
