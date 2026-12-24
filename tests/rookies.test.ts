import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appearance } from '../src/art/appearance.ts'
import { playerAt,teams } from '../src/fixture.ts'
import { createGame } from '../src/game/flow.ts'
import { snapshot } from '../src/game/model.ts'
import { bioSpecialty,specialty } from '../src/game/specialties.ts'
import { overall,ROSTER } from '../src/preset.ts'
import type { Bio } from '../src/preset.ts'
import { generateRookies,rookieProfile,rookieRange,validRookie } from '../src/rookies.ts'

test('generated skills cover both endpoints of each draft range, including 100 OVR',()=>{
  const limits=[[30,70],[40,75],[50,80],[55,85],[60,90],[65,95],[65,96],[65,97],[65,98],[70,100]]
  for(const [i,range] of limits.entries()){
    assert.deepEqual(rookieRange(i+1),range)
    const row=generateRookies(i+1,512,1995,new Set())
    assert.ok(row.every(validRookie))
    const ovr=row.map(overall)
    assert.deepEqual([Math.min(...ovr),Math.max(...ovr)],range)
  }
  assert.deepEqual(rookieRange(11),[70,100])
  assert.deepEqual(rookieRange(100),[70,100])
})

test('different leagues roll different classes, avoiding old names and duplicates',()=>{
  const used=new Set(['Randy F.','James L.'])
  const first=generateRookies(1,128,2026,used)
  assert.deepEqual(first,generateRookies(1,128,2026,used))
  assert.notDeepEqual(first,generateRookies(1,128,2027,used))
  assert.deepEqual([...used],['Randy F.','James L.'])
  const taken=new Set([...used,...first.map(b=>b[0])])
  const next=generateRookies(2,128,2026,taken)
  assert.equal(new Set([...taken,...next.map(b=>b[0])]).size,258)
  assert.ok(first.every(([name])=>/^[A-Z][a-z]+ [A-Z]\.$/.test(name)))
  assert.ok(new Set(first.map(([name])=>name.split(' ')[0])).size>50)
  assert.ok(new Set(first.map(b=>b[10])).size>=8)
  assert.ok(new Set(first.map(b=>b[11])).size>=8)
  assert.ok(new Set(first.map(b=>rookieProfile(b).look.cut)).size>=12)
  assert.equal(new Set(first.map(bioSpecialty)).size,6)
  assert.deepEqual(generateRookies(2,0,2026,taken),[])
})

test('serialized rookies retain their own look and role across jerseys, matches and replays',()=>{
  const [original,other]=generateRookies(4,2,12,new Set())
  const twin:Bio=[...other]
  twin[0]=original[0]
  const first=playerAt(0,0,0,0,original),second=playerAt(0,0,0,0,twin)
  assert.notDeepEqual(first.rookie,second.rookie)
  const copy:Bio=JSON.parse(JSON.stringify(original))
  copy[1]=copy[1]===99?1:copy[1]+1
  const g=createGame({home:0,away:1,benny:false,rosters:[[ROSTER.mice[0],other],[ROSTER.titans[0],copy]]})
  assert.equal(appearance(first,teams[0]),undefined)
  for(const match of [g,snapshot(g)]){
    const p=match.players[3]
    assert.equal(p.number,copy[1])
    assert.equal(p.ovr,overall(original))
    assert.deepEqual(appearance(p,match.teams[1]),rookieProfile(original).look)
    assert.equal(specialty(p),bioSpecialty(original))
  }
})

test('invalid roster data cannot masquerade as a generated player',()=>{
  const [bio]=generateRookies(1,1,716,new Set())
  assert.ok(validRookie(bio))
  for(const [index,value] of [[0,'Ben Martinsen'],[0,'__proto__'],[1,0],[1,100],[2,11],[5,-1],
    [6,3.14],[8,4],[9,'unlisted'],[10,'invalid'],[11,{}],[12,-1],[12,2**32],[12,null]] as const){
    const row:unknown[]=[...bio]
    row[index]=value
    assert.equal(validRookie(row as Bio),false)
  }
  assert.ok(!validRookie(ROSTER.mice[0]))
})
