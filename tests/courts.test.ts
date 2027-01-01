import assert from 'node:assert/strict'
import {test} from 'node:test'
import {crc32} from 'node:zlib'
import {courtIds, previewCourt, quickCourts, selectCourt, teamCourt} from '../src/courts.ts'
import {teams, openingFixture} from '../src/fixture.ts'
import {createGame} from '../src/game/flow.ts'
import {Replay, featuredGame, featuredKeys} from '../src/game/replay.ts'
import {stepGame} from '../src/game/step.ts'
import {Pixels} from '../src/art/pixels.ts'
import {previewPixels,renderPixels} from '../src/art/scene.ts'
import {courtPoint,courtProject,courtScale,projectWorld} from '../src/art/projection.ts'
import {meterPosition} from '../src/ui/shotMeter.ts'
import {summitBirds} from '../src/art/summitBirds.ts'
import {summitFan} from '../src/art/summitFan.ts'
import {animateBackyard} from '../src/art/backyards.ts'
import {animateSewer} from '../src/art/sewer.ts'
import {animateRiver} from '../src/art/river.ts'
import {patioFence} from '../src/art/patio.ts'
import {animateChristmas} from '../src/art/christmas.ts'
import {animateMill} from '../src/art/mill.ts'
import {animateTitans} from '../src/art/titans.ts'
import {animateGraveyard} from '../src/art/graveyard.ts'
import {animateAlley} from '../src/art/alley.ts'
import {animateSharks} from '../src/art/sharks.ts'
import {animateFarm} from '../src/art/farm.ts'
import {animateJunkyard} from '../src/art/junkyard.ts'
import {animateSchool} from '../src/art/school.ts'
import {animateHills} from '../src/art/hills.ts'
import {animateWinterdome} from '../src/art/winterdome.ts'
import {defaults,loadPrefs,savePrefs,storageKey} from '../src/ui/settings.ts'

const options={training:false,replay:false,debug:false,showMarkers:true}
const hash=(g:Pixels)=>crc32(new Uint8Array(g.a.buffer))

test('home and away follow club identity across renames and both Mice rosters',()=>{
  assert.equal(defaults().court,'home')
  assert.equal(courtIds.length,17)
  assert.deepEqual(new Set(courtIds),new Set([...teams.map(teamCourt),'winterdome']))
  assert.ok(!teams.map(teamCourt).includes('winterdome'))
  const venues:Record<string,string>={
    mice:'mice',mice25:'mice',bdt:'bdt',fredholers:'sewer',scooters:'cutters',
    kings:'river',vatos:'vatos',hoppers:'mill',jackracker:'christmas',
    titans:'titans',reapers:'graveyard',bobblers:'alley',sharks:'sharks',berries:'farm',kruck:'junkyard',
    stallions:'school',bobcats:'hills',
  }
  for(const team of teams){
    const home={...team,name:'Renamed club'}
    const expected=venues[team.logo]
    assert.ok(expected,team.name+' should have a home venue')
    assert.equal(teamCourt(home),expected)
    assert.equal(previewCourt('home',home,teams[3]),expected)
    assert.equal(previewCourt('away',teams[3],home),expected)
    assert.equal(selectCourt('cutters',home,teams[3]),'cutters')
  }
})

test('drills and legacy setups without an active venue follow the host club',()=>{
  const home=teams.findIndex(t=>t.logo==='hoppers')
  assert.equal(createGame({home}).setup.court,'mill')
  const older=JSON.parse(JSON.stringify({home,court:'original'}))
  assert.equal(createGame(older).setup.court,'mill')
})

test('older settings retain the court and timing but discard the retired wall on load and save',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const data=new Map([[storageKey,JSON.stringify({court:'sewer',config:{bricks:true,quarter:45}})]])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>data.get(key)??null,
    setItem:(key:string,value:string)=>data.set(key,value),
  }})
  try{
    const settings=loadPrefs()
    assert.equal(settings.court,'sewer')
    assert.equal(settings.config.quarter,45)
    assert.ok(!('bricks' in settings.config))
    assert.ok(savePrefs(settings))
    const saved=JSON.parse(data.get(storageKey)!)
    assert.ok(!('bricks' in saved.config))
    assert.equal(saved.config.quarter,45)
    assert.equal(saved.court,'sewer')
    data.set(storageKey,JSON.stringify({...saved,court:'original'}))
    const migrated=loadPrefs()
    assert.equal(migrated.court,'home')
    assert.equal(migrated.config.quarter,45)
    assert.ok(savePrefs(migrated))
    assert.equal(JSON.parse(data.get(storageKey)!).court,'home')
  }finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})

test('random waits for match start and gives every venue exactly one slot',()=>{
  assert.equal(previewCourt('random',teams[0],teams[1]),'random')
  let rolls=0
  for(const [i,id] of courtIds.entries()){
    const roll=()=>{rolls++;return i/courtIds.length}
    assert.equal(selectCourt('random',teams[0],teams[1],roll),id)
    assert.equal(selectCourt(id,teams[0],teams[1],roll),id)
  }
  assert.equal(rolls,courtIds.length)
})

