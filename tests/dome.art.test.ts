import assert from 'node:assert/strict'
import {test} from 'node:test'
import {paintDome,paintEquipment,drawTowels} from '../src/art/equipment.ts'
import {dome} from '../src/art/dome.ts'
import {Pixels,c,lerp} from '../src/art/pixels.ts'
import {drawBall} from '../src/art/play.ts'
import {previewPixels,projectWorld,renderPixels} from '../src/art/scene.ts'
import {courtCamera,winterCamera} from '../src/art/projection.ts'
import {courtIds} from '../src/courts.ts'
import {ballAt,openingFixture} from '../src/fixture.ts'
import {domeBars,goalBars} from '../src/physics/index.ts'
import {COURT} from '../src/preset.ts'
import {vec} from '../src/shared.ts'

const options={training:false,replay:false,debug:false,showMarkers:false}
const tip=projectWorld(goalBars[1].b)
const index=(dx:number,dy:number)=>Math.round(tip.y+dy)*640+Math.round(tip.x+dx)

// Invert nearest-neighbor sampling for the stadium's wide shot. Each
// displayed pixel should exactly match the corresponding hardware sprite.
function stadiumSample(x:number,y:number,lens=winterCamera){
  const {scale,x:left,y:top}=lens
  return Math.floor((y-top+.5)/scale)*640+Math.floor((x-left+.5)/scale)
}

test('the front ground triangle follows the assembly drawing without shrinking the upper goal',()=>{
  const {feet,belt,opening,top}=dome
  const [a,b]=[feet[1],feet[2]]
  const rise=(a.y+b.y)/2-belt[1].y
  const base=Math.hypot(b.x-a.x,b.y-a.y)
  assert.ok(rise/base>.72&&rise/base<.77)
  assert.deepEqual([a,b].map(p=>[Math.round(p.x),Math.round(p.y)]),[[457,205],[536,207]])
  assert.equal(Math.round(opening.low.y-top.y),86)
  assert.equal(Math.round(opening.low.y-opening.l.y),65)
  assert.equal(Math.round(opening.r.x-opening.l.x),61)
})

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
  // One edge of the regular upper pentagon is the scoring crossbar.
  assert.ok(crown.every(v=>joined(top,v)&&v.y>top.y+7))
  assert.ok(top.y>5 && top.x===dome.origin.x)
  for(let i=0;i<5;i++){
    const node=crown[i],mid=belt[i*2+1]
    assert.ok(joined(node,mid))
    assert.ok(Math.abs(node.x-top.x)<Math.abs(mid.x-top.x))
    assert.ok(node.y<mid.y)
    const ringRadius=Math.hypot((node.x-top.x)/dome.radius.x,node.depth)
    assert.ok(Math.abs(ringRadius-.525731)<.00001)
  }
  const {l,r,low}=dome.opening
  assert.equal(l,crown[4])
  assert.equal(r,crown[0])
  assert.equal(low,belt[0])
  const wraps=rails.filter(rail=>rail.wrapped)
  assert.equal(wraps.length,3)
  assert.ok(wraps.every(({a,b})=>[l,r,low].includes(a)&&[l,r,low].includes(b)))
  assert.equal(rails.filter(e=>e.a===low||e.b===low).length,6)
  for(const [i,[a,b]] of [[l,r],[l,low],[r,low]].entries()){
    assert.ok(joined(a,b))
    const bar=goalBars[i]
    for(let j=0;j<=20;j++){
      const t=j/20,mark=lerp(a,b,t)
      const hit=projectWorld({...lerp(bar.a,bar.b,t),z:bar.a.z+(bar.b.z-bar.a.z)*t})
      assert.ok(Math.hypot(mark.x-hit.x,mark.y-hit.y)<1e-6)
    }
  }
})

test('the goal-facing rim has continuous padding and springs without a red tab',()=>{
  const g=new Pixels()
  paintEquipment(g,'mice')
  // Inspect just the goal-facing patch, clear of the dome's red struts.
  const patch=new Set<number>()
  for(let y=215;y<=229;y++)for(let x=360;x<=385;x++)patch.add(g.a[y*g.w+x])
  assert.ok(!patch.has(c('fb453a')))
  assert.ok(patch.has(c('489df5')) && patch.has(c('d0dfd5')))
})

