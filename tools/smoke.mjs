/** Offline integration tests for the actual standalone file. Uses stock browser
 * events and the displayed state. No direct access to the engine or referee.
 * node tools/smoke.mjs [--browser=msedge] [--evidence] [--full] [--multiplayer] */
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {mkdir,writeFile} from 'node:fs/promises'
import {newsPages} from '../src/ui/updates.ts'
import {teams} from '../src/fixture.ts'
import {teamCelebrations} from '../src/art/teamCelebrations.ts'

const {values}=parseArgs({options:{
  browser:{type:'string',default:'chrome'},evidence:{type:'boolean'},full:{type:'boolean'},
  multiplayer:{type:'boolean'},practice:{type:'boolean'},news:{type:'boolean'},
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
const passDefend=async()=>{await page.mouse.click(310,240,{button:'right'});return clock()}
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

async function multiplayer(){
  await home()
  await shot('title')
  await key('r')
  await shot('v21-news')
  await key(back,next,ok)
  await expect({screen:'online',multiplayer:'versus',focus:0})
  await shot('online-home')
  // Browse all room formats without opening a network connection.
  for(const format of ['coop','duos','versus']){
    await key(right)
    await expect({screen:'online',multiplayer:format})
    await shot('online-'+format)
  }
  await key(prev)
  await expect({screen:'online',focus:1})
  await key(ok)
  await expect({screen:'join'})
  const input=page.getByRole('textbox',{name:'Room code or invite link'})
  assert.equal(await input.inputValue(),'')
  await page.screenshot({path:directory+'/online-join.png'})
  await input.fill('BAD')
  await key(ok)
  const failed=await expect({screen:'join',network:''})
  assert.match(failed.roomError,/code or invite link/i)
  await input.fill('ABCDEF')
  await expect({screen:'join',roomError:''})
  await key(back)
  await expect({screen:'online',focus:1})
  assert.ok(await input.isHidden())
  await key(next)
  await expect({screen:'online',focus:0})
  await key(next)
  await expect({screen:'online',focus:1})
  await key(back)
  await expect({screen:'home'})
  await key(prev,ok)
  await expect({screen:'matchup',players:1,focus:5})
  // Repeated taps on one side should select it, never toggle both off.
  for(const [x,players] of [[160,0],[160,0],[57,1],[57,1]]){
    await page.mouse.click(x,400)
    await expect({screen:'matchup',players,focus:4})
  }
  for(const [command,players] of [[right,0],[right,0],[left,1],[left,1],[ok,0],[ok,1]]){
    await key(command)
    await expect({screen:'matchup',players,focus:4})
  }
  await shot('quick-solo')
  await key(next,ok,ok)
  await expect({screen:'game',players:1,seats:'',broadcast:''})
  await quit()
  await key(ok,prev,right)
  await shot('quick-cpu')
  await key(next,ok,ok)
  await expect({screen:'game',players:0,seats:'',broadcast:''})
  console.log('Private room formats and exclusive Solo / CPU vs CPU selections passed.')
}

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
  await key(ok,ok)
  await pads([]);await pads([0]);await pads([])
  await expect({players:1,screen:'game',tick:0,broadcast:''})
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
  await key(prev,ok,...Array(6).fill(prev))
  await expect({screen:'options',focus:10})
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
  await key(left,next,left,next,right,next,right,next,right,next,right,next,left,next,left,next,right)
  await key(next,ok)
  await expect({screen:'remap',focus:0})
  await key(ok,'h')
  await key('Tab')
  await expect({tab:1})
  await key(ok)
  await pads([4]);await pads([])
  await key(back,back)
  const data=await prefs()
  assert.equal(data.labels[0],'yard')
  assert.deepEqual([data.config.quarter,data.config.overtime,data.benny],[90,45,true])
  assert.ok(!data.config.assisted && !data.training && !('bricks' in data.config) && data.mute)
  assert.deepEqual([data.ambience,data.music,data.effects],[.7,.3,.7])
  assert.equal(data.autoBindings.keys[0],'KeyH')
  assert.equal(data.autoBindings.pad[0],4)
  await home(false)
  await key(ok,ok)
  await expect({screen:'game',clock:90*120,tick:0,phase:'inbound',holder:1,possession:0})
  // A remapped H acts only on the game, even when training is off.
  await key('h')
  assert.deepEqual(await prefs(),data)
  await key('F1',right,right)
  await expect({screen:'controls',tab:2})
  await key(ok,prev,ok)
  assert.equal((await prefs()).autoBindings.keys[0],'KeyW')
  assert.equal((await prefs()).autoBindings.pad[0],12)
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
  await key(ok)
  await shot('assistance')
  // Kicking is one row above Spens, the last item.
  await key(prev,prev,prev,left,back)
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
  assert.deepEqual((await prefs()).config.assists,{shooting:false,kicking:false,catching:false})
  await key(prev,prev,ok)
  assert.equal((await prefs()).config.assists,undefined)
  assert.equal((await prefs()).config.assisted,true)
  await key(back,back,back)
  await expect({screen:'game',tick:0})
  console.log('Individual assists saved across reload, pause, mouse and gamepad. All-assist reset passed.')
}
async function automaticSwitching(){
  await home()
  await key(ok,ok,'l')
  await clock(186)
  await key(ok)
  await expect({phase:'inbound',holder:0,controlled:'0,'})
  await passDefend()
  await clock(54)
  await expect({phase:'play',holder:1,controlled:'1,'})
  await down('u');await clock(1);await up('u')
  await expect({holder:1,controlled:'1,'})
  await key(back,prev,prev,prev,ok,prev)
  await expect({screen:'options',focus:15})
  await key(right)
  const data=await prefs()
  assert.ok(!('manualSwitch' in data))
  assert.deepEqual(data.autoBindings.mouse,[-1,-1,-1,-1,2,0,-1,-1])
  assert.equal(data.autoBindings.keys[7],'KeyQ')
  console.log('Right-click passed, control followed the catch and Options saved only the current actions.')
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
  await key(prev,ok,prev)
  await expect({screen:'options',focus:15})
  await key(left)
  assert.equal((await prefs()).ndlNews,false)
  await key(right,prev)
  await expect({screen:'options',focus:14})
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
  await key(prev,ok,next,next,next,next,right,back,next,ok,next,next,ok)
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
  // Confirm the away team's saved replacement in a solo game.
  await home(false)
  await key(ok,next,next,ok,next,ok,next,next,ok)
  await expect({screen:'benWarning',focus:0})
  await key(next,ok)
  await expect({screen:'lineup',tab:1})
  const saved=await prefs()
  assert.deepEqual(saved.lineups[1][0],[0,3])
  assert.equal(saved.benBench[1][0],1)
  await key(back,prev,prev,ok,ok)
  await expect({screen:'game',players:1,phase:'inbound',holder:3,possession:1,controlled:'0,'})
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
  await page.mouse.click(342,271)
  await clock(1)
  await expect({screen:'game',phase:'opening',broadcast:'',holder:0})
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
  await key(prev,ok,...Array(9).fill(next),ok)
  await expect({screen:'remap',tab:0})
  await key(...Array(5).fill(next),ok)
  await page.mouse.click(200,151,{button:'right'})
  await clock()
  const b=(await prefs()).autoBindings
  assert.equal(b.mouse[5],2)
  assert.equal(b.mouse[4],-1)
  assert.equal(b.keys[5],'KeyL')
  await shot('mouse-controls')
  await home(false)
  await key(ok,ok)
  await page.mouse.down({button:'right'})
  await clock(66)
  await page.mouse.up({button:'right'})
  await clock(120)
  await expect({phase:'stoppage',possession:0})
  await key('F1',ok,ok)
  await page.mouse.click(200,151,{button:'middle'})
  assert.equal((await prefs()).autoBindings.mouse[0],1)
  assert.equal((await prefs()).autoBindings.mouse[5],2)
  await key(ok,'Delete')
  assert.equal((await prefs()).autoBindings.mouse[0],-1)
  console.log('Mouse rebinding, capture focus, reload and unbind passed.')
}
async function newsTour(){
  await home()
  const prefsBefore=await prefs()
  const last=newsPages-1
  assert.equal(newsPages,18)
  const notes=i=>expect({screen:'news',court:'',focus:0,tab:0,newsPage:i})
  await key('r')
  await notes(0)
  await shot('v21-news')
  await key('e')
  await notes(0)
  for(let i=0;i<=last;i++){
    if(i)await key(next)
    await notes(i)
    const pictures=await page.locator('#game').evaluate(canvas=>{
      const c=canvas.getContext('2d')
      return [133,238,343].map(y=>{
        const data=c.getImageData(20,y,160,90).data
        return new Set(new Uint32Array(data.buffer)).size
      })
    })
    assert.ok(pictures.every(n=>n>3),'Missing story picture on page '+(i+1))
    if(i===1)await shot('v21-winterdome')
    if(i>=2&&!values.evidence)await shot(i===2?'v20-news':'v20-news-'+(i-2))
  }
  await page.mouse.click(120,410)
  await notes(last)
  for(const [forward,backward] of [[next,prev],[right,left]]){
    await key(forward)
    await notes(0)
    await key(backward)
    await notes(last)
  }
  await page.mouse.click(600,103)
  await notes(0)
  await page.mouse.click(490,103)
  await notes(last)
  await key(ok)
  await notes(0)
  await key(back)
  await expect({screen:'home',focus:0})
  await page.mouse.click(320,467)
  await notes(0)
  await key(back)
  await pads([])
  for(const [id,i] of [[3,0],[14,last],[15,0],[2,0],[13,1],[12,0],[0,1]]){
    await pads([id]);await pads([])
    await notes(i)
  }
  await pads([1]);await pads([])
  await expect({screen:'home',focus:0})
  await pads()
  assert.deepEqual(await prefs(),prefsBefore)
  console.log("All What's New pages passed keyboard, mouse and pad checks without changing settings.")

  // Venue previews are still available in Quick Game's court picker.
  await key(ok,'c','r')
  await expect({screen:'tour',court:'mice'})
  await shot('full-court')
  await key(left)
  await expect({screen:'tour',court:'winterdome'})
  await shot('winterdome')
  await key(left)
  await expect({screen:'tour',court:'hills'})
  await shot('sleepy-hills')
  await key(left)
  await expect({screen:'tour',court:'school'})
  await shot('midville-elementary')
  await key(left,left)
  await expect({screen:'tour',court:'farm'})
  const drain=()=>page.evaluate(()=>Array.from(document.querySelector('canvas').getContext('2d')
    .getImageData(16,258,65,83).data))
  const bills=await drain()
  await clock(42)
  assert.notDeepEqual(await drain(),bills,'Bills should flutter into the Berry Farm drain')
  await shot('money-down-the-drain')
  await key(right,right,right,right,right,right)
  await expect({screen:'tour',court:'bdt'})
  await shot('lower-triangles')
  await key(right,right,right)
  await expect({screen:'tour',court:'river'})
  await key(back,back,back)
  await expect({screen:'home',focus:0})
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
    'graveyard','sharks','farm','junkyard','school','hills','winterdome']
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
    if(court==='school'||court==='hills'||court==='winterdome'){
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
  for(let i=4;i<13+teamCelebrations.length;i++){
    await key(right);await clock(i===12?98:i===10?113:i===9?62:55)
    await expect({screen:'celebrations',focus:i,tick:start.tick})
    if(i===8)await shot('los-vatos')
    if(i===9)await shot('fnphtw')
    if(i===10)await shot('chair-toss')
    if(i===11)await shot('double-point')
    if(i===12)await shot('baby-oil')
    if(i>=13)await shot('team-'+teamCelebrations[i-13][0])
  }
  await key(right)
  await expect({screen:'celebrations',focus:0})
  await key(back)
  await expect({screen:'chooser',focus:5})
  console.log('All celebrations, pause, keyboard, mouse, gamepad and returning to the booth passed.')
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
  await expect({screen:'lessons',focus:0,practice:12,timingHelp:true})
  await clock(148)
  await shot('practice-menu')
  await key(right)
  await expect({practice:6})
  await key(left,ok)
  const move=await expect({screen:'game',lesson:'playing',practice:12})
  const saved=await prefs()
  await passDefend()
  assert.equal((await clock(120)).tick,move.tick,'wrong input must leave the lesson ready')
  await shot('practice-correction')
  await down('d')
  await clock(200,true)
  await up('d')
  await expect({lesson:'success',completed:1})
  await shot('practice-movement')
  await key(ok)
  const start=await expect({lesson:'playing',practice:0})
  assert.equal((await clock(120)).tick,start.tick,'drill must wait for input')
  assert.deepEqual(await prefs(),saved,'practice must not silently change training cues')
  const drillTicks=[0,0,41,41,57,61,0,0,0,69,54,41]
  const points=[0,0,1,2,2,3,0,0,0,1,1,1]
  for(const [i,ticks] of drillTicks.entries()){
    await expect({screen:'game',lesson:'playing'})
    if(i===0){
      // Follow the displayed clock and ball state. The first mat contact
      // starts the clock, the knee makes it live, then the hands recover it.
      // One press must carry the whole move through the first new bounce.
      await key('e')
      const moments=[
        ['drop',s=>s.holder==='' && s.status!=='live'],
        ['mat',s=>Number(s.clock)<Number(start.clock) && s.status!=='live'],
        ['knee',s=>s.status==='live' && s.holder===''],
        ['catch',s=>s.status==='live' && s.holder==='0'],
        ['resume',s=>s.lesson==='success'],
      ]
      let state=await clock()
      for(const [name,reached] of moments){
        for(let n=0;n<320 && state.lesson==='playing' && !reached(state);n++)state=await clock(1,true)
        assert.ok(reached(state),'pop-up never reached '+name+' at tick '+state.tick)
        await shot('practice-pop-'+name)
      }
    }else if(i===6){
      await down('d');await clock(2,true);await up('d')
      await expect({lesson:'playing',controlled:'0,'})
    }else if(ticks===0)await passDefend()
    else{
      const two=i===3||i===4
      if(two)await down('q')
      else await page.mouse.down()
      const rise=Math.floor(ticks/2)
      await clock(rise,true)
      if(i===2)await shot('arc-rising')
      await clock(ticks-rise+60,true)
      const green=await expect({green:true})
      assert.equal((await clock(140)).tick,green.tick,'help must wait in green')
      await shot('practice-meter-'+i)
      if(two)await up('q')
      else await page.mouse.up()
      if(i===10||i===11){
        await clock(11,true)
        await shot(i===10?'practice-alley':'practice-rack')
      }
    }
    await clock(320,true)
    await expect({lesson:'success',score:points[i]+'-0'})
    if(i===6)await expect({controlled:'1,',holder:3})
    await key(ok)
  }
  await expect({lesson:'playing',practice:13,completed:13})
  await key('e')
  await clock(400,true)
  await shot('practice-combo-pass')
  await passDefend()
  await clock(200,true)
  await shot('practice-combo-shoot')
  await page.mouse.down()
  await clock(250,true)
  await expect({green:true})
  await page.mouse.up()
  await clock(360,true)
  await expect({lesson:'success',score:'1-0',completed:14})
  await shot('practice-finish')
  await key(ok)
  await expect({screen:'lessons',completed:14})
  await key('e')
  await home(false)
  await key(next,next,ok)
  await expect({screen:'lessons',completed:14,timingHelp:false})
  await shot('practice-complete')
  await key(next,next,next,ok)
  await page.mouse.down()
  await clock(5)
  await page.mouse.up()
  await clock(600)
  await expect({lesson:'miss',green:false})
  await shot('retry')
  await key('Tab')
  await expect({screen:'lessons',focus:3})
  await key(ok)
  await page.mouse.down()
  await clock(41)
  await page.mouse.up()
  await clock(320)
  await expect({lesson:'success',score:'1-0'})
  // A controller can change the pace, take a shot, retry and return to the same lesson.
  await key('Tab')
  const padTap=async id=>{await pads([id]);await pads([])}
  await padTap(2)
  await expect({screen:'lessons',timingHelp:true,focus:3})
  await padTap(0)
  await expect({screen:'game',practice:2})
  await pads([3])
  await clock(100,true)
  await expect({green:true})
  await shot('practice-controller')
  await pads([])
  await clock(320,true)
  await expect({lesson:'success',score:'1-0'})
  await padTap(2)
  await expect({lesson:'playing',score:'0-0'})
  await padTap(9)
  await expect({screen:'pause'})
  await padTap(13)
  await padTap(13)
  await padTap(0)
  await expect({screen:'lessons',focus:3})
  await pads()
  console.log('All 14 lessons passed, including wrong input, assisted releases, persistence, controller and real-time shooting.')
}
// This uses Quick Game, the default CPU and the actual opening shot.
// Release timing selects a clean goal or a bar rebound.
async function signature(){
  for(const run of ['skip','bar','auto','blur','pad','off']){
    const bar=run==='bar'
    await home()
    if(run==='off')await key(prev,ok,...Array(5).fill(prev),left,back,next)
    await key(ok,ok,'l')
    await clock(186)
    await expect({phase:'stoppage',possession:0,players:1})
    await key(ok)
    // Pass to Ben, then time a ground kick off the mat. Five ticks
    // early hits the bar, while a green release scores three.
    await passDefend()
    await clock(54)
    await expect({holder:1,controlled:'1,'})
    await down('l')
    await clock(bar?56:61)
    if(run==='skip')await shot('quick-kick')
    await up('l')
    await clock(bar?140:134)
    if(bar)await expect({score:'0-0',notice:'OFF THE BAR'})
    else {
      const goal=await expect({score:'3-0',phase:'stoppage',finish:'kick',screen:run==='off'?'game':'replay'})
      if(run!=='off'){
        await expect({highlight:'KICK'})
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
  console.log('Quick Game ground kick and bar finish, half-speed replay, skip, pad, focus loss, auto-return and disabled highlights passed.')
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
  await key('e')
  await clock(165)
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
// Track the forwarding line drawn on the mat, including the pass.
async function forwarding(){
  await home()
  await key(prev,ok,next,next,next,next,right,back,next,ok)
  await key(next,right,next,left,prev,prev,ok,ok)
  await expect({court:'titans',phase:'inbound',holder:3,broadcast:'',tick:0})
  const countBlue=(pending=false)=>page.evaluate(pending=>{
    const p=document.querySelector('canvas').getContext('2d').getImageData(90,195,354,220).data
    let n=0
    const [r,g,b]=pending?[255,249,221]:[96,237,255]
    for(let i=0;i<p.length;i+=4) if(p[i]===r&&p[i+1]===g&&p[i+2]===b)n++
    return n
  },pending)
  // Give the away CPU a Pass First plan for a reproducible reception.
  await key('F4',right,next,next,ok)
  await clock(281)
  await expect({tick:281,holder:3})
  const pre=await countBlue()
  await shot('forward-hold')
  await clock(1)
  await expect({tick:282,holder:''})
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
async function quarterSubs(){
  await home()
  await key(prev,ok,left,left,left,left,next,next,next,next,right)
  await expect({screen:'options',focus:4})
  await clock(55);await shot('ben-option')
  await key(back)
  await home(false)
  await key(ok,ok)
  await expect({tick:0,screen:'game',players:1,phase:'inbound',possession:0,holder:1,clock:1800,broadcast:'pregame'})
  await key(ok)
  await expect({tick:0,broadcast:'',score:'0-0',controlled:'1,'})
  const settings=await prefs()
  assert.equal(settings.benny,true)
  await shot('ben-rule')
  // The clock stays frozen through Ben's inbound until the ball hits the trampoline.
  await clock(96)
  await expect({phase:'inbound',possession:0,holder:1,clock:1800})
  await passDefend()
  await clock(4)
  await expect({phase:'play',score:'0-0',clock:1800})
  for(let q=1;q<=3;q++){
    for(let i=0;i<150;i++){
      const state=await clock(96)
      if(state.screen==='interval')break
      if(state.screen==='replay'||state.screen==='throws'){await key(ok);continue}
      assert.equal(state.screen,'game')
      if(state.phase==='inbound' && state.possession==='0')await key('e')
      if(state.phase==='play' && state.possession==='0'){
        if(state.status!=='live')await key('e')
        else if(state.holder){await down('l');await clock(40);await up('l')}
      }
      if(state.phase==='stoppage')await key(ok)
      if(state.phase==='freeThrow' && state.possession==='0'){
        await down('l');await clock(66);await up('l')
      }
    }
    const end=await expect({screen:'interval',phase:'period',period:q,clock:0,focus:0,broadcast:'interval'})
    await clock(600)
    const frozen={tick:end.tick,period:q,clock:0,score:end.score}
    await expect({...frozen,screen:'interval',lineup:end.lineup})
    if(q===1){
      await shot('quarter-menu')
      await key(right,ok)
      await expect({...frozen,screen:'sub',tab:0})
      await shot('quarter-bench')
      await key(next,ok)
      await expect({...frozen,screen:'benWarning',focus:0,lineup:'0,1,2,3'})
      await shot('ben-interval-warning')
      await key(ok)
      await expect({screen:'sub',lineup:'0,1,2,3'})
      await key(prev,ok,ok)
      const after=await expect({...frozen,screen:'sub',tab:0,lineup:'4,1,2,3'})
      await key(back)
      await expect({...frozen,screen:'interval',focus:0,lineup:after.lineup})
      await key(ok)
      // The CPU takes its own Q2 substitution after the user leaves the bench.
      await expect({lineup:'4,1,2,7'})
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
    await expect({screen:'game',period:q+1,broadcast:'',clock:1800,phase:'inbound',holder:1,possession:0,score:end.score})
    if(q===1)await shot('ben-q2')
    assert.deepEqual((await prefs()).lineups,settings.lineups)
  }
  console.log('Solo Q2 through Q4 passed quarter subs, clock, saved starters and Ben Rule inbounds.')
}
async function mirrorWin(team,name){
  // Use the same club in both seats to check its victory screen either way.
  await home()
  const turns=teams.length-team
  await key(ok,next,...Array(turns).fill(left),next,...Array(turns+1).fill(left),next,right,next,next,right,next,ok)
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
  await key(ok,next,right,right,next,...Array(6).fill(right),next,right,next,next,right,next,ok)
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
  await key(ok,prev,right)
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
async function offlineModes(){
  await broadcast()
  await settings()
  await assistChoices()
  await automaticSwitching()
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
  await forwarding()
  await quarterSubs()
  const league=await fullMatch(false),classic=await fullMatch(true)
  await replays(classic,league)
  if(values.full)await jackLoss()
  if(values.full)await mirrorWin(13,'kruck')
  if(values.full)await mirrorWin(9,'vatos')
  if(values.full)await mirrorWin(16,'bobcats')
}
try{
  console.log('Offline '+values.browser+' '+browser.version())
  if(values.news)await newsTour()
  else if(values.practice)await practice()
  else {
    await multiplayer()
    if(!values.multiplayer)await offlineModes()
  }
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