test('Quick Game limits random and saved venues to unlocked courts',()=>{
  for(const won of [false,true]){
    const available=quickCourts(won)
    assert.equal(available.includes('winterdome'),won)
    for(const [i,id] of available.entries()){
      const roll=()=>(i+.5)/available.length
      assert.equal(selectCourt('random',teams[0],teams[1],roll,available),id)
      assert.equal(selectCourt(id,teams[0],teams[1],roll,available),id)
    }
    assert.equal(selectCourt('winterdome',teams[0],teams[1],Math.random,available),
      won?'winterdome':teamCourt(teams[0]))
  }
})

test('all court previews remain distinct and redraw exactly after visiting every court',()=>{
  const g=new Pixels()
  const frames=courtIds.map(court=>{
    previewPixels(g,court,17)
    assert.ok(g.a.every(n=>n>>>24===255))
    return hash(g)
  })
  assert.equal(new Set(frames).size,courtIds.length)
  for(const [index,court] of courtIds.entries()){
    previewPixels(g,court,65)
    assert.notEqual(hash(g),frames[index],court+' preview animation')
    previewPixels(g,court,17)
    assert.equal(hash(g),frames[index],court+' preview cache')
  }
})

test('the Winterdome camera keeps shot timing beside the player and redraws the live board on rewind',()=>{
  const s=openingFixture(),p=s.players[0]
  s.court='winterdome'
  const g=new Pixels()
  const feet=courtProject(s,p.p)
  const center=courtPoint(s,{x:264,y:300})
  assert.ok(Math.abs(center.x-278)<1&&center.y===321)
  assert.deepEqual(courtProject({court:'mice'},p.p),projectWorld(p.p))
  assert.equal(Math.abs(meterPosition(s,p.id).x-Math.round(feet.x)),32)
  const board=()=>{
    renderPixels(g,s,options)
    return crc32(new Uint8Array(g.a.buffer,g.w*107*4,g.w*23*4))
  }
  const initial=board()
  s.score[0]++
  const basket=board()
  assert.notEqual(basket,initial)
  s.clock-=120
  assert.notEqual(board(),basket)
  s.score[0]--
  s.clock+=120
  assert.equal(board(),initial)
})

test('Winterdome closes in for live play and opens out on whistles without a camera jump on skip',()=>{
  const s=openingFixture()
  s.court='winterdome'
  const wide=courtScale(s)
  assert.ok(wide<.75)
  s.phase='play'
  s.tick=54
  const midway=courtScale(s)
  assert.ok(midway>wide&&midway<1)
  s.tick=139
  assert.equal(courtScale(s),1)
  s.events.push({kind:'score',team:0,text:'Goal',tick:139})
  s.phase='stoppage'
  s.tick=193;s.stopped=54
  assert.equal(courtScale(s),midway)
  const short=structuredClone(s)
  short.phase='inbound';short.stopped=0
  short.events.push({kind:'restart',tick:193,text:'INBOUND'})
  assert.equal(courtScale(short),midway)
  s.tick=251;s.stopped=112
  assert.equal(courtScale(s),wide)
  s.phase='inbound';s.stopped=0
  s.events.push({kind:'restart',tick:251,text:'INBOUND'})
  assert.equal(courtScale(s),wide)
  s.tick+=110
  assert.equal(courtScale(s),1)
})

test('moving scenery stays outside the dome on all courts, even during celebrations',()=>{
  const animations:Record<typeof courtIds[number],(g:Pixels,tick:number,cheer:number)=>void>={
    mice:(g,t)=>animateBackyard(g,'mice',t),bdt:(g,t)=>animateBackyard(g,'bdt',t),
    cutters:(g,t)=>animateBackyard(g,'cutters',t),river:animateRiver,sewer:animateSewer,
    mill:animateMill,christmas:animateChristmas,vatos:patioFence,
    titans:animateTitans,graveyard:animateGraveyard,alley:animateAlley,
    sharks:animateSharks,farm:animateFarm,junkyard:animateJunkyard,school:animateSchool,hills:animateHills,winterdome:animateWinterdome}
  const g=new Pixels()
  for(const [key,animate] of Object.entries(animations)){
    previewPixels(g,key as keyof typeof animations,0)
    const original=g.copy()
    for(let i=0;i<60;i++){
      const tick=i*193
      animate(g,tick,i%3*.5)
      for(let y=0;y<=188;y++){
        // The left edge slopes outward from the upper shoulder to the foot.
        const x=y<72?380:y<115?373:361
        const start=y*g.w+x, end=(y+1)*g.w
        assert.deepEqual(g.a.subarray(start,end),original.a.subarray(start,end),
          key+' scenery near the dome, row '+y+' at tick '+tick)
      }
      g.a.set(original.a)
    }
  }
})

