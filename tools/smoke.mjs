/** Offline integration tests for the actual standalone file. Uses stock browser
 * events and the displayed state. No direct access to the engine or referee.
 * node tools/smoke.mjs [--browser=msedge] [--evidence] [--full] */
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {mkdir,writeFile} from 'node:fs/promises'
import {newsPages} from '../src/ui/updates.ts'
import {teams} from '../src/fixture.ts'

const {values}=parseArgs({options:{
  browser:{type:'string',default:'chrome'},evidence:{type:'boolean'},full:{type:'boolean'},
  file:{type:'string',default:'Release/Dooramp 95.html'},
}})
const url=pathToFileURL(resolve(values.file)).href
const directory=values.evidence?'docs/evidence':'test-results/smoke'
await mkdir(directory,{recursive:true})
const browser=await chromium.launch({channel:values.browser,headless:true})
const errors=[],requests=[]
const page=await browser.newPage({viewport:{width:640,height:480},offline:true})
page.on('pageerror',e=>errors.push(e.stack??e.message))
page.on('request',r=>{if(r.url()!==url && !r.url().startsWith('data:'))requests.push(r.url().slice(0,160))})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})

// Replace only the rendering scheduler and the physical Gamepad service.
// The app consumes ordinary elapsed milliseconds and unchanged fixed steps.
await page.addInitScript(()=>{
  let nextId=0,now=1000
  const pending=new Map()
  window.requestAnimationFrame=fn=>{pending.set(++nextId,fn);return nextId}
  window.cancelAnimationFrame=id=>pending.delete(id)
  window.simulatedPads=[]
  Object.defineProperty(navigator,'getGamepads',{value:()=>window.simulatedPads})
  window.advance=ms=>{
    const startingScreen=document.querySelector('canvas').dataset.screen
    do{
      const dt=Math.min(100,ms)
      now+=dt;ms-=dt
      const list=Array.from(pending.values())
      if(!list.length)throw Error('The browser stopped scheduling frames')
      pending.clear()
      for(const fn of list)fn(now)
      if(startingScreen!=='result' && document.querySelector('canvas').dataset.screen==='result')break
    }while(ms>1e-6)
    return {...document.querySelector('canvas').dataset}
  }
})
const clock=(ticks=0,practice=false)=>page.evaluate(n=>window.advance(n),ticks*1000/120/(practice?.7:1))
const key=async(...keys)=>{for(const k of keys)await page.keyboard.press(k);return clock()}
const down=async(...keys)=>{for(const k of keys)await page.keyboard.down(k)}
const up=async(...keys)=>{for(const k of keys)await page.keyboard.up(k)}
const pads=async(...sets)=>page.evaluate(sets=>{
  window.simulatedPads=sets.map((pressed,index)=>({
    index,connected:true,id:'Test pad '+index,axes:[0,0,0,0],
    buttons:Array.from({length:17},(_,i)=>({pressed:pressed.includes(i),value:Number(pressed.includes(i))})),
  }))
  return window.advance(0)
},sets)
const prefs=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dooramp95.settings.v1')))
const expect=async fields=>{
  const state=await clock()
  assert.deepEqual(errors,[])
  for(const [k,v] of Object.entries(fields))assert.equal(state[k],String(v),k+' in '+JSON.stringify(state))
  return state
}
const shot=async name=>{
  // Capture the native display. Do not redraw or composite the scene.
  const base64=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png').split(',')[1])
  await writeFile(directory+'/'+name+'.png',Buffer.from(base64,'base64'))
}
const home=async(clear=true)=>{
  if(page.url()===url){
    if(clear)await page.evaluate(()=>localStorage.clear())
    await page.reload()
  }else await page.goto(url)
  await clock()
  await clock(120)
  await expect({screen:'home',focus:0})
}
const quit=async()=>{
  await key('Escape','ArrowUp','Enter')
  await expect({screen:'quit'})
  await key('ArrowDown','Enter')
  await expect({screen:'home'})
}
const left='ArrowLeft',right='ArrowRight',next='ArrowDown',prev='ArrowUp',ok='Enter',back='Escape'

async function broadcast(){
  await home()
  await key(ok,ok)
  const start=await expect({screen:'game',phase:'opening',tick:0,broadcast:'pregame'})
  await clock(165)
  await shot('broadcast-court')
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await expect({screen:'pause',tick:0})
  await clock(602)
  await key(back)
  await clock(200)
  await expect({screen:'game',tick:0,score:'0-0',clock:start.clock,broadcast:'pregame'})
  await shot('broadcast-lineup')
  await clock(235)
  await expect({screen:'game',tick:0,broadcast:''})
  await clock(5)
  await expect({tick:5,clock:start.clock})
  await home()
  await key(next,ok,ok)
  await pads([]);await pads([0]);await pads([])
  await expect({players:2,screen:'game',tick:0,broadcast:''})
  await clock(32)
  await expect({phase:'opening',tick:32,score:'0-0'})
  await home()
  await key(ok,ok)
  await clock(45)
  await page.mouse.click(568,29)
  await clock(45)
  await expect({screen:'game',phase:'opening',tick:45,broadcast:''})
  await clock(180)
  await expect({phase:'opening',tick:225})
  await home()
  await key(prev,ok,...Array(7).fill(prev))
  await expect({screen:'options',focus:11})
  await shot('broadcast-setting')
  await key(left)
  assert.equal((await prefs()).broadcast,false)
  assert.equal((await prefs()).highlights,true)
  await home(false)
  await key(ok,ok)
  await expect({screen:'game',broadcast:'',tick:0})
  await clock(30)
  await expect({tick:30,broadcast:''})
  await shot('broadcast-off')
  console.log('Pregame, pause on blur, timed exit, pad and mouse skips and persistent independent broadcast switch passed.')
}

