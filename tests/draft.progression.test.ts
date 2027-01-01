import assert from 'node:assert/strict'
import { test } from 'node:test'
import { annualDraft,availablePlayers,draftClass,draftPlayer,draftUntilTurn,openingDraft,
  openingOrder,pickTeam,playerBio,validFranchise } from '../src/franchise.ts'
import type { Franchise } from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { FREDDIE, LEGACY_GOLD, overall } from '../src/preset.ts'
import type { Bio } from '../src/preset.ts'
import { rookieProfile } from '../src/rookies.ts'
import { advance,createFranchise,nextGame,validSeason } from '../src/season.ts'
import { SeasonBook,slotKey } from '../src/seasonSaves.ts'
import { defaults } from '../src/ui/settings.ts'

const catalog=new Set(draftClass.map(([name])=>name))
const firstClub=openingOrder()[0]
function following(f:Franchise){
  const year={year:f.year,champion:f.order[0],rank:1,wins:22,losses:8}
  return annualDraft(f,year,f.order.slice().reverse())
}
function memory(){
  const files=new Map<string,string>()
  return {getItem:(key:string)=>files.get(key)??null,setItem:(key:string,data:string)=>{files.set(key,data)}}
}

test('eleven CPU drafts debut all 100 names in six waves and fill each remaining spot at that year’s OVR',()=>{
  const debuts=[30,20,15,15,10,10]
  const ranges=[[30,70],[40,75],[50,80],[55,85],[60,90],[65,95],[65,96],[65,97],[65,98],[70,100],[70,100]]
  const introduced=new Set<string>(),drafted=new Set<string>()
  let f=openingDraft(95)
  assert.equal(catalog.size,100)
  for(const [index,[min,max]] of ranges.entries()){
    const year=index+1,size=year===1?48:32,expected=debuts[index]??0
    assert.equal(f.year,year)
    assert.ok(validFranchise(f,pickTeam(f),16))
    assert.equal(f.pool.length,size)
    assert.equal(new Set(f.pool).size,size)
    assert.ok(!f.pool.some(name=>drafted.has(name)))
    const fresh=f.pool.filter(name=>!introduced.has(name))
    const generated=fresh.filter(name=>!catalog.has(name))
    assert.equal(fresh.length-generated.length,expected,'named debuts in Year '+year)
    assert.ok(generated.length>0)
    for(const name of generated){
      const ovr=overall(playerBio(name,f))
      assert.match(name,/^[A-Z][a-z]+ [A-Z]\.$/)
      assert.ok(ovr>=min&&ovr<=max,name+' arrived at '+ovr+' OVR in Year '+year)
    }
    for(const name of fresh)introduced.add(name)
    draftUntilTurn(f,-1,year)
    assert.equal(f.phase,'season')
    assert.equal(f.picks.length,size)
    assert.ok(validFranchise(f,firstClub,16))
    for(const name of f.picks)if(name!==null){
      assert.ok(!drafted.has(name))
      drafted.add(name)
    }
    const known=[...f.members.flat(),...Object.values(f.promotions??{}),...f.released]
    assert.equal(known.filter(n=>n===FREDDIE).length,Number(year>1))
    assert.deepEqual(new Set(known.filter(n=>n!==FREDDIE)),drafted)
    if(year<ranges.length)f=following(JSON.parse(JSON.stringify(f)))
  }
  assert.deepEqual(new Set([...introduced].filter(n=>catalog.has(n))),catalog)
})

test('fresh leagues shuffle named debuts and generated bios while reloading reproduces CPU choices and the next class',()=>{
  const f=openingDraft(1995),other=openingDraft(1996)
  assert.deepEqual(f,openingDraft(1995))
  const named=(draft:Franchise)=>new Set(draft.pool.filter(n=>catalog.has(n)))
  assert.notDeepEqual(named(f),named(other))
  assert.notDeepEqual(f.development!.rookies,other.development!.rookies)
  draftPlayer(f,f.pool[0])
  const resumed:Franchise=JSON.parse(JSON.stringify(f))
  for(const draft of [f,resumed])draftUntilTurn(draft,-1,1995)
  assert.deepEqual(resumed.picks,f.picks)
  assert.deepEqual(following(resumed),following(f))
})