test('towels hang straight down inside the dome and leave the lawn visible below the hems',()=>{
  // A change of ground color should show through gaps and cast shadows
  // but never through the fabric or the frame.
  const [dark,light]=['000000','ffffff'].map(color=>{
    const g=new Pixels()
    g.a.fill(c(color))
    paintDome(g,'bdt')
    drawTowels(g,0,0,'bdt')
    return g.a
  })
  for(const [x,y] of [[-3,-16],[29,-5],[-3,20],[40,12],[3,35],[30,37],[54,43]]){
    assert.equal(dark[index(x,y)],light[index(x,y)],'fabric at '+[x,y])
  }
  // The upper left tail used to project sideways. The two lower ends
  // should now finish above the floor, behind the front row of braces.
  for(const [x,y] of [[-16,0],[-15,-16],[4,55],[26,60],[51,60]]){
    assert.notEqual(dark[index(x,y)],light[index(x,y)],'open space at '+[x,y])
  }
  for(const node of [...dome.feet,...dome.belt,...dome.crown,dome.top]){
    const i=Math.round(node.y)*640+Math.round(node.x)
    assert.equal(dark[i],light[i],'missing hub at '+[node.x,node.y])
  }
  for(let y=218;y<240;y++)for(let x=380;x<640;x++)
    assert.notEqual(light[y*640+x],dark[y*640+x],'opaque frame below the base at '+[x,y])
})

test('the angled support and bolted caps stay in front of the towels, even on impact',()=>{
  const {l,r,low}=dome.opening
  const foot=dome.belt[1],rows=Math.ceil(foot.y-r.y)
  const g=new Pixels()
  const pixel=({x,y}:typeof tip)=>Math.round(x)+g.w*Math.round(y)
  // The next upright gives each court's tube color away from the cloth.
  const adjacent=pixel(lerp(dome.belt[2],dome.feet[2],.5))
  for(const court of courtIds){
    // These two contact ticks swing the tassels in opposite directions.
    for(const tick of [0,42,115]){
      if(!tick)previewPixels(g,court,tick)
      else{
        const s=openingFixture()
        s.court=court
        s.tick=tick
        s.contacts.push({kind:'bounce',surface:'bar',tick,p:vec(),before:vec(),after:vec()})
        renderPixels(g,s,options)
      }
      const label=court+' at tick '+tick
      // Check every visible wrap pixel at stadium scale, then inspect
      // every source scanline (including the ones between samples).
      if(court==='winterdome'){
        const native=new Pixels(),lens=courtCamera({court,tick,phase:'opening'})
        drawTowels(native,tick,tick?1:0,court)
        let checked=0
        for(let y=0;y<260;y++)for(let x=340;x<630;x++){
          const i=stadiumSample(x,y,lens)
          if(!native.a[i])continue
          assert.equal(g.a[y*640+x],native.a[i],label+' wrap at '+[x,y])
          checked++
        }
        assert.ok(checked>400)
        paintEquipment(g,court)
        drawTowels(g,tick,tick?1:0,court)
      }
      // Skip the sockets. Check every scanline across the hanging fold.
      for(let j=8;j<rows-8;j++){
        const i=pixel(lerp(r,foot,j/rows))
        assert.equal(g.a[i],g.a[adjacent],label+' support center at row '+j)
        assert.equal(g.a[i+1],g.a[adjacent+1],label+' support edge at row '+j)
      }
      for(const start of [low,foot]){
        const end=dome.feet[1],height=Math.ceil(end.y-start.y)
        for(let j=12;j<=20;j++){
          const i=pixel(lerp(start,end,j/height))
          assert.equal(g.a[i],g.a[adjacent],label+' lower brace over towel at row '+j)
        }
      }
      for(const corner of [l,r,low]){
        const i=pixel(corner)
        assert.equal(g.a[i],c('f9f6d7'),label+' silver bolt at '+i)
        assert.equal(g.a[i+2],c('222737'),label+' dark cap at '+i)
      }
    }
  }
})

test('all courts show the same lower triangles in preview and play without masking approaching shots',()=>{
  const bars=structuredClone([...goalBars,...domeBars])
  const preview=new Pixels(),frame=new Pixels()
  for(const court of courtIds){
    const s=openingFixture()
    s.court=court
    previewPixels(preview,court,s.tick)
    renderPixels(frame,s,options)
    for(let y=49;y<214;y++){
      const start=y*640+400
      assert.deepEqual(frame.a.subarray(start,start+146),preview.a.subarray(start,start+146),court+' row '+y)
    }
    for(const sign of [-1,1]){
      s.ball=ballAt(sign*1.45,COURT.goalY-.2,1.18)
      renderPixels(frame,s,options)
      const ball=new Pixels()
      drawBall(ball,s)
      const p=projectWorld(s.ball.p)
      const {x:dx,y:dy,scale}=court==='winterdome'?winterCamera:{x:0,y:0,scale:1}
      let visible=0
      for(let y=Math.round(dy+scale*p.y)-9;y<=dy+scale*p.y+9;y++)for(let x=Math.round(dx+scale*p.x)-9;x<=dx+scale*p.x+9;x++){
        const i=court==='winterdome'?stadiumSample(x,y):y*640+x
        if(ball.a[i]){
          assert.equal(frame.a[y*640+x],ball.a[i],court+' ball at '+[x,y])
          visible++
        }
      }
      assert.ok(visible>50,court+' visible ball')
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
    assert.equal(opening.a[index(22,-40)],0,'clear center')
    assert.equal(opening.a[index(11,12)],0,'lower brace stays behind the ball')
  }
  assert.deepEqual([...goalBars,...domeBars],bars)
})