async function settings(){
  await home()
  await shot('title')
  await key(ok)
  await expect({screen:'matchup',focus:5})
  await shot('teams')
  await key(next,'e')
  await expect({screen:'rename'})
  await key(...'yard',ok,back,prev,ok)
  await expect({screen:'options',focus:0})
  await key(left,next,left,next,right,next,left,next,right,next,right,next,right,next,left,next,left,next,right)
  await key(next,ok)
  await expect({screen:'remap',focus:0})
  await key(ok,'h')
  await key('Tab','Tab')
  await expect({tab:2})
  await key(ok)
  await pads([4]);await pads([])
  await key(back,back)
  const data=await prefs()
  assert.equal(data.labels[0],'yard')
  assert.deepEqual([data.config.quarter,data.config.overtime,data.config.buffer,data.benny],[90,45,12,true])
  assert.ok(!data.config.assisted && !data.training && !('bricks' in data.config) && data.mute)
  assert.deepEqual([data.ambience,data.music,data.effects],[.7,.3,.7])
  assert.equal(data.bindings.keys[0][0],'KeyH')
  assert.equal(data.bindings.pad[0],4)
  await home(false)
  await key(ok,ok)
  await expect({screen:'game',clock:90*120,tick:0,phase:'inbound',holder:1,possession:0})
  // A remapped H acts only on the game, even when training is off.
  await key('h')
  assert.deepEqual(await prefs(),data)
  await key('F1',right,right)
  await expect({screen:'controls',tab:2})
  await key(ok,prev,ok)
  assert.equal((await prefs()).bindings.keys[0][0],'KeyW')
  assert.equal((await prefs()).bindings.pad[0],12)
  await key(back,back,'m')
  assert.equal((await prefs()).mute,false)
  await clock(186)
  await expect({phase:'inbound',holder:1,possession:0,score:'0-0',clock:90*120})
  console.log('Settings, team name, both device mappings, guide and reload passed.')
}
async function assistChoices(){
  await home()
  await key(prev,ok,next,next,ok)
  await expect({screen:'assists',focus:1})
  await key(ok,next)
  await shot('assistance')
  await key(next,next,next,left,back)
  await expect({screen:'options',focus:2})
  const config=(await prefs()).config
  assert.deepEqual(config.assists,{shooting:false,kicking:false})
  await home(false)
  await key(ok,ok,back)
  await expect({screen:'pause'})
  await key(prev,prev,prev,ok)
  await expect({screen:'options'})
  await page.mouse.click(196,132)
  await expect({screen:'assists',focus:1})
  await pads([13]);await pads([]);await pads([0]);await pads([])
  await expect({screen:'assists',focus:2})
  assert.deepEqual((await prefs()).config.assists,{shooting:false,kicking:false,bobbling:false})
  await key(prev,prev,ok)
  assert.equal((await prefs()).config.assists,undefined)
  assert.equal((await prefs()).config.assisted,true)
  await key(back,back,back)
  await expect({screen:'game',tick:0})
  console.log('Individual assists saved across reload, pause, mouse and gamepad. All-assist reset passed.')
}
async function manualSwitching(){
  // Play the same inbound twice. The default follows the catch and
  // the saved manual setting leaves the passer under P1's control.
  for(const manual of [false,true]){
    await home(!manual)
    await key(ok,ok,'l')
    await clock(186)
    await key(ok)
    await expect({phase:'inbound',holder:0,controlled:'0,'})
    await down('k');await clock(2);await up('k')
    await clock(52)
    await expect({phase:'play',holder:1,controlled:manual?'0,':'1,'})
    if(manual){
      await down('u');await clock(2);await up('u')
      await expect({holder:1,controlled:'1,'})
      await key('F1',ok,prev,prev)
      await expect({screen:'remap',focus:10,tab:0})
      await shot('switch-only')
      await key(ok,'h',back,back)
      assert.equal((await prefs()).bindings.keys[0][10],'KeyH')
      // Test the saved key before the inbound, when the CPU has time to
      // hold the ball. A live receiver can start a pop-up immediately.
      await home(false)
      await key(ok,ok,'l')
      await clock(186)
      await key(ok)
      await down('u');await clock(1);await up('u')
      await expect({phase:'inbound',holder:0,controlled:'0,'})
      await down('h');await clock(2);await up('h')
      await expect({phase:'inbound',holder:0,controlled:'1,'})
      await down('k');await clock(2);await up('k')
      await expect({phase:'inbound',holder:0,controlled:'1,'})
    }
    await key(back,prev,prev,prev,ok,prev)
    await expect({screen:'options',focus:17})
    if(manual)await shot('manual-switching')
    await key(right)
    assert.equal((await prefs()).manualSwitch,!manual)
  }
  console.log('Default catch, saved manual switching and explicit player switch passed.')
}
async function gameplay(){
  await home()
  await key(ok,next,ok)
  await expect({screen:'lineup',tab:0})
  await page.mouse.click(293,417)
  await expect({screen:'plans',tab:0,focus:0})
  await key(next,next)
  await key(ok)
  assert.equal((await prefs()).tactics[0][0],'passing')
  await key(back,'F4',right,next,ok)
  assert.equal((await prefs()).tactics[1][1],'pressure')
  await home(false)
  await key(ok,ok,'F4')
  await expect({screen:'plans',tab:0,focus:2})
  await key(right)
  await expect({screen:'plans',tab:1,focus:1})
  await key(prev,ok)
  assert.equal((await prefs()).tactics[1][1],'balanced')
  await expect({screen:'game',tick:0})
  await key('F4',right)
  await expect({screen:'plans',tab:1,focus:0})
  await shot('cpu-coach')
  await key(left)
  await expect({screen:'plans',tab:0,focus:2})
  await pads([13]);await pads([]);await pads([0]);await pads([])
  assert.equal((await prefs()).tactics[0][0],'attack')
  await expect({screen:'game',tick:0})
  await pads()
  await expect({screen:'pause',focus:0})
  await key(next,next,ok)
  await expect({screen:'plans',tab:0,focus:3})
  await key(next)
  await expect({screen:'plans',tab:0,focus:4})
  await shot('game-plan')
  await key(ok)
  assert.equal((await prefs()).tactics[0][0],'alley')
  await key(back)
  await down('l');await clock(64)
  await shot('shot-meter')
  await up('l');await clock(4)
  await shot('release')
  await home()
  await key(prev,ok,prev,prev)
  await expect({screen:'options',focus:16})
  await key(left)
  assert.equal((await prefs()).ndlNews,false)
  await key(right,prev)
  await expect({screen:'options',focus:15})
  await shot('options')
  await key(left,prev,right,prev,left,prev,right,back)
  await home(false)
  assert.equal((await prefs()).nameplates,false)
  assert.equal((await prefs()).meter,false)
  assert.equal((await prefs()).landing,false)
  assert.equal((await prefs()).highlights,false)
  await key(ok,ok)
  await down('h','l');await clock(64);await up('l','h')
  assert.equal((await prefs()).training,true)
  await shot('clean-court')
  console.log('Tactics from lineup and pause, F4, pad, release meter and independent HUD preferences passed.')
}
async function rosters(){
  await home()
  await key(ok,next,...Array(4).fill(right),next,left)
  await expect({screen:'matchup',focus:1})
  await shot('fredholers')
  await page.mouse.click(441,251)
  await expect({screen:'lineup',tab:1})
  await page.mouse.click(175,221)
  await clock()
  await page.mouse.click(182,339)
  await clock()
  await shot('lineup')
  await page.mouse.click(450,421)
  await expect({screen:'matchup',focus:5})
  await key(next)
  await pads([0]);await pads([])
  await expect({screen:'lineup',tab:0})
  for(const button of [0,13,13,0]){await pads([button]);await pads([])}
  await pads([1]);await pads([])
  await expect({screen:'matchup'})
  const settings=await prefs()
  assert.deepEqual([settings.home,settings.away],[4,0])
  assert.deepEqual(settings.lineups[0][4],[2,1])
  assert.deepEqual(settings.lineups[1][0],[0,4])
  await home(false)
  await key(ok,ok,'b',right)
  await expect({screen:'stats',tab:1})
  await shot('away-lineup')
  assert.deepEqual(await prefs(),settings)
  // The option follows Martinsen even when a saved lineup leaves him on the bench.
  await home(false)
  await key(prev,ok,next,next,next,next,next,right,back,next,ok,next,next,ok)
  await expect({screen:'lineup',tab:1})
  await key(next,ok,next,next,next,ok)
  await expect({screen:'benWarning',focus:0})
  await shot('ben-pregame-warning')
  await key(ok) // Keep Ben and leave the saved pair untouched.
  await expect({screen:'lineup',tab:1})
  assert.deepEqual((await prefs()).lineups[1][0],[0,4])
  assert.equal((await prefs()).benBench[1][0],undefined)
  await key(back,prev,prev,ok)
  await expect({screen:'game',broadcast:'pregame',tick:0,phase:'inbound',holder:3,possession:1})
  await key(ok)
  await expect({broadcast:'',tick:0,phase:'inbound',holder:3,possession:1,score:'0-0'})
  await shot('ben-away')
  // Confirm another pair in Local Versus. The selected replacement owns
  // Ben's slot and can be taken out normally, without a second warning.
  await home(false)
  await key(next,ok,next,next,ok,next,ok,next,next,ok)
  await expect({screen:'benWarning',focus:0})
  await key(next,ok)
  await expect({screen:'lineup',tab:1})
  const saved=await prefs()
  assert.deepEqual(saved.lineups[1][0],[0,3])
  assert.equal(saved.benBench[1][0],1)
  await key(back,prev,prev,ok,ok)
  await expect({screen:'game',players:2,phase:'inbound',holder:3,possession:1,controlled:'0,3'})
  await key('t',next,ok)
  await expect({screen:'sub',tab:1,focus:0,holder:3})
  await home()
  await key(ok,next,right,right,next,right,right)
  await shot('river-bdt')
  console.log('2026 teams, starter swaps by mouse and pad, saved lineup and both away Ben Rule warning choices passed.')
}

