import assert from 'node:assert/strict'
import {test} from 'node:test'
import {dome} from '../src/art/dome.ts'
import {goalDrop,projectWorld,shotPoint,shotShadow,SX} from '../src/art/projection.ts'
import {withReactions} from '../src/art/afterPlay.ts'
import {ballAt} from '../src/fixture.ts'
import {createGame,defaultSetup} from '../src/game/flow.ts'
import {snapshot} from '../src/game/model.ts'
import {featured} from '../src/game/replay.ts'
import {stepGame} from '../src/game/step.ts'
import {aimShot,projectBall,stepBall} from '../src/physics/index.ts'
import {createLesson} from '../src/practice/index.ts'
import {COURT as C,HZ} from '../src/preset.ts'
import {neutral,vec} from '../src/shared.ts'
import {between,positions} from '../src/ui/display.ts'

test('centered shots cross the upper triangle on a single arc at all four loft settings',()=>{
  // Sample the playable disc at one-foot intervals, including short shots,
  // both wings and the highest jumper. Test both camera paths.
  for(const screened of [false,true])for(const arc of [undefined,0,.5,1])for(const z of [3.8,5.6,7,8.4])
    for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++){
      if(Math.hypot(x,y)>C.springs)continue
      const b=ballAt(x,y,z),from={...b.p}
      b.shotFrom={...from,screened}
      b.v=aimShot(from,{arc,speed:26})
      const seconds=(C.goalY-y)/b.v.y
      const at=projectBall(b,seconds)
      const entry=shotPoint(b,seconds)
      assert.deepEqual(shotPoint(b),projectWorld(from))
      assert.deepEqual(entry,projectWorld(at))
      assert.ok(entry.y>shotPoint(b,seconds-1/HZ).y,'the ball floated up into the opening')
      let previous=shotPoint(b),dy=-Infinity,goal=false
      for(let tick=1;tick<=150;tick++){
        const contacts=stepBall(b,[],tick)
        assert.ok(!contacts.some(c=>c.kind==='bounce'),'a centered shot clipped the frame or ground')
        const p=shotPoint(b)
        assert.ok(p.y>=55,'the ball disappeared under the scoreboard')
        assert.ok(p.x>previous.x,'shot turned back in front of the goal')
        assert.ok(p.y-previous.y>=dy-1e-6,'shot kicked upward without contact')
        dy=p.y-previous.y
        previous=p
        if(contacts.some(c=>c.kind==='goal')){goal=true;break}
      }
      assert.ok(goal,'the whole ball must clear the goal')
    }
})

test('opening, early, green and late shots stay clear of the bottom bolt in live play and replay',()=>{
  for(const hold of [null,22,54,78]){
    const g=hold==null?createGame(defaultSetup):createLesson(2)
    let goal=false,release=0
    for(let t=0;t<240;t++){
      stepGame(g,[{...neutral(),shoot:t<(hold??54)},neutral()])
      if(g.contacts.some(c=>c.action==='shot'))release=g.tick
      if(!release)continue
      assert.ok(g.ball.shotFrom)
      const p=shotPoint(g.ball),tip=dome.opening.low
      assert.ok(Math.hypot(p.x-tip.x,p.y-tip.y)>16)
      if(g.ball.p.y>C.goalY-1){
        const shadow=shotShadow(g.ball.p,0)
        assert.ok(shadow.y>tip.y+25)
      }
      if(g.contacts.some(c=>c.kind==='goal')){
        const recorded=snapshot(g)
        assert.deepEqual(shotPoint(recorded.ball),p)
        const at=(C.goalY-g.ball.p.y)/g.ball.v.y
        const entry=shotPoint(g.ball,at)
        assert.ok(entry.y-shotPoint(g.ball,at-.05).y>4,'expected a visible drop before crossing')
        assert.ok(p.y>entry.y,'the ball keeps falling as it clears the plane')
        if(hold===54)assert.ok(g.tick-release>120,'exercise a shot older than the contact log')
        goal=true
        break
      }
    }
    assert.ok(goal)
  }
})