test('passes preserve both named players and undrafted rookies below next year’s OVR floor',()=>{
  const f=openingDraft(1995)
  const rookie=availablePlayers(f).find(b=>!catalog.has(b[0])&&overall(b)<40)!
  const named=f.pool.find(name=>catalog.has(name))!
  const carry=[rookie[0],named]
  for(const name of f.pool)draftPlayer(f,carry.includes(name)?null:name)
  assert.deepEqual(new Set(availablePlayers(f).map(b=>b[0])),new Set(carry))
  const next=following(JSON.parse(JSON.stringify(f)))
  assert.equal(next.pool.length,32)
  for(const name of carry){
    assert.equal(next.pool.filter(n=>n===name).length,1)
    assert.deepEqual(playerBio(name,next),playerBio(name,f))
  }
  const fresh=next.pool.filter(n=>!carry.includes(n))
  assert.equal(fresh.filter(n=>catalog.has(n)).length,20)
  assert.equal(fresh.filter(n=>!catalog.has(n)).length,10)
})

test('Bret Gold keeps his draft pick, roster spot, injury and career in existing slots',()=>{
  const disk=memory(),book=new SeasonBook(disk),name='Bret Gold'
  const reopen=()=>{
    const key=slotKey(0)
    disk.setItem(key,disk.getItem(key)!.replaceAll(name,LEGACY_GOLD))
    assert.deepEqual(new SeasonBook(disk).current,book.current)
  }
  book.start(createFranchise(firstClub,1,30,'pro'))
  book.pick(name)
  reopen()
  while(book.current!.franchise!.phase==='draft')book.pick(null)
  let s=advance(book.current!,[1,0],undefined,{playedInjuries:[{team:firstClub,name,kind:'sore ankle',games:0}]})
  assert.ok(s.injuries?.some(i=>i.name===name))
  book.start(s)
  reopen()
  while(nextGame(s))s=advance(s,[1,0])
  book.start(s)
  book.startNextYear()
  assert.equal(book.current!.franchise!.careers?.[name].year,2)
  reopen()
})

test('a corrupt generated player invalidates just its own save slot',()=>{
  const disk=memory(),book=new SeasonBook(disk)
  for(const slot of [0,1]){
    book.slot=slot
    book.start(createFranchise(firstClub,1995+slot,30,'pro'))
  }
  const good=disk.getItem(slotKey(0))!
  const corruptions:((r:Record<string,Bio>,name:string)=>void)[]=[
    (r,n)=>{delete r[n]},(r,n)=>{r[n][0]='Other Q.'},(r,n)=>{r[n][5]=11},
    (r,n)=>{r[n][10]='invalid'},(r,n)=>{r[n][12]=-1},
  ]
  for(const corrupt of corruptions){
    const file=JSON.parse(good),r=file.season.franchise.development.rookies
    corrupt(r,Object.keys(r)[0])
    assert.equal(validSeason(file.season),false)
    disk.setItem(slotKey(0),JSON.stringify(file))
    const reopened=new SeasonBook(disk)
    assert.equal(reopened.slots[0],null)
    assert.deepEqual(reopened.slots[1],book.slots[1])
  }
})

test('two saves can draft the same generated display name with independent abilities, portraits and roles',()=>{
  // Find a natural collision without depending on the order of the first-name list.
  const seen=new Map<string,number>()
  let shared:string|undefined,seed=0
  while(!shared&&seed<50){
    const f=openingDraft(++seed)
    for(const name of Object.keys(f.development!.rookies)){
      if(seen.has(name)){shared=name;break}
      seen.set(name,seed)
    }
  }
  assert.ok(shared)
  const disk=memory(),book=new SeasonBook(disk),original:Bio[]=[]
  for(const [slot,key] of [seen.get(shared)!,seed].entries()){
    const s=createFranchise(firstClub,key,30,'pro')
    original.push(structuredClone(playerBio(shared,s.franchise)))
    book.slot=slot
    book.start(s)
    book.pick(shared)
    for(let n=0;n<2;n++)book.pick(availablePlayers(book.current!.franchise!)[0][0])
  }
  assert.notDeepEqual(original[0].slice(2,9),original[1].slice(2,9))
  assert.notDeepEqual(rookieProfile(original[0]),rookieProfile(original[1]))
  const loaded=new SeasonBook(disk)
  for(const slot of [1,0,1]){
    loaded.slot=slot
    assert.deepEqual(playerBio(shared,loaded.current!.franchise),original[slot])
    loaded.prepare(defaults())
    const player=createGame(loaded.setup()).players[1]
    assert.equal(player.name,shared)
    assert.equal(player.ovr,overall(original[slot]))
    assert.deepEqual(player.rookie,rookieProfile(original[slot]))
  }
})
