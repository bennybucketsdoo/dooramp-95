/** Play the packaged season menus with real keyboard and phone input, offline.
 * node tools/verify-season.mjs [path to standalone HTML] */
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium,devices } from 'playwright-core'
import { nextGame,standings,validSeason } from '../src/season.ts'
import { slotKey } from '../src/seasonSaves.ts'
import { teamCourt } from '../src/courts.ts'
import { teams } from '../src/fixture.ts'

const url=pathToFileURL(resolve(process.argv[2]??'Release/Dooramp 95.html')).href
const out='test-results/season'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const phone of [false,true]){
    const page=await browser.newPage({...(phone?devices['Pixel 5']:{}),offline:true,deviceScaleFactor:1,
      viewport:phone?{width:844,height:390}:{width:640,height:480}})
    page.setDefaultTimeout(6000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url&&!r.url().startsWith('data:'))errors.push(r.url().slice(0,120))})
    const screen=name=>page.locator('#game[data-screen="'+name+'"]').waitFor()
    const key=async(...keys)=>{for(const name of keys)await page.keyboard.press(name)}
    const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    const open=async()=>{
      await page.goto(url)
      await screen('home')
      await page.waitForTimeout(840)
    }
    const tap=async(x,y)=>{
      const rect=await page.locator('#game').boundingBox()
      await page.touchscreen.tap(rect.x+rect.width*x/640,rect.y+rect.height*y/480)
      await frame()
    }
    const shot=async name=>{
      if(name.endsWith('paper'))await page.waitForTimeout(360)
      await frame()
      if(phone)return page.screenshot({path:out+'/phone-'+name+'.png'})
      const data=await page.locator('#game').evaluate(c=>c.toDataURL().split(',')[1])
      await writeFile(out+'/'+name+'.png',Buffer.from(data,'base64'))
    }
    const read=async(slot=0)=>{
      const value=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slotKey(slot))
      assert.ok(validSeason(value.season))
      return value
    }
    await open()
    if(phone){
      await tap(110,353)
      await screen('seasonSlots')
      await tap(482,306)
      await screen('seasonSetup')
      await tap(360,116)
      await shot('setup')
      await tap(480,410)
      await screen('seasonHub')
      assert.equal(teams[(await read(1)).season.team].logo,'bobcats')
      await tap(250,100)
      await tap(552,143)
      await shot('standings')
      await tap(250,421)
      await screen('seasonConfirm')
      await tap(436,324)
      await screen('paper')
      await shot('paper')
      await tap(320,450)
      await screen('seasonHub')
      const season=(await read(1)).season
      assert.equal(season.games.filter(g=>g.score).length,8)
      assert.equal(nextGame(season).home,season.team)
      assert.equal(teamCourt(teams[season.team]),'hills')
      await shot('overview')
      await tap(108,422)
      await screen('game')
      assert.equal(await page.locator('#game').getAttribute('data-court'),teamCourt(teams[nextGame(season).home]))
      await page.reload()
      await screen('home')
      await page.waitForTimeout(840)
      await tap(111,353)
      await tap(440,304)
      await screen('seasonHub')
      assert.deepEqual((await read(1)).season,season)
      await page.setViewportSize({width:390,height:844})
      await tap(395,100)
      await shot('schedule')
      assert.deepEqual(errors,[])
      console.log('Touch, rotation, simulation, scheduled court and resume passed.')
      await page.close()
      continue
    }
    await shot('title')
    const down='ArrowDown',up='ArrowUp',right='ArrowRight',ok='Enter',back='Escape'
    const slots=()=>key(down,down,down,down,ok)
    await slots()
    await screen('seasonSlots')
    await shot('slots')
    await key(ok)
    await screen('seasonSetup')
    await key('ArrowLeft')
    await shot('setup')
    await key(up,ok)
    await screen('seasonHub')
    const opener=(await read()).season
    assert.equal(teams[opener.team].logo,'bobcats')
    assert.equal(teamCourt(teams[opener.team]),'hills')
    assert.equal(standings(opener).length,17)
    assert.equal(opener.games.length,272)
    await shot('overview')
    await key(right)
    await shot('standings-lower')
    await key('e')
    await shot('standings')
    await key(right,'e')
    await shot('schedule')
    await key('e','e')
    await shot('schedule-last')
    await key(right)
    await shot('bracket')
    await key(right,down,down,ok)
    await screen('lineup')
    await key(ok,...Array(6).fill(down),ok,back)
    const original=await read()
    assert.deepEqual(original.lineup,[6,1])
    await key(up,ok)
    await screen('seasonConfirm')
    await shot('confirm')
    await key(back)
    assert.deepEqual(await read(),original)
    for(let i=0;i<43;i++){
      await key(ok,right,ok)
      await screen('paper')
      if(i===0||i===32)await shot(i?'playoff-paper':'paper')
      await key(ok)
      await screen('seasonHub')
      const {season}=await read()
      assert.equal(season.games.filter(g=>g.score&&(g.away===season.team||g.home===season.team)).length,i+1)
      if(i===10){
        await page.reload()
        await screen('home')
        await slots()
        await screen('seasonSlots')
        await shot('resume')
        await key(ok)
        await screen('seasonHub')
        assert.deepEqual((await read()).season,season)
        await key(down)
      }
      if(season.champion!=null)break
      if(i===31)await shot('playoffs')
    }
    const completed=(await read()).season
    assert.ok(completed.champion!=null)
    assert.ok(standings(completed).every(r=>r.wins+r.losses===32))
    await shot('champions')
    await key('ArrowLeft')
    await shot('complete-bracket')
    await key(ok,'e',up,ok)
    await screen('seasonConfirm')
    await key(back,back)
    await screen('seasonSlots')
    assert.deepEqual((await read()).season,completed)
    // Disable the paper through Options. A reload and a new season should
    // preserve the switch without losing the finished season in slot one.
    await key(back,down,down,ok,up,right)
    await screen('options')
    await shot('paper-off')
    await page.reload()
    await screen('home')
    await slots()
    await key(down,ok,up,ok)
    await screen('seasonHub')
    await key(down,ok,right,ok)
    await screen('seasonHub')
    assert.equal((await read(1)).season.games.filter(g=>g.score).length,8)
    assert.deepEqual((await read()).season,completed)
    assert.deepEqual(errors,[])
    console.log('Full season, standings, schedule, playoffs, saves, lineup and overwrite cancellation passed.')
    await page.close()
  }
}finally{await browser.close()}
