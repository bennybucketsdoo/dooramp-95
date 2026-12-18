import assert from 'node:assert/strict'
import {test} from 'node:test'
import {appearance} from '../src/art/appearance.ts'
import {details} from '../src/art/headwear.ts'
import {Pixels,c,tones} from '../src/art/pixels.ts'
import {drawPlayer} from '../src/art/players.ts'
import {chevron} from '../src/art/play.ts'
import {rig} from '../src/art/rig.ts'
import {projectWorld} from '../src/art/projection.ts'
import {ballAt,openingFixture,playerAt,teams} from '../src/fixture.ts'
import {matchup,roster} from '../src/game/roster.ts'
import {ROSTER} from '../src/preset.ts'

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
      for(const team of teams.slice(1))assert.equal(appearance(p,team),undefined)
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
