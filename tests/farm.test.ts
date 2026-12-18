import assert from 'node:assert/strict'
import {test} from 'node:test'
import {animateFarm} from '../src/art/farm.ts'
import {Pixels} from '../src/art/pixels.ts'
import {previewPixels,renderPixels} from '../src/art/scene.ts'
import {openingFixture} from '../src/fixture.ts'

test('each bill descends, slips through the grate and disappears clear of the trampoline',()=>{
  const g=new Pixels()
  for(let tick=0;tick<360;tick++){
    g.a.fill(0)
    animateFarm(g,tick,0)
    // Isolate the animated foreground below the tractor and above the crate.
    let area=0,sum=0
    for(let i=240*g.w;i<g.a.length;i++){
      if(!g.a[i])continue
      const x=i%g.w,y=Math.floor(i/g.w)
      if(x>=83||y<250||y>340)assert.fail('scenery crossed the verge or drain lip at tick '+tick)
      if(y>=317){area++;sum+=y}
    }
    const age=tick%120
    if(age===60)assert.ok(area>300&&sum/area<331,'full note above the drain')
    if(age===85)assert.ok(area>60&&area<220&&sum/area>334,'note partly inside')
    if(age===105)assert.ok(area>0&&area<30,'a small splash remains after the note disappears')
  }
})

test('The Berry Farm shows the same drain in previews, play and rewound replays',()=>{
  const g=new Pixels(),s=openingFixture()
  const region=()=>Array.from({length:106},(_,i)=>g.a.slice((250+i)*g.w,(250+i)*g.w+83))
  previewPixels(g,'farm',70)
  const cash=region()
  previewPixels(g,'farm',110)
  assert.notDeepEqual(region(),cash)
  previewPixels(g,'farm',430)
  assert.deepEqual(region(),cash)
  s.court='farm'
  for(const replay of [false,true]){
    s.tick=70
    renderPixels(g,s,{debug:false,training:false,showMarkers:true,replay})
    assert.deepEqual(region(),cash)
    previewPixels(g,'original',70)
    assert.notDeepEqual(region(),cash)
  }
})
