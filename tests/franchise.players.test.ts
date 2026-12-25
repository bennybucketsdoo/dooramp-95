import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appearance } from '../src/art/appearance.ts'
import { extraProfiles } from '../src/extras.ts'
import { annualDraft, availablePlayers, clubRoster, draftPlayer, draftUntilTurn, extraPlayers, openingDraft, pickTeam, totalPicks, validFranchise } from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { specialty } from '../src/game/specialties.ts'
import { FREDDIE, overall, ROSTER } from '../src/preset.ts'
import { legacyDraft, openingDraftWith } from './draftFixtures.ts'

const spens=new Map([['Daniel Spens',77],['Mike Spens',46],['Patrick Spens',66],['Clark Spens',72]])
const nineExtras=new Map([
  ...spens,['Jordan Nelson',91],['Matt Shannon',85],['Dan Butcher',76],['Greg McKenzie',72],['Jacob Anderegg',82],
])
const thirteenExtras=new Map([
  ...nineExtras,['Spenny Schmidt',83],['Mason Pay',56],['Max Mitchell',90],['Daniel McCullough',66],
])
const twentyOneExtras=new Map([
  ...thirteenExtras,['Creighton Wong',42],['Joe Doubek',38],['Wise Wolfenson Williams',40],['Dave Spencer',28],
  ['Old Man Jones',22],['Johnny Silver',38],['Coonskin Gallahan',32],['Oliver Split',31],
])
const twentyTwoExtras=new Map([...twentyOneExtras,['Casey Watson',72]])
const thirtyTwoExtras=new Map([
  ...twentyTwoExtras,['Pete Monclair',71],['Sam Smith',66],['Tommy Lichstein',60],['Chase Clover',78],
  ['Jett Clover',61],['Cole Mullberry',63],['Axel Buckett',62],['Winston Mattews',80],['Mikey Wilson',74],['Uncle Jerry',25],
])
const ratings=new Map([...thirtyTwoExtras,['Evan Kuhnke',15]])

test('each extra has the requested OVR and appears once in the six-year intake, outside Quick Game',()=>{
  let current=openingDraft(2026)
  const introductions=new Map<string,number>()
  let returning=new Set<string>()
  for(let year=1;year<=6;year++){
    for(const name of current.pool){
      if(!returning.has(name))introductions.set(name,(introductions.get(name)??0)+1)
    }
    draftUntilTurn(current,-1,2025+year)
    returning=new Set(availablePlayers(current).map(([name])=>name))
    if(year<6)current=annualDraft(current,{year,champion:current.order[0],rank:1,wins:25,losses:5},current.order)
  }
  assert.equal(extraPlayers.length,ratings.size)
  for(const [name,ovr] of ratings){
    assert.deepEqual(extraPlayers.filter(b=>b[0]===name).map(overall),[ovr],name)
    assert.ok(!Object.values(ROSTER).flat().some(b=>b[0]===name))
    assert.equal(introductions.get(name),1,name)
  }
})

test('Casey Watson returns with his original jersey, signature, look and specialty',()=>{
  const {bio,look}=extraProfiles.get('Casey Watson')!
  assert.equal(bio[1],17)
  assert.equal(bio[9],'glide')
  assert.equal(look.cut,'flow')
  assert.deepEqual(bio.slice(10),['#ffdac2','#f3cf75'])
  assert.equal(specialty({name:bio[0]}),'playmaker')
})

test('Mikey Wilson has the requested skills, short build and ginger hair',()=>{
  const {bio,look}=extraProfiles.get('Mikey Wilson')!
  assert.deepEqual(bio.slice(2,9),[10,8,7,8,4,10,3])
  assert.equal(look.build,'small')
  assert.equal(bio[11],'#e4551c')
})

test('Evan Kuhnke wears number 15 in Extras and on his first club',()=>{
  const name='Evan Kuhnke',f=openingDraftWith(name),team=pickTeam(f)
  assert.equal(extraProfiles.get(name)!.bio[1],15)
  draftPlayer(f,name)
  assert.deepEqual(clubRoster(f,team)[1].slice(0,2),[name,15])
})

