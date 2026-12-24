import assert from 'node:assert/strict'
import {test} from 'node:test'
import {appearance} from '../src/art/appearance.ts'
import type {Look} from '../src/art/appearance.ts'
import {drawBench} from '../src/art/bench.ts'
import {details} from '../src/art/headwear.ts'
import {Pixels,c,tones} from '../src/art/pixels.ts'
import {drawPlayer} from '../src/art/players.ts'
import {chevron} from '../src/art/play.ts'
import {between,rig} from '../src/art/rig.ts'
import {projectWorld} from '../src/art/projection.ts'
import {ballAt,openingFixture,playerAt,teams} from '../src/fixture.ts'
import {playerBio} from '../src/franchise.ts'
import {createGame} from '../src/game/flow.ts'
import {snapshot} from '../src/game/model.ts'
import {matchup,roster} from '../src/game/roster.ts'
import {proportions} from '../src/art/proportions.ts'
import {vec} from '../src/shared.ts'
import type {Contact} from '../src/shared.ts'
import {COURT,ROSTER} from '../src/preset.ts'

test('2026 looks follow players through a new starting pair, team rename and both sides',()=>{
  const clubs=matchup(0,0,['Renamed'])
  const players=roster(clubs,false,[[4,3],[2,1]])
  const cuts=['tousled','short','crop','fringe','swept']
  for(const [i,[name]] of ROSTER.mice.entries()){
    const both=players.filter(p=>p.name===name)
    assert.equal(both.length,2)
    for(const p of both){
      assert.equal(appearance(p,clubs[p.team])?.cut,cuts[i])
      assert.equal(appearance(p,clubs[p.team])?.hat,p.number===95?'propeller':undefined)
      assert.equal(appearance(p,clubs[p.team])?.glasses,p.number===95?'wire':p.number===24?'dark':undefined)
      for(const team of teams.slice(1)){
        const returning=ROSTER[team.logo].some(([name])=>name===p.name)
        assert.equal(appearance(p,team),returning?appearance(p,clubs[p.team]):undefined)
      }
    }
  }
})

test('the propeller follows replay time and clears the airborne player marker',()=>{
  const s=openingFixture(),ben=s.players[1]
  const look=appearance(ben,s.teams[0])!
  const frame=(tick:number)=>{
    const pixels=new Map<string,number>()
    details((x,y,color)=>pixels.set(x+','+y,color),look,tones(c(look.hair)),0,tick)
    return pixels
  }
  const start=frame(0)
  assert.notDeepEqual(frame(12),start)
  assert.deepEqual(frame(48),start)
  assert.deepEqual(frame(0),start)
  s.controlled[0]=ben.id
  ben.grounded=false;ben.p.z=1
  const pixels=new Pixels()
  chevron(pixels,s,ben,{x:100,y:200})
  assert.ok(pixels.a.some(Boolean))
  assert.ok(!pixels.a.subarray((200-18)*pixels.w).some(Boolean))
})

test('all five looks keep the exact same head position and body silhouette at every angle',()=>{
  const ball=ballAt(8,8,0),original={...teams[0],logo:teams[1].logo}
  for(const bio of ROSTER.mice)for(let i=0;i<8;i++){
    const p=playerAt(0,0,0,0,bio)
    p.face={x:Math.cos(i*Math.PI/4),y:Math.sin(i*Math.PI/4)}
    const before=structuredClone(p)
    const a=new Pixels(),b=new Pixels()
    const head=drawPlayer(a,p,teams[0],36,ball)
    assert.deepEqual(head,drawPlayer(b,p,original,36,ball))
    const pose=rig(p,36,ball)
    assert.equal(head.y,projectWorld(p.p).y+pose.project(pose.head).y)
    assert.deepEqual(p,before)
    const offset=Math.ceil(head.y+10)*a.w
    for(let k=offset;k<Math.floor(head.y+104)*a.w;k++){
      if(Boolean(a.a[k])!==Boolean(b.a[k]))assert.fail(p.name+' changed shape below the head')
    }
  }
})

test('every roster uses the shared player looks and five size overrides',()=>{
  const sizes=new Map([['Orion Anderegg','small'],['Owen Simmons','small'],
    ['Zachary Armijo','heavy'],['Tyler Herd','heavy'],['Cooper Armijo','extraHeavy']])
  const seen=new Map<string,ReturnType<typeof appearance>>()
  for(const team of teams)for(const [name] of ROSTER[team.logo]){
    const look=appearance({name},team)
    assert.ok(look,name)
    if(seen.has(name))assert.equal(look,seen.get(name),name)
    assert.equal(look.build,sizes.get(name),name)
    seen.set(name,look)
  }
  assert.equal(seen.size,80)
  assert.ok(seen.has('Owen Buckwalter'))
  for(const name of sizes.keys())assert.ok(seen.has(name))
})