test('Pine Hollow mist drifts in the valley and stays clear of the playing surface',()=>{
  const g=new Pixels()
  previewPixels(g,'hills',0)
  const start=g.copy()
  previewPixels(g,'hills',240)
  // Leave the dome's moving tassels out of the comparison.
  const drift=g.a.some((color,index)=>{
    const x=index%g.w,y=Math.floor(index/g.w)
    return x>100&&x<250&&y>=100&&y<160&&color!==start.a[index]
  })
  assert.ok(drift)
  assert.deepEqual(g.a.subarray(160*g.w),start.a.subarray(160*g.w))
  previewPixels(g,'hills',0)
  assert.equal(hash(g),hash(start))
})

test('Summit birds fly at two heights without crossing the cabin sign or equipment',()=>{
  const g=new Pixels()
  const region=(x:number,y:number,w:number,h:number)=>{
    let pixels=0
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(g.a[j*g.w+i])pixels++
    return pixels
  }
  for(let tick=0;tick<1440;tick+=12){
    g.a.fill(0)
    summitBirds(g,tick)
    if(tick===0||tick===72){
      assert.ok(region(62,46,110,31)>30,'high flock')
      assert.ok(region(178,108,112,62)>150,'low eagle')
    }
    assert.equal(region(15,114,110,20),0,'cabin sign')
    assert.equal(region(372,0,268,190),0,'dome')
    assert.equal(region(0,190,640,290),0,'court')
  }
})

test('the Summit spectator raises his drink and restores his pose when rewinding',()=>{
  const g=new Pixels()
  const pose=(tick:number)=>{
    g.a.fill(0)
    summitFan(g,tick)
    let ySum=0,count=0
    for(let y=208;y<271;y++)for(let x=565;x<635;x++){
      const pixel=g.a[y*g.w+x],red=pixel&255,green=pixel>>8&255,blue=pixel>>16&255
      if(green>red+40&&green>blue+40){count++;ySum+=y}
    }
    assert.ok(count>12,'the green can should be visible')
    return {y:ySum/count,hash:hash(g)}
  }
  const drinking=pose(45)
  assert.ok(pose(350).y>drinking.y+14,'can returns to chest height')
  assert.deepEqual(pose(45),drinking)
})

test('the same timed rally and recorded three play identically at every court',()=>{
  const g=new Pixels()
  const games=courtIds.map(court=>{
    const game=featuredGame(), tape=new Replay()
    game.setup.court=court
    for(let t=1;t<=500 && game.ref.phase!=='stoppage';t++){
      stepGame(game,featuredKeys(t,false))
      tape.record(game)
    }
    assert.deepEqual(game.ref.score,[3,0])
    assert.ok(tape.last.length>0 && tape.last.every(frame=>frame.court===court))
    const s=tape.last.at(-1)!
    renderPixels(g,s,options)
    const result=hash(g)
    renderPixels(g,openingFixture(),options)
    renderPixels(g,s,{...options,replay:true})
    assert.equal(hash(g),result)
    return {ball:game.ball,events:game.ref.events,stats:game.ref.stats,rng:game.rng}
  })
  for(const game of games)assert.deepEqual(game,games[0])
})

// Read only the animated feature. General crowd reactions and player poses
// elsewhere on the court should never count as evidence for these effects.
for(const [court,feature,x,y,w,h] of [
  ['sewer','gators',0,150,104,40],
  ['christmas','festoon lights',454,414,186,40],
  ['river','floating fans',0,56,310,100],
  ['mill','suspension chains',0,52,38,220],
  ['vatos','shaking fence',527,266,79,91],
  ['titans','campfire embers',27,170,50,71],
  ['graveyard','moonlit bats',120,25,250,85],
  ['alley','bowling pins',16,72,290,72],
  ['sharks','bubble jets',12,55,332,94],
  ['farm','tractor',5,130,87,95],
  ['junkyard','magnetic crane',160,55,118,90],
  ['school','swings',249,72,62,49],
  ['hills','birds',108,70,150,66],
  ['winterdome','front row',0,390,129,90],
] as const){
  test(court+' '+feature+' react to all goals and settle',()=>{
    const g=new Pixels(),s=openingFixture()
    s.court=court
    s.tick=300
    const crop=(age:number,value:number)=>{
      s.events=value?[{kind:'score',tick:s.tick-age,value,text:'Goal'}]:[]
      renderPixels(g,s,options)
      return Array.from({length:h},(_,j)=>
        crc32(new Uint8Array(g.a.buffer,(g.w*(y+j)+x)*4,w*4)))
    }
    const idle=crop(0,0),cheer=crop(36,3)
    assert.notDeepEqual(cheer,idle)
    for(const value of [1,2])assert.notDeepEqual(crop(36,value),idle)
    assert.deepEqual(crop(180,3),idle)
    assert.deepEqual(crop(-1,3),idle)
  })
}
