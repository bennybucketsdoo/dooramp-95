/** Play the packaged franchise menus with real keyboard and phone input, offline.
 * node tools/verify-season.mjs [path to standalone HTML] */
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium,devices } from 'playwright-core'
import { captainBio,clubRoster,extraPlayers,FREDDIE,pickTeam } from '../src/franchise.ts'
import { conferenceStandings,nextGame,seriesPairings,standings,validSeason } from '../src/season.ts'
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
    const teamPage=async()=>{
      await frame()
      assert.equal(await page.locator('#game').getAttribute('data-tab'),'5')
      return page.locator('#game').evaluate(c=>c.toDataURL())
    }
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
      if(name.endsWith('paper')||name==='trade-news')await page.waitForTimeout(360)
      await frame()
      if(phone)return page.screenshot({path:out+'/phone-'+name+'.png'})
      const data=await page.locator('#game').evaluate(c=>c.toDataURL().split(',')[1])
      await writeFile(out+'/'+name+'.png',Buffer.from(data,'base64'))
    }
    const read=async(slot=0)=>{
      const value=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slotKey(slot))
      assert.ok(value?.season?.franchise,'Missing franchise in slot '+(slot+1))
      assert.ok(validSeason(value.season))
      return value
    }
    const down='ArrowDown',up='ArrowUp',right='ArrowRight',ok='Enter',back='Escape'
    const slots=()=>key(down,down,down,down,ok)
    const pick=async(capture=false)=>{
      await screen('seasonDraft')
      if(phone){
        await tap(150,184)
        await tap(490,411)
      }else await key(ok)
      await screen('seasonConfirm')
      if(capture)await shot('draft-confirm')
      if(phone)await tap(433,312)
      else await key(ok)
      await screen('seasonStage')
      if(capture){
        await page.waitForTimeout(2160)
        await shot('draft-stage')
      }
      if(phone)await tap(562,25)
      else await key(ok)
      await frame()
    }
    const openingDraft=async(slot,inspect=false)=>{
      for(let i=0;i<3;i++){
        await screen('seasonDraft')
        const {season:{franchise:f,team}}=await read(slot)
        assert.equal(f.year,1)
        if(!i){
          assert.equal(f.pool.length,48)
          assert.equal(new Set(f.pool).size,48)
          assert.equal(f.pool.filter(name=>f.development.rookies[name]).length,18)
        }
        assert.equal(f.phase,'draft')
        assert.equal(pickTeam(f),team)
        assert.equal(f.members[team].length,i)
        if(inspect&&!i)await shot('draft')
        await pick(inspect&&!i)
        const saved=await read(slot)
        const members=saved.season.franchise.members[team]
        assert.equal(members.length,i+1)
        assert.equal(members[i],saved.season.franchise.picks[f.picks.length])
        if(inspect&&!phone&&!i){
          // Leave the draft between picks and resume from disk, not memory.
          await key(back)
          await screen('seasonSlots')
          await shot('draft-slots')
          await page.reload()
          await screen('home')
          await slots()
          await screen('seasonSlots')
          await key(ok)
          await screen('seasonDraft')
          assert.deepEqual(await read(slot),saved)
          await shot('draft-resumed')
        }
      }
      await screen('seasonHub')
      const {season:{franchise:f,team},lineup}=await read(slot)
      assert.equal(f.phase,'season')
      assert.equal(f.picks.length,48)
      assert.deepEqual(f.conferences.map(c=>c.length),[8,8])
      assert.ok(!f.order.some(id=>teams[id].logo==='mice25'))
      assert.equal(new Set(f.picks).size,f.picks.length)
      assert.ok(f.order.every(id=>f.members[id].length===3))
      const roster=clubRoster(f,team)
      assert.deepEqual(lineup.map(i=>roster[i][0]),[captainBio(team)[0],f.members[team][0]])
    }
    await open()
    if(phone){
      await tap(110,353)
      await screen('seasonSlots')
      await tap(320,416)
      await screen('seasonExtras')
      await shot('extras')
      if(extraPlayers.length>1){
        await tap(145,208)
        assert.equal(await page.locator('#game').getAttribute('data-focus'),'1')
        await shot('extras-2')
        if(extraPlayers.length>=9){
          await tap(145,383)
          assert.equal(await page.locator('#game').getAttribute('data-focus'),'8')
          await shot('extras-9')
          for(let start=9;start<extraPlayers.length;start+=9){
            await tap(290,416)
            assert.equal(await page.locator('#game').getAttribute('data-focus'),String(start))
            const last=Math.min(extraPlayers.length,start+9)-1
            await tap(145,183+(last-start)*25)
            assert.equal(await page.locator('#game').getAttribute('data-focus'),String(last))
            await shot('extras-page-'+(start/9+1))
          }
          for(let start=Math.floor((extraPlayers.length-1)/9)*9;start>0;start-=9){
            await tap(55,416)
            assert.equal(await page.locator('#game').getAttribute('data-focus'),String(start-9))
          }
        }
      }
      await tap(480,414)
      await screen('seasonSlots')
      await tap(482,272)
      await screen('seasonSetup')
      await tap(360,116)
      await shot('setup')
      await tap(480,410)
      await openingDraft(1,true)
      assert.equal(teams[(await read(1)).season.team].logo,'bobcats')
      await tap(563,101)
      const myTeam=await teamPage()
      await tap(448,143)
      const lastTeam=await teamPage()
      assert.ok(lastTeam!==myTeam)
      await shot('teams-last')
      await tap(582,143)
      assert.ok(await teamPage()===myTeam)
      await page.getByRole('button',{name:'Previous team'}).tap()
      assert.ok(await teamPage()===lastTeam)
      await page.getByRole('button',{name:'Next team'}).tap()
      assert.ok(await teamPage()===myTeam)
      const beforeSettings=(await read(1)).season
      await tap(492,421)
      await screen('seasonConfirm')
      await tap(530,184)
      await tap(530,227)
      await tap(530,270)
      await shot('franchise-settings')
      await tap(432,357)
      await screen('seasonHub')
      const afterSettings=(await read(1)).season
      for(const key of ['difficulty','quarter','overtime'])assert.notEqual(afterSettings[key],beforeSettings[key])
      assert.deepEqual(afterSettings.games,beforeSettings.games)
      await tap(174,100)
      await tap(552,143)
      await shot('standings')
      await tap(250,421)
      await screen('seasonConfirm')
      await tap(436,324)
      await screen('paper')
      await shot('paper')
      await tap(162,465)
      await shot('league-news')
      await tap(480,465)
      await screen('seasonHub')
      const season=(await read(1)).season
      assert.equal(season.games.filter(g=>g.score).length,8)
      assert.equal(nextGame(season).away,season.team)
      assert.equal(teamCourt(teams[season.team]),'hills')
      await shot('overview')
      await tap(108,422)
      await screen('game')
      assert.equal(await page.locator('#game').getAttribute('data-court'),teamCourt(teams[nextGame(season).home]))
      await page.reload()
      await screen('home')
      await page.waitForTimeout(840)
      await tap(111,353)
      await tap(440,272)
      await screen('seasonHub')
      assert.deepEqual((await read(1)).season,season)
      await page.setViewportSize({width:390,height:844})
      await tap(270,100)
      await shot('schedule')
      assert.deepEqual(errors,[])
      console.log('Touch draft, rotation, simulation, scheduled court and resume passed.')
      await page.close()
      continue
    }
    await shot('title')
    await slots()
    await screen('seasonSlots')
    await shot('slots')
    await key(up,ok)
    await screen('seasonExtras')
    await shot('extras')
    for(let i=1;i<=extraPlayers.length;i++){
      await key(down)
      await frame()
      assert.equal(await page.locator('#game').getAttribute('data-focus'),String(i%extraPlayers.length))
      if(i<extraPlayers.length)await shot('extras-'+(i+1))
    }
    await key(back)
    await screen('seasonSlots')
    await key(down)
    await key(ok)
    await screen('seasonSetup')
    await key('ArrowLeft')
    await shot('setup')
    await key(up,ok)
    await openingDraft(0,true)
    const opener=(await read()).season
    assert.equal(teams[opener.team].logo,'bobcats')
    assert.equal(teamCourt(teams[opener.team]),'hills')
    assert.equal(standings(opener).length,16)
    assert.equal(opener.games.length,120)
    await shot('overview')
    await key(right)
    await shot('standings-lower')
    await key('e')
    await shot('standings')
    await key(right,'e')
    await shot('schedule')
    await key('e')
    await shot('schedule-last')
    await key(right)
    await shot('bracket')
    await key(right)
    await shot('history')
    await key(right)
    await shot('teams')
    const mine=await teamPage()
    await key('q')
    const previous=await teamPage()
    assert.ok(previous!==mine)
    await shot('teams-last')
    await key('e')
    assert.ok(await teamPage()===mine)
    await page.mouse.click(448,143)
    assert.ok(await teamPage()===previous)
    await page.mouse.click(582,143)
    assert.ok(await teamPage()===mine)
    await key('e')
    await shot('other-team')
    assert.ok(await teamPage()!==previous)
    await key('q')
    assert.ok(await teamPage()===mine)
    await key(right,down,down,ok)
    await screen('lineup')
    await shot('drafted-lineup')
    await key(down,ok,down,down,ok,back)
    const original=await read()
    assert.deepEqual(original.lineup,[0,3])
    await key(up,ok)
    await screen('seasonConfirm')
    await shot('confirm')
    await key(back)
    assert.deepEqual(await read(),original)
    let capturedTrade=false
    for(let i=0;i<33;i++){
      await key(ok,right,ok)
      await screen('paper')
      if(i===0||i===15)await shot(i?'playoff-paper':'paper')
      if(i===0||(!capturedTrade&&(await read()).season.franchise.trades?.some(t=>t.from!=null))){
        if(i){await shot('trade-news');capturedTrade=true}
        await key(right)
        await shot(i?'league-trade':'league-news')
      }
      await key(ok)
      await screen('seasonHub')
      const {season}=await read()
      assert.equal(season.games.filter(g=>g.score&&(g.away===season.team||g.home===season.team)).length,i+1)
      if(i===1){
        await key(down,down,down,ok)
        await screen('seasonConfirm')
        await key(right,down,right,down,right)
        await shot('franchise-settings')
        await key(down,ok)
        await screen('seasonHub')
        const updated=(await read()).season
        const {difficulty,quarter,overtime}=season
        assert.notEqual(updated.difficulty,difficulty)
        assert.notEqual(updated.quarter,quarter)
        assert.notEqual(updated.overtime,overtime)
        assert.deepEqual({...updated,difficulty,quarter,overtime},season)
        await key(up,up,up)
      }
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
      if(i===21)await shot('playoffs')
    }
    const completed=(await read()).season
    assert.ok(completed.champion!=null)
    assert.ok(standings(completed).every(r=>r.wins+r.losses===15))
    assert.ok(capturedTrade)
    const qualifiers=completed.franchise.conferences.flatMap(group=>conferenceStandings(completed,group[0]).slice(0,4).map(r=>r.team))
    assert.deepEqual(new Set(seriesPairings(completed,'quarter').flat()),new Set(qualifiers))
    await shot('champions')
    await key(right,right,right)
    await shot('complete-bracket')
    await key(right)
    await shot('complete-history')
    await key(ok)
    await screen('seasonConfirm')
    await shot('next-year-confirm')
    await key(back)
    await screen('seasonHub')
    assert.deepEqual((await read()).season,completed)
    await key(ok,right,ok)
    await frame()
    // A short class can run out before this club's turn. Finish any picks
    // that do reach us, then verify the next year's history and roster.
    let yearTwo=(await read()).season
    assert.equal(yearTwo.franchise.year,2)
    for(let n=0;yearTwo.franchise.phase==='draft';n++){
      assert.ok(n<2)
      assert.equal(pickTeam(yearTwo.franchise),yearTwo.team)
      await shot('year-two-draft')
      await pick()
      yearTwo=(await read()).season
    }
    await screen('seasonHub')
    const f=yearTwo.franchise
    assert.equal(f.pool.length,32)
    assert.equal(f.pool.filter(name=>f.development.rookies[name]).length,12)
    assert.equal(f.phase,'season')
    assert.deepEqual(f.conferences,completed.franchise.conferences)
    assert.equal(f.history.length,1)
    assert.equal(f.history[0].champion,completed.champion)
    assert.deepEqual(f.order,standings(completed).reverse().map(r=>r.team))
    assert.equal(f.picks.length,Math.min(f.pool.length,2*f.order.length))
    assert.ok(f.picks.every(name=>!completed.franchise.picks.includes(name)))
    assert.equal(f.members[f.order[0]][0],FREDDIE)
    assert.equal(f.members.flat().filter(n=>n===FREDDIE).length,1)
    f.members.forEach((row,i)=>assert.deepEqual(row.filter(n=>n!==FREDDIE).slice(0,completed.franchise.members[i].length),completed.franchise.members[i]))
    assert.ok(yearTwo.games.every(g=>!g.score))
    await shot('year-two')
    await key('ArrowLeft','ArrowLeft')
    await shot('year-two-history')
    await key(back)
    await screen('seasonSlots')
    await frame()
    await page.mouse.click(301,417)
    await screen('seasonExtras')
    await key(right,down,ok)
    await screen('seasonSlots')
    assert.deepEqual((await read()).season,yearTwo)
    await key(down)
    await key('e',up,ok)
    await screen('seasonConfirm')
    await key(back,back)
    await screen('seasonSlots')
    assert.deepEqual((await read()).season,yearTwo)
    // Disable the paper through Options. A new franchise in another slot
    // should preserve the switch and leave Year 2 untouched.
    await key(back,down,down,ok,up,right)
    await screen('options')
    await shot('paper-off')
    await page.reload()
    await screen('home')
    await slots()
    await key(down,ok,up,ok)
    await openingDraft(1)
    await key(down,ok,right,ok)
    await screen('seasonHub')
    assert.equal((await read(1)).season.games.filter(g=>g.score).length,8)
    assert.deepEqual((await read()).season,yearTwo)
    assert.deepEqual(errors,[])
    console.log('Draft resume, lineup, full season, playoffs, history, Year 2 and overwrite cancellation passed.')
    await page.close()
  }
}finally{await browser.close()}