test('the current ratings reorder the undrafted players on a saved board without changing past picks',()=>{
  const saved=legacyDraft()
  saved.pool=['Matt Shannon','Jordan Nelson','Greg McKenzie','Dan Butcher','Jacob Anderegg']
  draftPlayer(saved,'Jordan Nelson')
  const before=structuredClone(saved)
  assert.deepEqual(availablePlayers(saved).map(b=>[b[0],overall(b)]),[
    ['Matt Shannon',85],['Jacob Anderegg',82],['Dan Butcher',76],['Greg McKenzie',72],
  ])
  assert.deepEqual(saved,before)
})

test('older draft pools retain past picks and gradually introduce any missing extras',()=>{
  const savedClasses=[
    [new Map<string,number>(),null],[spens,'Daniel Spens'],[nineExtras,'Matt Shannon'],[thirteenExtras,'Max Mitchell'],
    [twentyOneExtras,'Creighton Wong'],[twentyTwoExtras,'Casey Watson'],[thirtyTwoExtras,'Mikey Wilson'],[ratings,'Evan Kuhnke'],
  ] as const
  for(const [included,pick] of savedClasses){
    const old=legacyDraft()
    old.pool=old.pool.filter(name=>!extraProfiles.has(name)||included.has(name))
    if(pick)draftPlayer(old,pick)
    const team=pickTeam(old)
    assert.ok(validFranchise(old,team,old.order.length))
    for(const name of ratings.keys()){
      if(!included.has(name))assert.throws(()=>draftPlayer(old,name),/unavailable/)
    }
    draftUntilTurn(old,-1,2026)
    const unseen=new Set([...ratings.keys()].filter(name=>!included.has(name)))
    let previous=old
    for(let year=1;year<8;year++){
      const next=annualDraft(previous,{year,champion:team,rank:1,wins:25,losses:5},old.order)
      if(year===1&&pick)assert.deepEqual(next.members[old.order[0]].slice(0,2),[FREDDIE,pick])
      const taken=new Set([...previous.members.flat(),...previous.released])
      const remaining=[...(previous.development?.waiting??[]),...previous.pool.filter(name=>!taken.has(name))]
      const waiting=next.development?.waiting??[],all=[...next.pool,...waiting]
      assert.equal(next.pool.length,totalPicks(next))
      assert.equal(new Set(all).size,all.length)
      assert.ok(remaining.every(name=>all.includes(name)))
      assert.ok(!all.some(name=>taken.has(name)))
      assert.ok(waiting.every(name=>remaining.includes(name)))
      if(year===1)assert.equal(next.pool.filter(name=>unseen.has(name)).length,Math.min(20,unseen.size))
      for(const name of next.pool)unseen.delete(name)
      draftUntilTurn(next,-1,2026+year)
      assert.ok(validFranchise(next,team,old.order.length))
      previous=next
      if(!unseen.size&&!waiting.length)break
    }
    assert.equal(unseen.size,0)
    assert.equal(previous.development?.waiting?.length??0,0)
  }
})

test('a 100-player Alpha 3 board keeps all named players and gains generated players when the pool runs low',()=>{
  const first=legacyDraft()
  const rosterNoncaptains=67,openingPoolSize=rosterNoncaptains+ratings.size
  assert.equal(first.pool.length,openingPoolSize)
  assert.equal(new Set(first.pool).size,first.pool.length)
  draftUntilTurn(first,-1,2026)
  const second=annualDraft(first,{year:1,champion:first.order[0],rank:1,wins:25,losses:5},first.order)
  const remainingFirst=availablePlayers(first).map(([name])=>name)
  assert.equal(remainingFirst.length,52)
  assert.deepEqual(second.pool,remainingFirst.slice(0,32))
  assert.deepEqual(second.development?.waiting,remainingFirst.slice(32))
  draftUntilTurn(second,-1,2027)
  assert.equal(first.picks.length,48)
  assert.equal(second.picks.length,32)
  const picks=[...first.picks,...second.picks]
  assert.ok(!picks.includes(null))
  assert.equal(new Set(picks).size,picks.length)
  assert.deepEqual(new Set(second.members.flat()),new Set([...picks,FREDDIE]))
  assert.ok(second.order.every(id=>clubRoster(second,id).length===(id===second.order[0]?7:6)))
  assert.ok(validFranchise(second,second.order[0],second.order.length))

  const third=annualDraft(second,{year:2,champion:second.order[0],rank:1,wins:24,losses:6},second.order)
  const remaining=first.pool.filter(name=>!picks.includes(name))
  assert.equal(remaining.length,openingPoolSize-picks.length)
  assert.deepEqual(new Set(third.pool.filter(name=>first.pool.includes(name))),new Set(remaining))
  assert.equal(third.pool.length,totalPicks(third))
  assert.equal(third.pool.filter(name=>!first.pool.includes(name)).length,12)
  assert.equal(third.development?.waiting?.length??0,0)
  draftUntilTurn(third,-1,2028)
  assert.equal(third.picks.length,totalPicks(third))
  // The club with Freddie can already be full on its last turn.
  const untaken=third.pool.filter(name=>!third.picks.includes(name))
  assert.equal(untaken.length,third.picks.filter(n=>n===null).length)
  const all=[...picks,...third.picks.filter(n=>n!==null),...untaken]
  assert.equal(new Set(all).size,all.length)
  assert.ok(first.pool.every(name=>all.includes(name)))
  assert.ok(validFranchise(third,third.order[0],third.order.length))
})