test('between ticks the shot and its camera sample the same point in time',()=>{
  const g=createLesson(2)
  let samples=0
  for(let i=0;i<240;i++){
    const from=positions(g)
    stepGame(g,[{...neutral(),shoot:i<54},neutral()])
    if(g.ball.goalTick!=null)break
    if(!g.ball.shotFrom||g.contacts.length)continue
    for(const fraction of [.25,.5,.75]){
      const actual=shotPoint(between(g,from,fraction).ball)
      const expected=shotPoint(g.ball,(fraction-1)/HZ)
      assert.ok(Math.hypot(actual.x-expected.x,actual.y-expected.y)<1e-6)
      samples++
    }
  }
  assert.ok(samples>300)
})

test('a whistled goal falls inside the dome in play and replay without moving the recorded crossing',()=>{
  const g=createLesson(2)
  for(let i=0;i<240&&!g.contacts.some(c=>c.kind==='goal');i++){
    stepGame(g,[{...neutral(),shoot:i<54},neutral()])
  }
  const made=snapshot(g),start=shotPoint(made.ball)
  assert.equal(made.ball.goalTick,made.tick)
  assert.equal(goalDrop(made),undefined)
  const replay=withReactions([made])
  assert.ok(replay.length>1)
  for(let i=1;i<=260;i++){
    stepGame(g)
    const live=snapshot(g),drop=goalDrop(live)!
    if(i===1){
      const incoming=start.y-shotPoint(made.ball,-1/HZ).y
      assert.ok(Math.abs(drop.center.y-start.y-incoming)<.1,'visible speed changed at the whistle')
    }
    assert.deepEqual(live.ball,made.ball)
    assert.deepEqual(live.score,made.score)
    assert.ok(drop.center.y>start.y && drop.center.y<=drop.ground.y)
    const recorded=replay.find(f=>f.tick===live.tick)
    if(recorded)assert.deepEqual(goalDrop(recorded),drop)
    if(i>=120){
      assert.equal(drop.center.y,drop.ground.y-Math.round(C.ball*SX))
      assert.equal(drop.center.x,drop.ground.x)
      assert.ok(drop.ground.y>=dome.origin.y && drop.ground.y<dome.feet[1].y)
    }
  }
  assert.equal(goalDrop({...made,tick:made.tick+30,phase:'play'}),undefined)
  assert.equal(goalDrop({...made,tick:made.tick+30,ball:{...made.ball,goalTick:undefined}}),undefined)
})

test('neutral low throws aim nearer the panel center and steep throws leave crossbar clearance',()=>{
  const p=vec(0,-2,5.6)
  function entry(arc:number){
    const v=aimShot(p,{arc,speed:26})
    return projectBall({p,v},(C.goalY-p.y)/v.y).z
  }
  const center=(2*C.top+C.tip)/3
  assert.ok(Math.abs(entry(0)-center)<.01)
  assert.ok(entry(1)<entry(0))
})

test('bar rebounds and real defensive blocks immediately release the camera anchor',()=>{
  const {frames}=featured(true)
  const i=frames.findIndex(s=>s.contacts.some(c=>c.surface==='bar'))
  assert.ok(i>0 && frames[i-1].ball.shotFrom)
  assert.equal(frames[i].ball.shotFrom,undefined)
  assert.deepEqual(shotPoint(frames[i].ball),projectWorld(frames[i].ball.p))
  const g=createLesson(4)
  g.players[0].p.y=3.2
  for(let t=0;t<145;t++){
    stepGame(g,[{...neutral(),shoot:t>=29},neutral()])
    if(g.contacts.some(c=>c.action==='block')){
      assert.equal(g.ball.shotFrom,undefined)
      assert.deepEqual(shotPoint(g.ball),projectWorld(g.ball.p))
      return
    }
  }
  assert.fail('expected a block in the lane')
})