test('the new cuts, beards and accessories stay with the chosen starter on either side',()=>{
  const index=(logo:string)=>teams.findIndex(team=>team.logo===logo)
  const sides=matchup(index('scooters'),index('kruck'),['Home','Away'])
  const players=roster(sides,false,[[5,1],[1,3]])
  const byName=(name:string)=>{
    const p=players.find(p=>p.name===name)!
    return appearance(p,sides[p.team])!
  }
  const brett=byName('Brett Gold'),john=byName('John Spuns'),creighton=byName('Creighton Strong')
  assert.equal(brett.hat,'cap')
  assert.equal(brett.glasses,'black')
  assert.equal(brett.beard,'stubble')
  assert.equal(john.cut,'flow')
  assert.equal(creighton.hat,'durag')
  assert.equal(byName('Tim Spens').beard,'full')
  assert.equal(byName('Tim Daley').cut,'bald')
  assert.equal(byName('Tim Daley').glasses,'wire')
  assert.equal(byName('John Spens').cut,'receding')
  assert.equal(byName('Joey Anderson').cut,'swept')
  const tyler=byName('Tyler Herd')
  assert.equal(tyler.cut,'slick')
  assert.equal(tyler.beard,'full')
  assert.equal(tyler.build,appearance({name:'Zachary Armijo'},{logo:'bdt'})?.build)
  assert.equal(tyler,appearance({name:'Tyler Herd'},{logo:'mice',draftedNames:['Tyler Herd']}))
  assert.equal(byName('David Anderegg'),appearance({name:'David Anderegg'},{logo:'bdt'}))

  const frame=(look:Look,dir:number,tick=0)=>{
    const pixels=new Map<string,number>()
    details((x,y,color)=>pixels.set(x+','+y,color),look,tones(c(look.hair)),dir,tick)
    return pixels
  }
  for(const look of [brett,creighton])for(let dir=0;dir<=4;dir++){
    assert.notDeepEqual(frame(look,dir),frame({...look,hat:undefined},dir))
    assert.deepEqual(frame(look,dir),frame(look,dir,12))
  }
  const ends=(look:Look,dir:number)=>Math.max(...[...frame(look,dir).keys()].map(k=>Number(k.split(',')[1])))
  for(let dir=0;dir<=4;dir++)assert.ok(ends(john,dir)>ends({...john,cut:'long'},dir))
})

test('Mickey’s mask hides reactions and hair in every view, including his bench portrait',()=>{
  const home=teams.findIndex(t=>t.logo==='kruck')
  const s=snapshot(createGame({home,away:1}))
  const team=s.teams[0],p=s.players.find(p=>p.name==='Mickey Houston')!
  const look=appearance(p,team)!
  assert.equal(look.mask,true)
  const bench=new Pixels()
  drawBench(bench,s,'junkyard')
  assert.ok(bench.a.includes(c('ffcf56')))
  for(let dir=0;dir<=4;dir++){
    const portrait=(react:boolean)=>{
      const pixels=new Map<string,number>()
      details((x,y,color)=>pixels.set(x+','+y,color),look,tones(c(react?'ff00ff':'00ff00')),dir,120,
        {player:p,mirrored:false,expression:react?{reaction:{kind:'miss',tick:110}}:undefined})
      return pixels
    }
    const normal=portrait(false)
    assert.ok(normal.size>=145)
    assert.deepEqual(normal,portrait(true))
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,g=new Pixels()
    const face={x:COURT.sin*Math.cos(a)+COURT.cos*Math.sin(a),y:-COURT.cos*Math.cos(a)+COURT.sin*Math.sin(a)}
    drawPlayer(g,{...p,p:vec(),face,active:true},team,30,ballAt(9,9,0))
    assert.equal(g.a.includes(c('ffd95e')),Math.min(i,8-i)<=2)
  }
})

test('the drafted wolfman turns with the play and Jones keeps both hands stained on court and on the bench',()=>{
  const wolf=playerBio('Wise Wolfenson Williams'),jones=playerBio('Old Man Jones')
  const home=[ROSTER.mice[0],ROSTER.mice[1],wolf,jones]
  const s=snapshot(createGame({home:0,away:1,benny:false,rosters:[home,ROSTER.titans]}))
  const team=s.teams[0],bench=new Pixels()
  drawBench(bench,s,'original')
  assert.ok(bench.a.includes(c('ffd04e')))
  assert.ok(bench.a.includes(c('bf1122')))
  const ball=ballAt(9,9,0)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,p=playerAt(0,0,0,0,wolf),g=new Pixels()
    p.face={x:COURT.sin*Math.cos(a)+COURT.cos*Math.sin(a),y:-COURT.cos*Math.cos(a)+COURT.sin*Math.sin(a)}
    drawPlayer(g,p,team,64,ball)
    assert.equal(g.a.includes(c('ffd04e')),Math.min(i,8-i)<=2)
  }
  const p=playerAt(0,0,0,0,jones),g=new Pixels()
  p.face={x:COURT.sin,y:-COURT.cos}
  const head=drawPlayer(g,p,team,64,ball)
  const hands=new Set<number>()
  for(const [index,color] of g.a.entries())if(color===c('bf1122')){
    assert.ok(Math.floor(index/g.w)>head.y+10)
    hands.add(Math.sign(index%g.w-head.x))
  }
  assert.deepEqual(hands,new Set([-1,1]))
})