test('a full year of passes puts earlier overflow ahead of newly undrafted players after reload',()=>{
  const first=legacyDraft(),team=first.order[0]
  const record={champion:team,rank:1,wins:25,losses:5}
  draftUntilTurn(first,-1,2026)
  const second=annualDraft(first,{...record,year:1},first.order)
  const waiting=second.development!.waiting!
  assert.equal(waiting.length,20)
  for(let i=0;i<totalPicks(second);i++)draftPlayer(second,null)
  const saved:typeof second=JSON.parse(JSON.stringify(second))
  assert.ok(validFranchise(saved,team,first.order.length))
  const third=annualDraft(saved,{...record,year:2},first.order)
  assert.deepEqual(new Set(third.pool),new Set([...waiting,...second.pool.slice(0,12)]))
  assert.deepEqual(third.development?.waiting,second.pool.slice(12))
  draftUntilTurn(third,-1,2028)
  const fourth=annualDraft(third,{...record,year:3},first.order)
  assert.equal(fourth.pool.length,32)
  assert.ok(second.pool.slice(12).every(name=>fourth.pool.includes(name)))
  assert.equal(fourth.development?.waiting?.length??0,0)
  assert.ok(validFranchise(fourth,team,first.order.length))
  for(const invalid of [saved.pool[0],saved.members[team][0],waiting[0],'Unknown Player']){
    const damaged=structuredClone(saved)
    damaged.development!.waiting!.push(invalid)
    assert.equal(validFranchise(damaged,team,first.order.length),false)
  }
})

test('drafted extras keep their appearance, specialty and ratings across clubs and cannot be picked twice',()=>{
  // Give each player a first-round slot so he starts alongside the captain.
  const pending=[...ratings]
  while(pending.length){
    const f=legacyDraft(),round=pending.splice(0,f.order.length)
    for(const [name] of round){
      draftPlayer(f,name)
      assert.throws(()=>draftPlayer(f,name),/unavailable/)
    }
    draftUntilTurn(f,-1,2026)
    const next=annualDraft(f,{year:1,champion:f.order[0],rank:1,wins:25,losses:5},f.order)
    for(const [i,[name,ovr]] of round.entries()){
      assert.equal(next.members.flat().filter(n=>n===name).length,1,name)
      assert.ok(!next.pool.includes(name))
      const home=f.order[i],away=f.order[(i+1)%f.order.length]
      const g=createGame({home,away,benny:false,rosters:[clubRoster(f,home),clubRoster(f,away)]})
      const p=g.players[1],{bio,look,specialty:role}=extraProfiles.get(name)!
      assert.deepEqual([p.name,p.ovr,specialty(p)],[name,ovr,role])
      assert.deepEqual([p.speed,p.jump,p.shooting,p.popUps,p.defense,p.control,p.stamina],bio.slice(2,9))
      assert.deepEqual(appearance(p,g.teams[0]),{...look,skin:bio[10],hair:bio[11]})
    }
  }
})