async function throwbacks(){
  await home()
  const seven=Array(7).fill(right)
  await key(ok,next,...seven,next,...seven)
  await expect({screen:'matchup',focus:1})
  const first=await prefs()
  assert.deepEqual([first.home,first.away],[7,8])
  await shot('jackracker-bobblers')
  await key(ok,next,ok,next,next,next,ok)
  assert.deepEqual((await prefs()).lineups[1][8],[0,4])
  await shot('bobblers-lineup')
  await key(back,left,left,prev,left,left)
  const old=await prefs()
  assert.deepEqual([old.home,old.away],[5,6])
  await shot('mice-reapers')
  await key(ok,next,ok,next,ok,back)
  const swapped=await prefs()
  assert.deepEqual(swapped.lineups[0][5],[0,2])
  assert.deepEqual(swapped.lineups[0][0],[0,1])
  await home(false)
  await key(ok,next,...Array(5).fill(left),next,left)
  const both=await prefs()
  assert.deepEqual([both.home,both.away],[0,5])
  await shot('mice-years')
  await key(prev,prev,ok)
  await expect({screen:'game',lineup:'0,1,2,3'})
  await shot('mice-game')
  await key('b',right)
  await expect({screen:'stats',tab:1})
  await shot('mice25-box')
  console.log('All four 2025 rosters, independent saved starters, both Mice seasons and box score passed.')
}
async function expansion(){
  await home()
  await key(ok,next,left)
  await expect({screen:'matchup',court:'hills'})
  await shot('bobcats-select')
  await key(ok)
  await expect({screen:'lineup'})
  await shot('bobcats-roster')
  await key(back,prev,ok)
  await expect({screen:'game',court:'hills',broadcast:'pregame'})
  await clock(360)
  await shot('bobcats-intro')
  await key(ok)
  await expect({screen:'game',court:'hills',phase:'opening'})
  await shot('bobcats-opening')
  await home()
  await key(ok,next,left,left)
  await expect({screen:'matchup',court:'school'})
  await shot('stallions-select')
  await key(ok)
  await expect({screen:'lineup'})
  await shot('stallions-roster')
  await key(next,ok,...Array(6).fill(next),ok)
  assert.deepEqual((await prefs()).lineups[0][15],[0,7])
  await key(back,prev,ok)
  await expect({screen:'game',court:'school',broadcast:'pregame'})
  await clock(360)
  await shot('stallions-intro')
  await key(ok)
  await expect({screen:'game',court:'school',phase:'opening'})
  await shot('stallions-opening')
  await home()
  await key(ok,next,left,left,left,next,left,left,left,left,left)
  for(const [home,away,name] of [[14,13,'cutters-kruckbuckles'],[12,11,'grasshoppers-berries'],[10,9,'sharks-vatos']]){
    if(home!==14)await key(prev,left,left,next,left,left)
    const p=await prefs()
    assert.deepEqual([p.home,p.away],[home,away])
    await shot(name)
  }
  await key(prev,left)
  for(const [team,name,first] of [[9,'vatos',4],[10,'sharks',6],[11,'berries',5],[12,'grasshoppers',4]]){
    await key(ok)
    await expect({screen:'lineup'})
    await shot(name+'-roster')
    await key(ok,...Array(first).fill(next),ok,...Array(first-1).fill(prev),ok,...Array(first).fill(next),ok)
    assert.deepEqual((await prefs()).lineups[0][team],[first,first+1])
    await shot(name+'-starters')
    await key(back,right)
  }
  await key(ok)
  await expect({screen:'lineup'})
  await key(next,next,next)
  await shot('kruck-roster')
  await key(ok,prev,prev,ok)
  assert.deepEqual((await prefs()).lineups[0][13],[0,3])
  await key(back,right,ok)
  await expect({screen:'lineup'})
  await shot('cutters-roster')
  await key(next,ok,...Array(6).fill(next),ok)
  assert.deepEqual((await prefs()).lineups[0][14],[0,7])
  await shot('cutters-starters')
  await key(back,prev,ok,'b')
  await expect({screen:'stats',tab:0})
  await shot('cutters-stats')
  await key(back)
  await page.mouse.move(342,271)
  await page.mouse.down()
  await clock(66)
  await page.mouse.up()
  await clock(120)
  await expect({phase:'stoppage',possession:0})
  await key('t',ok)
  await expect({screen:'sub'})
  await shot('cutters-bench')
  await key(...Array(5).fill(next),ok)
  assert.ok(!(await expect({screen:'sub'})).lineup.startsWith('0,'))
  console.log('Eight undated rosters, Pine Hollow, Midville Elementary, eighth starter, mouse shot, stats and last reserve passed.')
}
async function mouseControls(){
  await home()
  await key(prev,ok,...Array(10).fill(next),ok)
  await expect({screen:'remap',tab:0})
  await page.mouse.click(345,315)
  await page.mouse.click(200,151,{button:'right'})
  await clock()
  const b=(await prefs()).bindings
  assert.equal(b.mouse[0][7],2)
  assert.equal(b.mouse[0][8],-1)
  assert.equal(b.keys[0][7],'KeyL')
  await shot('mouse-controls')
  await home(false)
  await key(ok,ok)
  await page.mouse.down({button:'right'})
  await clock(66)
  await page.mouse.up({button:'right'})
  await clock(120)
  await expect({phase:'stoppage',possession:0})
  await key('F1',ok,right,ok)
  await page.mouse.click(200,151,{button:'middle'})
  assert.equal((await prefs()).bindings.mouse[1][0],1)
  assert.equal((await prefs()).bindings.mouse[0][5],-1)
  await key(ok,'Delete')
  assert.equal((await prefs()).bindings.mouse[1][0],-1)
  console.log('Mouse rebinding, capture focus, reload, second seat and unbind passed.')
}
async function newsTour(){
  await home()
  const prefsBefore=await prefs()
  const last=newsPages-1
  assert.ok(last>0,"What's New should have multiple pages")
  // Check the court image independently of the device labels.
  const view=()=>page.evaluate(()=>{
    const c=document.querySelector('canvas').getContext('2d')
    const rgba=c.getImageData(18,120,603,242).data
    let hash=0
    for(const ch of rgba)hash=(Math.imul(hash,31)+ch)>>>0
    return hash
  })
  await key('r')
  await expect({screen:'news',court:'mice',focus:0,tab:0,newsPage:0})
  await shot('v19-news')
  await key('e')
  await expect({tab:0,newsPage:0})
  for(let i=0;i<=last;i++){
    if(i)await key(next)
    await expect({screen:'news',court:'mice',focus:0,tab:0,newsPage:i})
    if(i&&!values.evidence)await shot('v19-news-'+(i+1))
  }
  await page.mouse.click(120,410)
  await expect({court:'mice',tab:1,newsPage:last})
  await page.mouse.click(320,210)
  await expect({tab:0,newsPage:last})
  await key(next)
  await expect({court:'mice',newsPage:0})
  await key(prev)
  await expect({court:'mice',newsPage:last})
  await page.mouse.click(600,103)
  await expect({court:'mice',newsPage:0})
  await page.mouse.click(490,103)
  await expect({court:'mice',newsPage:last})
  await key(left)
  await expect({screen:'news',court:'hills',newsPage:last})
  await page.mouse.click(250,149)
  await expect({screen:'news',court:'mice',newsPage:last})
  await page.mouse.click(145,240)
  await expect({screen:'news',court:'mice',tab:1,newsPage:last})
  await shot('full-court')
  await key(left)
  await expect({court:'hills',tab:1,newsPage:last})
  await shot('sleepy-hills')
  await key(left)
  await expect({court:'school',tab:1,newsPage:last})
  await shot('midville-elementary')
  await key(left,left)
  await expect({court:'farm',tab:1,newsPage:last})
  const drain=()=>page.evaluate(()=>Array.from(document.querySelector('canvas').getContext('2d')
    .getImageData(16,258,65,83).data))
  const bills=await drain()
  await clock(42)
  assert.notDeepEqual(await drain(),bills,'Bills should flutter into the Berry Farm drain')
  await shot('money-down-the-drain')
  await key(right,right,right,right,right)
  await expect({court:'bdt',tab:1,newsPage:last})
  await shot('lower-triangles')
  await key(right,right,right)
  await expect({court:'river',tab:1,newsPage:last})
  await key(ok)
  await expect({court:'river',tab:0,newsPage:last})
  await key(back)
  await expect({screen:'home',focus:0})
  await page.mouse.click(320,467)
  await expect({screen:'news',court:'mice',tab:0,newsPage:0})
  await key(back)
  await pads([]);await pads([3]);await pads([])
  await expect({screen:'news',court:'mice',tab:0,newsPage:0})
  await pads([15]);await pads([]);await expect({court:'bdt',tab:0,newsPage:0})
  await pads([2]);await pads([]);await expect({court:'bdt',tab:0,newsPage:0})
  await pads([13]);await pads([])
  await expect({court:'bdt',tab:0,newsPage:1})
  await pads([12]);await pads([])
  await expect({court:'bdt',tab:0,newsPage:0})
  const wide=await view()
  await pads([0]);await pads([]);await expect({tab:1,newsPage:0})
  assert.notEqual(await view(),wide)
  await pads([0]);await pads([]);assert.equal(await view(),wide)
  await pads([1]);await pads([])
  await expect({screen:'home',focus:0})
  await pads()
  assert.deepEqual(await prefs(),prefsBefore)
  console.log("All What's New pages and Dome Cam passed keyboard, mouse and pad checks without changing settings.")
}
async function crowd(){
  await home()
  const before=await prefs()
  await key(next,next,next,ok,prev,prev,prev)
  await shot('booth-crowd')
  await key(ok)
  const start=await expect({screen:'crowd',focus:0,court:'mice'})
  // Keep the moving progress bar, arrows and changing captions out of the comparison.
  const pixels=()=>page.evaluate(()=>{
    const crop=document.createElement('canvas')
    crop.width=510;crop.height=292
    crop.getContext('2d').drawImage(document.querySelector('canvas'),65,56,510,292,0,0,510,292)
    return crop.toDataURL()
  })
  const venues=['mice','river','titans','sewer','alley','christmas','bdt','cutters','vatos','mill',
    'graveyard','sharks','farm','junkyard','school','hills']
  for(const [i,court] of venues.entries()){
    if(i===1)await page.mouse.click(598,223)
    else if(i===2){await pads([]);await pads([15]);await pads([]);await pads()}
    else if(i>0)await key(right)
    await expect({screen:'crowd',focus:i,court,tick:start.tick})
    const idle=await pixels()
    await clock(110)
    await shot('crowd-'+court)
    const cheering=await pixels()
    assert.notEqual(cheering,idle,court+' should animate')
    if(court==='school'||court==='hills'){
      await key(next)
      await clock(110)
      await expect({screen:'crowd',court,tab:1})
      assert.notEqual(await pixels(),cheering,court+' fans should react differently to an away goal')
      await key(prev)
    }
    if(!i){
      await key(ok)
      const still=await pixels()
      await clock(100)
      assert.ok((await pixels())===still,'the paused crowd should hold')
    }
  }
  await key(right)
  await expect({court:'mice',focus:0})
  for(const name of ['away','block','no-score','finish']){
    if(name==='away')await page.mouse.click(450,385)
    else await key(next)
    await clock(name==='finish'?230:name==='no-score'?72:110)
    if(name==='no-score')await expect({score:start.score})
    await shot('crowd-'+name)
  }
  await key(next)
  await expect({screen:'crowd',focus:0,court:'mice',tick:start.tick,score:start.score})
  await key(back)
  await expect({screen:'chooser',focus:3})
  assert.deepEqual(await prefs(),before)
  console.log(venues.length+' Crowd Cam venues, five moments, pause, keyboard, mouse and pad passed.')
}
async function hustle(){
  await home()
  await key(next,next,next,ok,prev,prev,ok)
  const start=await expect({screen:'hustle',focus:0})
  const pixels=()=>page.evaluate(()=>document.querySelector('canvas').toDataURL())
  const first=await pixels()
  await clock(128)
  await shot('two-hand-block')
  assert.ok((await pixels())!==first,'the block should animate')
  await key(ok)
  const paused=await pixels()
  await clock(72)
  assert.ok((await pixels())===paused,'the paused play should hold')
  await key(prev)
  assert.ok((await pixels())!==paused,'step back')
  await key(next)
  assert.ok((await pixels())===paused,'return to the exact contact')
  const clips=['one-hand-swat','edge-save','loose-ball-slide','interception','low-scoop','shoulder-check','pump-fake','the-huntsman']
  const delays=[112,88,104,112,108,140,88,116]
  for(const [i,clip] of clips.entries()){
    if(!i)await page.mouse.click(596,231)
    else if(i===1){await pads([]);await pads([15]);await pads([]);await pads()}
    else await key(right)
    await clock(delays[i])
    await expect({screen:'hustle',focus:i+1,tick:start.tick})
    await shot(clip)
  }
  await key(right)
  await expect({screen:'hustle',focus:0})
  await key(back)
  await expect({screen:'chooser',focus:4})
  console.log('Nine defense previews, pause, exact frame stepping, keyboard, mouse and pad passed.')
}
async function celebrations(){
  await home()
  await key(next,next,next,ok,prev,ok)
  const start=await expect({screen:'celebrations',focus:0})
  const pixels=()=>page.evaluate(()=>document.querySelector('canvas').toDataURL())
  const idle=await pixels()
  await clock(55)
  const jumped=await pixels()
  assert.ok(jumped!==idle,'the jump should animate')
  await shot('double-pump')
  await key(ok)
  const paused=await pixels()
  await clock(51)
  assert.ok((await pixels())===paused,'the pose should hold while paused')
  await page.mouse.click(596,231)
  await clock(78)
  await expect({screen:'celebrations',focus:1})
  await shot('mouse-ears')
  await key(right);await clock(118)
  await expect({focus:2})
  await shot('boulder-roll')
  await pads([]);await pads([15]);await pads([]);await clock(76)
  await expect({focus:3})
  await shot('high-five')
  await pads()
  for(let i=4;i<13;i++){
    await key(right);await clock(i===12?98:i===10?113:i===9?62:55)
    await expect({screen:'celebrations',focus:i,tick:start.tick})
    if(i===8)await shot('los-vatos')
    if(i===9)await shot('fnphtw')
    if(i===10)await shot('chair-toss')
    if(i===11)await shot('double-point')
    if(i===12)await shot('baby-oil')
  }
  await key(right)
  await expect({screen:'celebrations',focus:0})
  await key(back)
  await expect({screen:'chooser',focus:5})
  console.log('All thirteen celebrations, pause, keyboard, mouse, gamepad and returning to the booth passed.')
}
async function openBooth(){
  await home()
  await key(next,next,next,ok)
  await page.waitForFunction(()=>window.advance(0).replays!=='',undefined,{polling:30,timeout:3000})
  return expect({screen:'chooser',focus:0})
}
async function replays(classic,league){
  const state=await openBooth()
  assert.ok(Number(state.replays)>=2 && Number(state.replays)<=3)
  await shot('booth')
  await key(ok)
  await expect({screen:'replay',frame:0})
  await clock(326)
  await expect({frame:326,tick:0})
  await key('Space',right)
  await clock(22)
  await expect({frame:328})
  await key(left,'z')
  await expect({zoom:'on',frame:326})
  await shot('booth-zoom')
  await key('z','e')
  await expect({frame:1526})
  await key('q')
  await expect({frame:326})
  await page.mouse.click(319,454)
  await clock(12)
  await expect({frame:Math.round(classic/2)})
  await shot('booth-game')
  await page.mouse.click(614,454)
  await expect({frame:classic})
  await key(ok)
  await clock(122)
  await expect({frame:122})
  await key('r',next,ok)
  await page.mouse.click(614,454)
  await expect({screen:'replay',frame:league,tick:0})
  await key(back)
  await expect({screen:'chooser',focus:1})
  console.log('Completed Classic and League replays survived a reload. Step, skip, scrub, zoom and restart passed.')
}
async function practice(){
  await home()
  await page.mouse.click(110,291)
  await expect({screen:'lessons'})
  await key(ok)
  const start=await expect({screen:'game',lesson:'playing'})
  const saved=await prefs()
  await down('h')
  assert.equal((await clock(120)).tick,start.tick,'drill must wait for input')
  await up('h')
  assert.deepEqual(await prefs(),saved,'practice must not silently change training cues')
  await key('k')
  await clock(24,true)
  await expect({lesson:'miss'})
  await shot('retry')
  await key(ok)
  await expect({lesson:'playing',tick:start.tick})
  for(let i=0;i<10;i++){
    if(i===0){
      await down('i');await clock(210,true);await up('i')
    }
    if(i===1 || i===4){
      await down('j');await clock(325,true);await up('j')
    }
    if(i===2){
      await down('w','d','l');await clock(26,true)
      await shot('arc-rising')
      await clock(28,true)
      await shot('arc-green')
      await up('w','d','l')
    }
    if(i===3){
      await down('k','i');await clock(150,true);await up('k','i')
    }
    if(i===5){
      await down('i');await clock(146,true);await up('i')
    }
    if(i===6){
      await down('l');await clock(66,true);await up('l')
    }
    if(i===7){
      await down('ShiftLeft','k');await clock(2,true);await up('k','ShiftLeft')
      await clock(56,true)
      await shot('kick-timing')
      await key('i');await clock(6,true)
      await shot('kick-three')
    }
    if(i===8){
      await down('ShiftLeft','i');await clock(4,true)
      await expect({status:'half',holder:0})
      await shot('leg-catch')
      await clock(48,true)
      await shot('spens')
      await up('i','ShiftLeft')
    }
    if(i===9){
      await key('k');await clock(10,true)
      await expect({lesson:'miss',score:'0-0'})
      await key('g')
      await key('i');await clock(30,true)
      await shot('self-header')
    }
    await clock(300,true)
    await expect({lesson:'success'})
    if(i>=7)await expect({score:i===7?'3-0':'2-0',finish:['kick','spens','header'][i-7]})
    if(i===3)await shot('practice')
    await key(ok)
  }
  for(const [finish,score] of [['shot',1],['self',2],['kick',3],['tip',1],['header',3],['bar',0]]){
    await expect({screen:'game',lesson:'playing',tick:0})
    for(const [k,tick] of [['Space',45],['j',137],['i',272]]){
      await key(k)
      await clock(180,true)
      await expect({tick,lesson:'playing'})
    }
    if(finish==='header')await shot('guided')
    if(finish==='shot'){
      await page.mouse.click(264,246)
      await clock(62,true)
      await shot('one-point-arc')
    }
    else if(finish==='self')await key('i')
    else if(finish==='kick'){
      await down('ShiftLeft','k');await clock(2,true);await up('k','ShiftLeft')
      await clock(80,true)
      await expect({tick:330,lesson:'playing'})
      await key('i')
    }
    else{
      await key('k')
      await clock(32,true)
      await expect({tick:282})
      if(finish==='bar')await down('a')
      await key(finish==='tip'?'l':'i')
    }
    await clock(220,true)
    if(finish==='bar')await up('a')
    await expect({lesson:'success',score:score+'-0'})
    if(finish==='kick'||finish==='self')await expect({finish:finish==='kick'?'kick':'header'})
    await key(finish==='bar'?ok:'g')
  }
  await expect({screen:'lessons'})
  console.log('All eleven drills including ground Spens, timed low kick, self header and guided finishes passed.')
}
// This uses Quick Game, the default CPU and the actual opening shot.
// The same key timings produce different outcomes with only the aim changed.
async function signature(){
  for(const run of ['skip','bar','auto','blur','pad','off']){
    const bar=run==='bar'
    await home()
    if(run==='off')await key(prev,ok,...Array(6).fill(prev),left,back,next)
    await key(ok,ok,'l')
    await clock(186)
    await expect({phase:'stoppage',possession:0,players:1})
    await key(ok)
    await down('Space');await clock(11);await up('Space');await clock(34)
    await down('j');await clock(50);await up('j');await clock(10)
    // The current starters recover the knee pop on tick 461. Pass just after the catch.
    await down('i');await clock(158);await up('i');await clock(15)
    await expect({status:'live',holder:0,tick:464})
    await down('k');await clock(7);await up('k');await clock(3)
    if(bar)await down('a')
    await down('i');await clock(47)
    await expect({tick:521,holder:'',controlled:'0,'})
    if(run==='skip')await shot('quick-header')
    await clock(13);await up('i')
    if(bar)await up('a')
    await clock(50)
    if(bar)await expect({score:'0-0',notice:'OFF THE BAR'})
    else {
      const goal=await expect({score:'3-0',phase:'stoppage',finish:'header',screen:run==='off'?'game':'replay'})
      if(run!=='off'){
        await expect({highlight:'HEADER'})
        await clock(122)
        await expect({screen:'replay',tick:goal.tick,clock:goal.clock,score:'3-0'})
        if(run==='skip'){
          await shot('highlight')
          await key(back)
          await expect({screen:'game',tick:goal.tick,clock:goal.clock})
        }else if(run==='blur'){
          await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
          await expect({screen:'pause',tick:goal.tick,clock:goal.clock})
          await key(back)
        }else if(run==='pad'){
          await pads([]);await pads([0]);await pads([])
          await expect({screen:'game',tick:goal.tick})
        }else await clock(215)
        await expect({screen:'game',phase:'stoppage',clock:goal.clock,score:'3-0'})
      }
    }
    if(bar || run==='skip')await shot(bar?'quick-bar':'quick-goal')
    if(run==='skip'&&!bar){
      const scored=await clock()
      await clock(78)
      await expect({screen:'game',phase:'stoppage',score:'3-0',clock:scored.clock})
      await shot('celebration-match')
      await expect({callout:'FIRST POINTS'})
      await shot('broadcast-first')
      await key('r')
      await page.mouse.click(553,454)
      await expect({screen:'replay',clock:scored.clock})
      await shot('celebration-replay')
      await key(back)
    }
  }
  console.log('Quick Game keyboard header and bar finish, half-speed replay, skip, pad, focus loss, auto-return and disabled highlights passed.')
}
async function solo(){
  await home()
  await key(ok,ok)
  await expect({screen:'game',phase:'opening',players:1,mode:'league'})
  await shot('opening')
  await down('l');await clock(66);await up('l')
  await clock(120)
  const opening=await expect({phase:'stoppage',possession:0})
  await key('c')
  await expect({screen:'game',tick:opening.tick,score:opening.score,possession:0})
  await key('t')
  const before=await expect({screen:'sub',tab:0})
  await key(next,ok)
  await shot('bench')
  await key(back)
  await expect({screen:'sub',lineup:before.lineup})
  await key(next,ok,next,next,ok)
  const changed=await expect({screen:'sub'})
  assert.notEqual(changed.lineup,before.lineup)
  assert.ok(changed.lineup.includes('8'))
  await key(ok,ok)
  await expect({screen:'game',phase:'inbound'})
  await key('c')
  await expect({screen:'game'})
  await key('Space')
  await clock(40)
  await down('j');await clock(52);await up('j')
  await clock(12)
  await down('i');await clock(128);await up('i')
  const live=await expect({screen:'game',phase:'play'})
  await shot('rally')
  await key('r')
  await expect({screen:'replay'})
  await clock(90)
  await key(back)
  await expect({screen:'game',tick:live.tick})
  await key('b',right)
  await expect({screen:'stats',tab:1})
  await key(back,back)
  const paused=await expect({screen:'pause'})
  assert.equal((await clock(400)).tick,paused.tick)
  await key(back)
  await expect({screen:'game',tick:live.tick})
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await expect({screen:'pause'})
  await key(back)
  await quit()
  console.log('Solo opening, timeout, substitution, self-entry, replay, focus loss and pause passed.')
}
async function local(){
  await home()
  await key(next,ok,ok)
  await expect({players:2,screen:'game',phase:'opening'})
  await pads([],[])
  await pads([3],[])
  await clock(66)
  await pads([],[])
  await clock(120)
  await expect({phase:'stoppage'})
  await pads([1],[])
  await clock(2)
  await pads([],[])
  const entered=await expect({phase:'inbound',controlled:'0,2'})
  await pads([],[1]);await clock(2);await pads([],[])
  await expect({controlled:'0,3'})
  await pads([])
  const disconnect=await expect({screen:'pause'})
  assert.equal((await clock(120)).tick,disconnect.tick)
  await pads([9]);await pads([])
  await expect({screen:'game'})
  await clock(2) // Sample the neutral pad between the last two B presses.
  await pads([1]);await clock(2);await pads([])
  await expect({controlled:entered.controlled})
  await key('Space')
  await clock(30)
  await shot('local')
  await pads([])
  await pads([8])
  await expect({screen:'replay'})
  await pads([]);await pads([1]);await pads([])
  await expect({screen:'game'})
  await pads()
  await expect({screen:'pause'})
  await key(back)
  await quit()
  console.log('Local versus, two simulated pads, disconnect pause and keyboard plus one pad passed.')
}
// Consecutive inbound delays count toward the team award. The third call
// against the same side must present shooter selection to the other seat.
async function penaltySequence(){
  await home()
  await key(next,ok,ok)
  await down('l');await clock(66);await up('l')
  await clock(120);await key(ok)
  await expect({phase:'inbound',possession:0})
  for(let i=0;i<5;i++){
    await clock(963)
    await expect({phase:'stoppage',call:'technical',possession:i%2})
    if(i===0){
      await key('c')
      await expect({screen:'game',phase:'stoppage',call:'technical'})
      await key('k')
      await clock(2)
      await expect({phase:'stoppage',call:'technical'})
      await key('Numpad1')
      await clock(2)
      await expect({phase:'inbound',possession:0,call:''})
      await clock(963)
      await expect({call:'technical'})
    }
    await key(i%2?'k':'Numpad2')
    await clock(2)
    if(i<4)await expect({phase:'inbound',possession:1-i%2})
  }
  await expect({screen:'throws',possession:1,focus:0})
  await key(back)
  await expect({screen:'pause'})
  await key(back);await clock(2)
  await expect({screen:'throws'})
  await key(next,next,ok)
  const before=await expect({screen:'sub',tab:1})
  await key(next,ok,next,ok)
  assert.notEqual((await clock()).lineup,before.lineup)
  assert.ok((await clock()).lineup.includes('7'))
  await key(ok)
  await expect({screen:'throws'})
  await key(prev,prev,ok)
  await expect({screen:'game',phase:'freeThrow',possession:1})
  await down('Numpad3');await clock(66);await up('Numpad3')
  await clock(115)
  await expect({screen:'game',phase:'stoppage',score:'0-1'})
  await quit()
  console.log('Decline, five accepted calls, bench, shooter selection and a P2 free throw passed.')
}
// The Mice have no human cursor on defense in this solo match. Count
// their cyan dashes on the trampoline rather than relying on a state flag.
async function forwarding(){
  await home()
  await key(prev,ok,next,next,next,next,next,right,back,next,ok)
  await key(next,right,next,left,prev,prev,ok,ok)
  await expect({court:'titans',phase:'inbound',holder:3,broadcast:'',tick:0})
  const countBlue=(pending=false)=>page.evaluate(pending=>{
    const p=document.querySelector('canvas').getContext('2d').getImageData(90,195,354,220).data
    let n=0
    const [r,g,b]=pending?[255,249,221]:[96,237,255]
    for(let i=0;i<p.length;i+=4) if(p[i]===r&&p[i+1]===g&&p[i+2]===b)n++
    return n
  },pending)
  await clock(288)
  await expect({tick:288,holder:3})
  const pre=await countBlue()
  await shot('forward-hold')
  await clock(1)
  await expect({tick:289,holder:''})
  const post=await countBlue()
  await shot('forward-pass')
  console.log('Blue line core pixels before/after CPU release',pre,post)
  assert.ok(pre>140&&post>140)
  // A regular pass arrives sooner than the old lob. Check every loose
  // frame, then the landing dots on the receiving player's airborne catch.
  let frames=1
  for(;frames<90;frames++){
    const state=await clock(1)
    if(state.holder!==''){
      assert.equal(state.holder,'2')
      assert.ok(await countBlue(true)>60,'missing predicted landing on reception')
      break
    }
    assert.ok(await countBlue()>100,'forwarding line vanished at tick '+state.tick)
  }
  assert.ok(frames>=25&&frames<90,'expected a full pass and catch')
  await key('r')
  await expect({screen:'replay'})
  await clock(5)
  await key(back)
  console.log('Forwarding line visible across all',frames,'loose-ball frames and reception.')
}
// Start from the normal title menu and play out short quarters. Never
// inject a period, roster, clock or score into the running game.
async function quarterSubs(duo){
  await home()
  await key(prev,ok,left,left,left,left,next,next,next,next,next,right)
  await expect({screen:'options',focus:5})
  if(!duo){await clock(55);await shot('ben-option')}
  if(duo)await key(...Array(6).fill(next),left) // broadcast off
  await key(back)
  await home(false)
  if(duo)await key(next)
  await key(ok,ok)
  await expect({tick:0,screen:'game',players:duo?2:1,phase:'inbound',possession:0,holder:1,clock:1800,
    broadcast:duo?'':'pregame'})
  if(!duo)await key(ok)
  await expect({tick:0,broadcast:'',score:'0-0',controlled:duo?'1,2':'1,'})
  const settings=await prefs()
  assert.equal(settings.benny,true)
  if(!duo)await shot('ben-rule')
  // The clock stays frozen through Ben's inbound until the ball hits the trampoline.
  await clock(96)
  await expect({phase:'inbound',possession:0,holder:1,clock:1800})
  if(duo){
    await key('t',next,ok)
    await expect({screen:'benWarning',focus:0,holder:1,clock:1800})
    await key(next,ok)
    await expect({screen:'sub',holder:1,focus:0})
    await key(ok,back)
    await expect({screen:'game',phase:'inbound',holder:4,controlled:'4,2',lineup:'0,4,2,3',clock:1800})
    await shot('ben-timeout-replacement')
  }
  await key('k')
  await clock(4)
  await expect({phase:'play',score:'0-0',clock:1800})
  for(let q=1;q<=3;q++){
    if(duo && q>=2){
      // Disable during Q2, then enable during Q3. Neither change may
      // interrupt the current inbound or switch the controlled player.
      const {lineup,holder,controlled,score,tick,clock:time,possession}=await clock()
      await key(back,prev,prev,prev,ok,...Array(5).fill(next),right)
      await expect({screen:'options',focus:5})
      assert.equal((await prefs()).benny,q===3)
      await shot(q===2?'ben-off-next-quarter':'ben-on-next-quarter')
      await key(back,back)
      await expect({screen:'game',phase:'inbound',period:q,lineup,holder,controlled,score,tick,clock:time,possession})
    }
    for(let i=0;i<150;i++){
      const state=await clock(96)
      if(state.screen==='interval')break
      if(state.screen==='replay'||state.screen==='throws'){await key(ok);continue}
      assert.equal(state.screen,'game')
      if(state.phase==='inbound')await key(state.possession==='0'?'k':'Numpad2')
      // Make the first trampoline contact instead of bobbling in place.
      if(state.phase==='play' && state.status==='half'){
        const kick=state.possession==='0'?'i':'Numpad5'
        await down(kick);await clock(24);await up(kick)
      }
      if(state.phase==='stoppage')await key(ok)
      if(state.phase==='freeThrow'){
        const k=state.possession==='0'?'l':'Numpad3'
        await down(k);await clock(66);await up(k)
      }
    }
    const end=await expect({screen:'interval',phase:'period',period:q,clock:0,focus:0,broadcast:duo?'':'interval'})
    await clock(600)
    const frozen={tick:end.tick,period:q,clock:0,score:end.score}
    await expect({...frozen,screen:'interval',lineup:end.lineup})
    if(q===1){
      await shot(duo?'subs-local':'quarter-menu')
      if(duo){await page.mouse.click(470,421);await clock()}
      else await key(right,ok)
      await expect({...frozen,screen:'sub',tab:0})
      if(!duo)await shot('quarter-bench')
      await key(next,ok)
      await expect({...frozen,screen:'benWarning',focus:0,lineup:'0,1,2,3'})
      await shot('ben-interval-warning')
      await key(ok)
      await expect({screen:'sub',lineup:'0,1,2,3'})
      await key(prev,ok,ok)
      let after=await expect({...frozen,screen:'sub',tab:0,lineup:'4,1,2,3'})
      if(duo){
        // Ben is now the first row. His replacement starts Q2 even if
        // we reopen the bench to adjust the other side before starting.
        await key(next,ok)
        await expect({...frozen,screen:'benWarning',focus:0})
        await key(next,ok,ok)
        await expect({...frozen,screen:'sub',lineup:'4,0,2,3'})
        await key(back,'t')
        await expect({...frozen,screen:'sub',lineup:'4,0,2,3'})
        await key(right,ok,ok)
        after=await expect({...frozen,screen:'sub',tab:1,lineup:'4,0,5,3'})
      }
      await key(back)
      await expect({...frozen,screen:'interval',focus:0,lineup:after.lineup})
      await key(ok)
      // The CPU takes its own Q2 substitution after the user leaves the bench.
      await expect({lineup:duo?after.lineup:'4,1,2,7'})
    }else if(q===2){
      await key('t')
      await expect({...frozen,screen:'sub'})
      await key(back)
      await pads([]);await pads([2]);await pads([])
      await expect({...frozen,screen:'sub'})
      await pads([1]);await pads([]);await pads([0]);await pads([])
    }else{
      await key(back)
      await expect({...frozen,screen:'pause'})
      await key(back)
      await expect({...frozen,screen:'interval'})
      await page.mouse.click(164,420);await clock()
    }
    const holder=duo?[0,5,1][q-1]:1
    await expect({screen:'game',period:q+1,broadcast:'',clock:1800,phase:'inbound',holder,possession:duo&&q===2?1:0,score:end.score})
    if(duo)await expect({lineup:q===3?'4,1,5,3':'4,0,5,3'})
    if(!duo&&q===1)await shot('ben-q2')
    assert.deepEqual((await prefs()).lineups,settings.lineups)
  }
  console.log((duo?'Two seats with in-game Ben Rule changes':'Solo Q2 through Q4')+' passed quarter subs, clock, saved starters and Ben Rule inbounds.')
}
async function mirrorWin(team,name){
  // Use the same club in both seats to check its victory screen either way.
  await home()
  const turns=teams.length-team
  await key(ok,next,...Array(turns).fill(left),next,...Array(turns+1).fill(left),next,right,next,next,left,next,ok)
  await expect({players:0,screen:'game',mode:'classic'})
  const p=await prefs()
  assert.deepEqual([p.home,p.away],[team,team])
  for(let part=0;part<14;part++)if((await clock(120*90)).screen==='result')break
  const {tick,score}=await expect({screen:'result',phase:'final',broadcast:'victory'})
  await clock(100)
  await shot(name+'-victory')
  await clock(220)
  await expect({screen:'paper',tick,score})
  await key(ok,ok)
  await expect({screen:'stats',tab:0})
  await shot(name+'-stats')
  await key(back,prev,prev,ok)
  await expect({screen:'game',phase:'opening',score:'0-0',period:1,tick:0})
  console.log(name+' win, newspaper, box score and rematch passed.')
}
async function jackLoss(){
  // The Kings and Jackracker each have a Jack. Whichever team loses,
  // its chair sequence must finish before the victory lineup and paper.
  await home()
  await key(ok,next,right,right,next,...Array(6).fill(right),next,right,next,next,left,next,ok)
  await expect({players:0,screen:'game',mode:'classic'})
  const p=await prefs()
  assert.deepEqual([p.home,p.away],[2,7])
  for(let part=0;part<14;part++)if((await clock(120*90)).screen==='result')break
  const {tick,score}=await expect({screen:'result',phase:'final'})
  await clock(110)
  await shot('jack-loss')
  await clock(230)
  await expect({screen:'result',tick,score})
  await shot('jack-victory')
  await clock(190)
  await expect({screen:'paper',tick,score})
  await clock(95)
  await shot('jack-paper')
  await pads([]);await pads([0]);await pads([])
  await clock(600)
  await expect({screen:'result',tick,score})
  await key(back)
  await expect({screen:'home'})
  console.log('Chair toss, victory lineup and a single postgame paper passed on the same final score.')
}
async function fullMatch(classic){
  await home()
  if(!classic && !values.full){
    await key(prev,ok,left,left,left,left,back,next)
  }
  await key(ok,prev,left)
  if(classic)await key(prev,prev,right,next,next)
  await key(next,ok)
  const opening=await expect({players:0,screen:'game',phase:'opening',mode:classic?'classic':'league'})
  let state
  if(!classic){
    let rotated=false
    for(const period of [1,2,3]){
      for(let n=0;n<450;n++){
        state=await clock(96)
        if(state.broadcast==='interval')break
        if(!rotated && state.screen==='game' && state.lineup!==opening.lineup &&
          ['inbound','play','freeThrow'].includes(state.phase)){
          await shot('cpu-subs')
          rotated=true
        }
      }
      const stopped=await expect({broadcast:'interval',phase:'period',period,clock:0})
      await clock(112)
      await expect({phase:'period',period,clock:0,score:stopped.score})
      await shot(period===2?'broadcast-half':'broadcast-q'+period)
      // Preserve the actual CPU exhibition length on the full test.
      if(values.full)await clock(365)
      else if(period===1)await key(ok)
      else if(period===2){await pads([]);await pads([0]);await pads([])}
      else {await page.mouse.click(565,27);await clock()}
      await expect({period:period+1,broadcast:'',score:stopped.score})
    }
    assert.ok(rotated,'CPU exhibition should bring a reserve onto the court')
  }
  for(let part=0;part<14;part++){
    state=await clock(120*90)
    if(state.screen==='result')break
    assert.ok(state.screen==='game' || state.screen==='replay' && state.highlight)
  }
  await expect({screen:'result',phase:'final',broadcast:'victory'})
  const [a,b]=state.score.split('-').map(Number)
  assert.ok(a!==b)
  if(classic)assert.ok(Math.max(a,b)>=7 && Math.abs(a-b)>=2)
  else assert.ok(Number(state.period)>=4 && Number(state.clock)===0)
  const label=classic?'classic':'league'
  await shot(label+'-final')
  await clock(312)
  await expect({screen:'paper'})
  await shot(label+'-paper-slap')
  await clock(100)
  await shot(label+'-paper')
  await key(ok)
  await expect({screen:'result'})
  await key(ok)
  await expect({screen:'stats',tab:0})
  await shot(label+'-stats')
  await key(right,back,prev,prev,ok)
  await expect({screen:'game',phase:'opening',score:'0-0',period:1,tick:0})
  await expect({broadcast:'pregame'})
  await key(ok)
  await clock(120)
  await expect({screen:'game',tick:120})
  await quit()
  console.log(label+' exhibition finished '+state.score+' in '+state.tick+' ticks. Stats and a clean rematch passed.')
  return Number(state.tick)
}
try{
  console.log('Offline '+values.browser+' '+browser.version())
  await broadcast()
  await settings()
  await assistChoices()
  await manualSwitching()
  await gameplay()
  await rosters()
  await throwbacks()
  await expansion()
  await mouseControls()
  await newsTour()
  await crowd()
  await hustle()
  await celebrations()
  assert.equal((await openBooth()).replays,'0')
  await key(ok)
  await expect({screen:'chooser',focus:0})
  await shot('booth-empty')
  await practice()
  await signature()
  await solo()
  await local()
  await penaltySequence()
  await forwarding()
  await quarterSubs(false)
  await quarterSubs(true)
  const league=await fullMatch(false),classic=await fullMatch(true)
  await replays(classic,league)
  if(values.full)await jackLoss()
  if(values.full)await mirrorWin(13,'kruck')
  if(values.full)await mirrorWin(9,'vatos')
  if(values.full)await mirrorWin(16,'bobcats')
  assert.deepEqual(requests,[])
  assert.deepEqual(errors,[])
  console.log('No external requests or browser errors. Captures in '+directory+'.')
}catch(error){
  console.error('Current display',await page.evaluate(()=>({...document.querySelector('canvas').dataset})).catch(()=>null))
  await shot('failure').catch(()=>{})
  throw error
}finally{
  await browser.close()
}
