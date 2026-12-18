import assert from 'node:assert/strict'
import {test} from 'node:test'
import {paintDome,drawTowels} from '../src/art/equipment.ts'
import {dome} from '../src/art/dome.ts'
import {Pixels,c} from '../src/art/pixels.ts'
import {drawBall} from '../src/art/play.ts'
import {previewPixels,projectWorld,renderPixels} from '../src/art/scene.ts'
import {courtIds} from '../src/courts.ts'
import {ballAt,openingFixture} from '../src/fixture.ts'
import {domeBars,goalBars} from '../src/physics/index.ts'
import {COURT} from '../src/preset.ts'

const options={training:false,replay:false,debug:false,showMarkers:false}
const tip=projectWorld(goalBars[1].b)
const index=(dx:number,dy:number)=>Math.round(tip.y+dy)*640+Math.round(tip.x+dx)

test('the lower tier runs all the way around the dome with two triangular faces per bay',()=>{
  const {feet,belt,crown,top,rails}=dome
  const nodes=[...feet,...belt,...crown,top]
  const pairs=rails.map(({a,b})=>[nodes.indexOf(a),nodes.indexOf(b)].sort((x,y)=>x-y).join(','))
  assert.equal(nodes.length,26)
  assert.equal(rails.length,65)
  assert.equal(new Set(pairs).size,65)
  const joined=(u:typeof top,v:typeof top)=>rails.some(({a,b})=>a===u&&b===v||a===v&&b===u)
  for(let i=0;i<10;i++){
    const next=(i+1)%10
    assert.ok(joined(feet[i],feet[next])&&joined(belt[i],belt[next]))
    assert.ok(joined(belt[i],feet[i])&&joined(belt[i],feet[next]))
    assert.equal(feet[i].y,feet[i].shadow.y)
    assert.ok(belt[i].shadow.y-belt[i].y>32)
  }
  // The left post must fan out to the foot, even from the oblique camera.
  // Tucking either support inside the wrap makes it look disconnected.
  assert.ok(feet[9].x < belt[9].x && belt[9].x < crown[4].x)
  assert.ok(belt[8].x < crown[4].x && crown[4].x < belt[0].x)
  assert.ok(crown[4].y < belt[9].y && belt[9].y < feet[9].y)
  assert.ok(crown.every(v=>joined(top,v)))
  const pin=({x,y}:typeof top)=>({x,y})
  assert.deepEqual([crown[4],crown[0],belt[0]].map(pin),
    [goalBars[0].a,goalBars[0].b,goalBars[1].b].map(projectWorld))
  assert.equal(rails.filter(r=>r.wrapped).length,3)
})

test('separate towel tails and lower braces leave the center open and the stands clear',()=>{
  // A change of ground color should show through gaps and cast shadows
  // but never through the fabric or the frame.
  const [dark,light]=['000000','ffffff'].map(color=>{
    const g=new Pixels()
    g.a.fill(c(color))
    paintDome(g,'bdt')
    drawTowels(g,0,0,'bdt')
    return g.a
  })
  for(const [x,y] of [[-25,-16],[29,-5],[-23,0],[27,12]]){
    assert.equal(dark[index(x,y)],light[index(x,y)],'fabric at '+[x,y])
  }
  assert.notEqual(dark[index(0,17)],light[index(0,17)],'space between the feet')
  for(const node of [...dome.feet,...dome.belt,...dome.crown,dome.top]){
    const i=Math.round(node.y)*640+Math.round(node.x)
    assert.equal(dark[i],light[i],'missing hub at '+[node.x,node.y])
  }
  for(let y=218;y<240;y++)for(let x=380;x<640;x++)
    assert.notEqual(light[y*640+x],dark[y*640+x],'opaque frame below the base at '+[x,y])
})

test('all courts show the same lower triangles in preview and play without masking approaching shots',()=>{
  const bars=structuredClone([...goalBars,...domeBars])
  const preview=new Pixels(),frame=new Pixels()
  for(const court of courtIds){
    const s=openingFixture()
    s.court=court
    previewPixels(preview,court,s.tick)
    renderPixels(frame,s,options)
    for(let y=139;y<214;y++){
      const start=y*640+400
      assert.deepEqual(frame.a.subarray(start,start+146),preview.a.subarray(start,start+146),court+' row '+y)
    }
    for(const sign of [-1,1]){
      s.ball=ballAt(sign*1.45,COURT.goalY-.2,1.18)
      renderPixels(frame,s,options)
      const ball=new Pixels()
      drawBall(ball,s)
      const p=projectWorld(s.ball.p)
      for(let y=Math.round(p.y)-9;y<=p.y+9;y++)for(let x=Math.round(p.x)-9;x<=p.x+9;x++){
        const i=y*640+x
        if(ball.a[i])assert.equal(frame.a[i],ball.a[i],court+' ball at '+[x,y])
      }
    }
    // Only the original three wrapped bars frame a ball that has crossed.
    const opening=new Pixels()
    drawTowels(opening,0,0,court)
    for(const {a,b} of goalBars){
      const l=projectWorld(a),r=projectWorld(b)
      for(let j=0;j<=50;j++){
        const i=Math.round(l.y+(r.y-l.y)*j/50)*640+Math.round(l.x+(r.x-l.x)*j/50)
        assert.ok(opening.a[i],court+' wrap missing at '+j)
      }
    }
    assert.equal(opening.a[index(0,-30)],0,'clear center')
    assert.equal(opening.a[index(11,12)],0,'lower brace stays behind the ball')
  }
  assert.deepEqual([...goalBars,...domeBars],bars)
})
