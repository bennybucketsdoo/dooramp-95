import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Pixels} from '../src/art/pixels.ts'
import {renderPixels} from '../src/art/scene.ts'
import {createGame} from '../src/game/flow.ts'
import {frame, snapshot} from '../src/game/model.ts'
import {stepGame} from '../src/game/step.ts'
import {createLesson} from '../src/practice/index.ts'
import {neutral} from '../src/shared.ts'
import type {Snapshot} from '../src/shared.ts'

// Compare complete court renders with only the guide removed. Markers,
// players, shadows and the moving ball are identical in both frames.
const visible=new Pixels(),hidden=new Pixels()
function changed(s:Snapshot,training=true,replay=false){
  const options={training,replay,debug:false,showMarkers:!replay,landing:true}
  renderPixels(visible,s,options)
  renderPixels(hidden,{...s,linePlayer:null},options)
  let n=0
  for(let i=0;i<visible.a.length;i++)if(visible.a[i]!==hidden.a[i])n++
  return n
}

test('a first airborne catch shows a provisional guide until the exact natural landing, including replay',()=>{
  const game=createLesson(3)
  let caught=0,landed=0
  for(let i=1;i<=120;i++){
    stepGame(game,[{...neutral(),pass:i===1},neutral()])
    const s=snapshot(game)
    if(!caught && game.contacts.some(c=>c.player===1 && c.kind==='catch'))caught=i
    if(caught && !landed && game.contacts.some(c=>c.player===1 && c.kind==='land'))landed=i
    assert.equal(s.linePlayer,caught?1:0)
    assert.equal(s.linePending,!!caught && !landed)
    if(caught && !landed)assert.equal(s.lines[1],null)
    if(i===landed)assert.ok(s.lines[1]!=null)
    if(i===caught || i===landed){
      const before=structuredClone(s)
      assert.ok(changed(s,true,true)>40)
      assert.equal(changed(s,false,true),0)
      assert.deepEqual(s,before)
    }
    assert.ok(changed(s)>40,'missing guide at step '+i)
  }
  assert.ok(caught>0 && landed>caught)
})

test('switching control during a bobble keeps the handler’s guide until the re-catch',()=>{
  const game=createLesson(3)
  const line=game.ref.lines[0]
  assert.ok(line!=null)
  let switched=false
  for(let i=1;i<=120;i++){
    const pass=game.contacts.some(c=>c.player===0 && c.action==='bobble')
    stepGame(game,[{...neutral(),pass},neutral()])
    if(!switched && !pass)continue
    const s=frame(game)
    assert.equal(s.lines[0],line)
    if(pass){
      assert.equal(s.controlled[0],1)
      switched=true
    }
    assert.equal(s.linePlayer,0)
    assert.ok(changed(s)>40,'switch hid the line at step '+i)
    if(game.ball.holder===0)break
  }
  assert.ok(switched)
  assert.equal(game.ball.holder,0)
})

test('the CPU keeps its line after a solo pass and during an exhibition bobble',()=>{
  for(const [game,action] of [
    [createGame({humans:1,home:1,away:0,benny:true,court:'titans',seed:1995}),'pass'],
    [createGame({humans:0,court:'mice',seed:1995}),'bobble'],
  ] as const){
    // Seek the release itself. CPU tactics can shift it to a different tick.
    let before:Snapshot
    do{
      before=snapshot(game)
      stepGame(game)
      assert.ok(game.tick<6000,'missing CPU '+action)
    }while(before.ball.holder==null || before.lines[before.ball.holder]==null ||
      !game.contacts.some(e=>e.action===action))
    const id=before.ball.holder, line=before.lines[id],tick=game.tick
    assert.equal(before.linePlayer,id)
    assert.ok(changed(before)>40)
    assert.equal(game.ball.holder,null)
    for(;game.tick<tick+20;stepGame(game)){
      const s=frame(game)
      assert.equal(s.linePlayer,id)
      assert.equal(s.lines[id],line)
      assert.ok(changed(s)>40,'CPU line missing at '+s.tick)
      if(s.tick===tick)assert.equal(changed(s,false),0)
    }
  }
})

test('spring and tangent lines stay at their true depth on either rim',()=>{
  const s=snapshot(createLesson(3))
  for(const y of [-6.8,-6.5,-6.2,6.2,6.5,6.8]){
    s.lines[0]=y
    assert.ok(changed(s)>20,'no guide at '+y)
    assert.equal(changed(s,false),0)
  }
})
