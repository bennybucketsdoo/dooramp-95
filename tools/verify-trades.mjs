// Exercise the packaged game from a reproducible saved draft and season.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium,devices} from 'playwright-core'
import {availablePlayers,draftUntilTurn,openingDraft} from '../src/franchise.ts'
import {advance,createFranchise,validSeason} from '../src/season.ts'
import {slotKey} from '../src/seasonSaves.ts'
import {tradeAssets,tradeReview} from '../src/trades.ts'

const url=pathToFileURL(resolve(process.argv[2]??'Release/Dooramp 95.html')).href
const team=openingDraft().order[0],s=createFranchise(team,1995,30,'pro')
const draft=structuredClone(s)
draftUntilTurn(s.franchise,-1,s.seed)
const start=createFranchise(0,1,30,'pro')
draftUntilTurn(start.franchise,-1,start.seed)
const pending=advance(start),offer=pending.franchise.offer
assert.ok(offer&&validSeason(pending))
const save=season=>JSON.stringify({season,lineup:[0,1],tactic:'balanced'})
const incoming=tradeAssets(s,0),ours=tradeAssets(s,team)
const path='test-results/trades/'
await mkdir(path,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const phone of [false,true]){
    const page=await browser.newPage({...(phone?devices['Pixel 5']:{}),deviceScaleFactor:1,offline:true,
      viewport:phone?{width:844,height:390}:{width:640,height:480}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(6000)
    await page.addInitScript(items=>{
      for(const [key,value] of items)if(!localStorage.getItem(key))localStorage.setItem(key,value)
    },[[slotKey(0),save(s)],[slotKey(1),save(draft)],[slotKey(2),save(pending)]])
    const game=page.locator('#game')
    const screen=name=>page.locator('#game[data-screen="'+name+'"]').waitFor()
    const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    const shot=async name=>{
      await frame()
      const data=await game.evaluate(c=>c.toDataURL().split(',')[1])
      await writeFile(path+(phone?'touch-':'')+name+'.png',Buffer.from(data,'base64'))
    }
    const tap=async(x,y)=>{
      const r=await game.boundingBox()
      await page.touchscreen.tap(r.x+x*r.width/640,r.y+y*r.height/480)
      await frame()
    }
    const key=async(...commands)=>{for(const k of commands)await page.keyboard.press(k);await frame()}
    const read=async(slot=0)=>{
      const {season}=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slotKey(slot))
      assert.ok(validSeason(season))
      return season.franchise
    }
    const open=async()=>{
      await page.goto(url)
      await screen('home')
      await page.waitForTimeout(850)
      if(phone)await tap(110,353)
      else await key('ArrowDown','ArrowDown','ArrowDown','ArrowDown','Enter')
      await screen('seasonSlots')
    }
    await open()
    if(!phone){
      await key('ArrowDown','Enter')
      await screen('seasonDraft')
      await shot('draft')
      const generated=availablePlayers(draft.franchise).findIndex(b=>b[12]!==undefined)
      assert.ok(generated>0)
      await key(...Array(generated).fill('ArrowDown'))
      assert.equal(await game.getAttribute('data-focus'),String(generated))
      await shot('generated')
      await key('t')
      await screen('seasonTrade')
      await shot('draft-trade')
      await key('Escape','Escape','ArrowUp')
    }
    if(phone)await tap(474,191)
    else await key('Enter')
    await screen('seasonHub')
    await shot('hub')
    if(phone)await tap(395,420)
    else await key('t')
    await screen('seasonTrade')
    await shot('trade')
    if(phone){
      await tap(602,103)
      await tap(345,103)
      await tap(100,237)
      await tap(430,237)
      await shot('picks')
      await tap(532,419)
      await shot('confirm')
      await tap(450,395)
      await shot('accepted')
      const f=await read()
      assert.equal(f.rights[ours[3].key],0)
      assert.equal(f.rights[incoming[3].key],team)
    }else{
      const give=ours[1].key,get=incoming[1].key
      const {counter}=tradeReview(s,0,[give],[get])
      assert.ok(counter)
      await key('ArrowDown','Enter','ArrowRight','ArrowDown','Enter','r')
      await shot('confirm')
      await key('ArrowRight','Enter')
      await shot('counter')
      await key('Escape')
      assert.deepEqual(await read(),s.franchise)
      await key('r','ArrowRight','Enter','ArrowRight','Enter')
      await shot('accepted')
      const f=await read()
      assert.deepEqual(f.trades,[{other:0,...counter,week:0}])
      assert.ok(f.members[team].includes(get))
    }
    const saved=await read()
    await open()
    if(phone)await tap(474,191)
    else await key('Enter')
    await screen('seasonHub')
    assert.deepEqual(await read(),saved)
    // A pending proposal is a separate save. Inspecting it or editing a
    // counter must never transfer a player until the manager accepts.
    await open()
    await frame()
    if(phone)await tap(474,350)
    else await key('ArrowDown','ArrowDown','Enter')
    await screen('seasonHub')
    await shot('offer-alert')
    if(phone)await tap(300,380)
    else await key('t')
    await screen('seasonTrade')
    assert.equal(await game.getAttribute('data-focus'),'1')
    await shot('incoming')
    if(phone){
      await tap(491,394)
      await shot('incoming-accepted')
      const f=await read(2)
      assert.equal(f.offer,undefined)
      assert.deepEqual(f.trades,[offer])
      const after={...pending,franchise:f}
      assert.ok(tradeAssets(after,offer.other).some(a=>a.key===offer.give[0]))
      assert.ok(tradeAssets(after,pending.team).some(a=>a.key===offer.receive[0]))
    }else{
      await key('Escape')
      await screen('seasonHub')
      assert.deepEqual(await read(2),pending.franchise)
      await key('t','Enter')
      await shot('edit-incoming')
      assert.equal(await game.getAttribute('data-focus'),'0')
      await key('Escape')
      await screen('seasonHub')
      assert.deepEqual(await read(2),pending.franchise)
      await key('t','ArrowLeft','Enter')
      await screen('seasonHub')
      const declined=structuredClone(pending.franchise)
      delete declined.offer
      assert.deepEqual(await read(2),declined)
    }
    assert.deepEqual(await read(),saved)
    assert.deepEqual(errors,[])
    console.log(phone?'Touch pick exchange, reload and incoming trade acceptance passed.':
      'Draft trading, counter cancellation, reload and incoming trade review, edit and decline passed.')
    await page.close()
  }
}finally{await browser.close()}