test('the two shorter players stand lower while both wider builds retain their height',()=>{
  const ball=ballAt(8,8,0)
  const area=(g:Pixels)=>g.a.reduce((count,pixel)=>count+Number(!!pixel),0)
  const ratios=new Map<string,number>()
  for(const team of teams)for(const bio of ROSTER[team.logo]){
    const p=playerAt(0,0,0,0,bio)
    const build=appearance(p,team)?.build
    if(!build)continue
    p.face={x:COURT.sin,y:-COURT.cos}
    const before=structuredClone(p)
    const a=new Pixels(),b=new Pixels()
    const head=drawPlayer(a,p,team,36,ball)
    const plain=drawPlayer(b,p,{...team,logo:'vatos'},36,ball)
    const ratio=area(a)/area(b)
    if(build==='small'){
      assert.ok(head.y>plain.y+10,p.name)
      assert.ok(ratio<.85,p.name)
    }else{
      assert.equal(head.y,plain.y,p.name)
      assert.ok(ratio>1.1,p.name)
    }
    ratios.set(build,ratio)
    assert.deepEqual(p,before)
  }
  assert.ok(ratios.get('extraHeavy')!>ratios.get('heavy')!)
})

test('custom builds keep foot placement, catches and headers aligned with the recorded play',()=>{
  for(const size of Object.values(proportions))for(const header of [true,false]){
    const p=playerAt(0,0,0)
    p.pose=header?'header':'catch'
    p.face={x:.6,y:-.8}
    p.poseTicks=header?37:24;p.poseAge=1
    const ball=header?ballAt(.432,-.576,6):ballAt(2.61*.6,-2.61*.8,3.58,p.id)
    const hit:Contact={kind:header?'touch':'catch',part:header?'head':'hands',player:p.id,
      action:header?'header':'steal',tick:100,p:ball.p,before:vec(2,-15,0),after:vec()}
    const pose=rig(p,100,ball,hit,false,undefined,undefined,size)
    const standard=rig(p,100,ball,hit)
    assert.deepEqual(pose.legs.map(l=>l.toe),standard.legs.map(l=>l.toe))
    const root=projectWorld(p.p),target=projectWorld(ball.p)
    const distances=(header?[pose.head]:pose.arms.map(a=>a.palm)).map(point=>{
      const at=pose.project(point)
      return Math.hypot(root.x+at.x-target.x,root.y+at.y-target.y)
    })
    assert.ok(Math.min(...distances)<(header?12.5:9))
  }
})

test('both jersey straps reach the shoulders across every roster and build',()=>{
  const g=new Pixels(),ball=ballAt(8,8,0)
  for(const team of teams){
    const cloth=new Set([...tones(c(team.color)),...tones(c(team.trim))])
    for(const [slot,bio] of ROSTER[team.logo].entries()){
      const p=playerAt(slot,0,0,0,bio)
      const look=appearance(p,team)!
      const size=proportions[look.build??'standard']
      // Long hair covers both straps. Render a second, short-haired version
      // of that uniform so the same test still checks the fabric underneath.
      const under=look.cut==='flow'?new Pixels():g
      const origin=projectWorld(p.p)
      for(const facing of [1,-1])for(const pose of ['idle','block'] as const){
        p.face={x:facing*COURT.sin,y:-facing*COURT.cos}
        p.pose=pose;p.poseAge=8;p.poseTicks=34
        const s=rig(p,72,ball,undefined,false,undefined,undefined,size)
        g.a.fill(0)
        drawPlayer(g,p,team,72,ball)
        if(under!==g){
          under.a.fill(0)
          drawPlayer(under,{...p,name:''},team,72,ball)
        }
        for(const arm of s.arms){
          // Sample the shoulder between the neck and arm, above the chest.
          const point=s.project(between(s.shoulders,arm.shoulder,.55))
          const x=Math.round(origin.x+point.x),y=Math.round(origin.y+point.y)
          let covered=0
          for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
            const at=j*g.w+i
            if(cloth.has(under.a[at])&&g.a[at])covered++
          }
          assert.ok(covered>=5,`${p.name} ${pose} facing ${facing} side ${arm.side} has ${covered} jersey pixels`)
        }
      }
    }
  }
})
