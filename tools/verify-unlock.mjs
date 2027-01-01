/** Offline Quick Game venue checks. Run with node tools/verify-unlock.mjs [standalone.html] */
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {defaults,storageKey} from '../src/ui/settings.ts'
import {teamCourt} from '../src/courts.ts'
import {teams} from '../src/fixture.ts'
import {createFranchise,nextGame,advance,validSeason} from '../src/season.ts'
import {draftUntilTurn} from '../src/franchise.ts'
import {SeasonBook,slotKey} from '../src/seasonSaves.ts'

// Real Year 1 saves tied 2–2. The browser simulates the deciding game.
function beforeFinal(seed){
  let s=createFranchise(0,seed,15,'pro')
  draftUntilTurn(s.franchise,-1,s.seed)
  for(let i=0;i<30;i++){
    const game=nextGame(s)
    if(game.stage==='final'&&game.round===5)break
    const win=game.stage!=='final'||game.round%2===1
    s=advance(s,(game.home===s.team)===win?[12,10]:[10,12])
  }
  assert.ok(validSeason(s))
  assert.equal(s.champion,undefined)
  assert.equal(nextGame(s)?.stage,'final')
  assert.equal(nextGame(s)?.round,5)
  return s
}

const url=pathToFileURL(resolve(process.argv[2]??'Release/Dooramp 95.html')).href
const ok='Enter',back='Escape',up='ArrowUp',down='ArrowDown',right='ArrowRight'
const home=teamCourt(teams[defaults().home])
const out='test-results/unlock'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({offline:true,viewport:{width:640,height:480}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const key=async(...keys)=>{for(const k of keys)await page.keyboard.press(k)}
  const capture=async name=>{
    const data=await page.locator('#game').evaluate(c=>c.toDataURL().split(',')[1])
    await writeFile(out+'/'+name+'.png',Buffer.from(data,'base64'))
  }
  const expect=async(screen,fields={})=>{
    const state=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>
      requestAnimationFrame(()=>resolve({...document.querySelector('#game').dataset})))))
    assert.deepEqual(errors,[])
    for(const [field,value] of Object.entries({screen,...fields}))
      assert.equal(state[field],String(value),field+' on '+JSON.stringify(state))
  }
  const open=async()=>{
    if(page.url()===url)await page.reload()
    else await page.goto(url)
    await page.locator('#game[data-screen="home"]').waitFor({timeout:6000})
    await page.waitForTimeout(840)
    await expect('home',{focus:0})
  }

  // A clean profile can preview the venue but neither Enter nor clicking
  // the tour's Select button may silently change the stored choice.
  await open()
  await key(ok,'c',up)
  const locked={court:'winterdome',locked:true}
  await expect('courts',locked)
  await capture('locked-picker')
  await key(ok)
  await expect('courts',locked)
  await key(up)
  await expect('courts',{court:'hills'})
  await page.mouse.click(115,426)
  await expect('courts',locked)
  await key('r')
  await expect('tour',locked)
  await key(ok)
  await expect('tour',locked)
  await page.mouse.click(389,446)
  await expect('tour',locked)
  await key(back,back)
  await expect('matchup',{court:home})
  // Roll the very last random court. A pool including Winterdome would
  // pick it here even if the ordinary picker correctly blocks selection.
  await key('c',down,down,ok)
  await expect('matchup',{court:'random'})
  await page.evaluate(()=>{Math.random=()=>.99999})
  await key(ok)
  await expect('game',{court:'hills'})

  // Older builds could leave the arena selected even without a title.
  const store={[storageKey]:JSON.stringify({...defaults(),court:'winterdome',ndlNews:false})}
  const book=new SeasonBook({getItem:()=>null,setItem:(k,v)=>{store[k]=v}})
  book.start(beforeFinal(172)) // loss
  book.slot=1
  book.start(beforeFinal(174)) // win
  await page.evaluate(entries=>{
    for(const [k,v] of Object.entries(entries))localStorage.setItem(k,v)
  },store)
  await open()
  await key(ok)
  await expect('matchup',{court:home})
  await key(ok)
  await expect('game',{court:home})

  const gameFive=async(slot,win)=>{
    await key(down,down,down,down,ok)
    await expect('seasonSlots',{focus:0})
    if(slot)await key(down)
    await key(ok)
    await expect('seasonHub')
    await key(down,ok)
    await expect('seasonConfirm')
    await key(right,ok)
    await expect('seasonHub')
    const season=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).season,slotKey(slot))
    assert.ok(validSeason(season))
    assert.ok(season.champion!=null)
    assert.equal(season.champion===season.team,win)
    if(win)await capture('champions')
    // Go directly from the finished series to Quick Game, no reload.
    await key(back,back,up,up,up,up,ok,'c',up)
  }
  await open()
  await gameFive(0,false)
  await key(ok)
  await expect('courts',locked)
  await key(back,back)
  await expect('home',{focus:0})
  await gameFive(1,true)
  await expect('courts',{court:'winterdome',locked:false})
  await capture('unlocked-picker')
  await page.mouse.click(115,426)
  await expect('matchup',{court:'winterdome'})
  await key(ok)
  await expect('game',{court:'winterdome'})

  // Overwrite this isolated profile's winning save with the unfinished
  // series. The venue and saved court choice should still survive restart.
  await page.evaluate(([k,v])=>localStorage.setItem(k,v),[slotKey(1),store[slotKey(1)]])
  await open()
  await key(ok)
  await expect('matchup',{court:'winterdome'})
  await key('c','r')
  await expect('tour',{court:'winterdome',locked:false})
  await key(ok,ok)
  await expect('game',{court:'winterdome'})
  console.log('Winterdome lock, stale choice, Finals loss, simulated title, immediate unlock and reload passed.')
}finally{await browser.close()}
