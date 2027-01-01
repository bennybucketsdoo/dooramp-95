// Run the shipped file and hosted site in separate browser profiles. The
// WebSocket fixture only exposes a way to drop the real connection mid-play.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, devices } from 'playwright-core'
import { winterdomeKey } from '../src/seasonSaves.ts'
import { createRoomServer } from '../src/online/server.ts'

const file=resolve(process.argv.slice(2).find(s=>!s.startsWith('--'))??'Release/Dooramp 95.html')
const server=createRoomServer({html:await readFile(file)})
server.http.listen(0,'127.0.0.1')
await once(server.http,'listening')
const origin='http://127.0.0.1:'+server.http.address().port
// Four headless canvas renderers can stall one another on the shared Windows
// GPU. Use software drawing for the fixture, keeping game and network clocks real.
const browser=await chromium.launch({channel:process.env.DOORAMP_BROWSER??'chrome',headless:true,args:['--disable-gpu']})
const out='test-results/rooms'
await mkdir(out,{recursive:true})
const errors=[]
const state=p=>p.locator('#game').evaluate(c=>({...c.dataset}))
const shot=(p,name)=>p.screenshot({path:out+'/'+name+'.png'})
const tickAfter=(p,t)=>p.waitForFunction(t=>+document.querySelector('#game').dataset.tick>t,t,{timeout:6500})
async function wait(p,fields,timeout=6500){
  try{
    await p.waitForFunction(f=>Object.entries(f).every(([k,v])=>document.querySelector('#game')?.dataset[k]===String(v)),fields,{timeout})
  }catch(e){
    await shot(p,'failure')
    console.error('Wanted',fields,'saw',await state(p),errors)
    throw e
  }
  assert.deepEqual(errors,[])
}
async function open(url,mobile=false){
  const p=await browser.newPage(mobile?{...devices['Pixel 5'],deviceScaleFactor:1}:{viewport:{width:640,height:480}})
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    window.WebSocket=class extends WebSocket{
      constructor(...args){super(...args);window.dropLink=()=>this.close()}
    }
  })
  await p.goto(url)
  await wait(p,{screen:url.includes('#room=')?'join':'home'})
  return p
}
const key=async(p,...keys)=>{for(const k of keys)await p.keyboard.press(k)}
const down='ArrowDown',up='ArrowUp',ok='Enter',back='Escape',right='ArrowRight'
const prefs=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('dooramp95.settings.v1')??'{}'))
const join=async(p,value)=>{
  await key(p,down,ok,down,ok)
  await wait(p,{screen:'join'})
  await p.locator('#room-entry').fill(value)
  await key(p,ok)
}
async function migrate(host,guest,code,leave){
  await tickAfter(guest,12)
  const before=await state(guest)
  if(leave){
    await key(host,back)
    await wait(host,{screen:'remotePause'})
    await key(host,up)
    await wait(host,{focus:5})
    await key(host,ok)
    await wait(host,{screen:'online',hosting:false})
  }else await host.close()
  const sameMatch={screen:'game',room:code,seat:1,seats:'cpu,'+before.seats.split(',')[1],hosting:true,teams:before.teams,
    lineup:before.lineup,court:before.court,overtime:before.overtime}
  await wait(guest,{...sameMatch,network:'countdown',migrating:true})
  const paused=await state(guest)
  assert.ok(+paused.tick>=+before.tick,'Migration must preserve the current game')
  await shot(guest,leave?'migration-leave':'migration-close')
  await guest.waitForTimeout(250)
  await wait(guest,{...sameMatch,migrating:true,tick:paused.tick,clock:paused.clock,score:paused.score})
  await wait(guest,{...sameMatch,network:'playing',migrating:false})
  await tickAfter(guest,+paused.tick)
  assert.ok(guest.workers().length>0)
  console.log(leave?'Host left the match':'Host tab closed','- match paused, P2 took over hosting and resumed in the same room')
}
async function run(mode,n){
  const host=await open(origin)
  await key(host,down,ok,...Array(['versus','coop','duos'].indexOf(mode)).fill(right),ok)
  await wait(host,{screen:'room',members:1,seat:0,multiplayer:mode})
  const code=(await state(host)).room
  assert.match(code,/^[A-Z2-9]{6}$/)
  await host.mouse.click(555,101)
  await wait(host,{screen:'invite'})
  const link=await host.locator('#room-entry').inputValue()
  assert.equal(link,origin+'/#room='+code)
  await shot(host,'invite')
  if(mode==='versus'){
    // Check both actions without replacing the developer's real clipboard.
    await host.evaluate(()=>{
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}})
    })
    await key(host,right,ok)
    await wait(host,{screen:'invite',focus:1})
    assert.equal(await host.evaluate(()=>window.copied),code)
    await host.mouse.click(162,342)
    assert.equal(await host.evaluate(()=>window.copied),link)
    // Unsupported clipboard API, as in some embeds. Copy only the code.
    await host.evaluate(()=>{
      navigator.clipboard.writeText=async()=>{throw Error('No clipboard access')}
      document.execCommand=()=>{window.copied=window.getSelection().toString();return true}
    })
    await host.mouse.click(458,342)
    assert.equal(await host.evaluate(()=>window.copied),code)
  }
  await key(host,back)
  // A fresh download gets the relay from the invite with no setup screen.
  const guest=await open(pathToFileURL(file).href)
  await join(guest,mode==='versus'?link.replace(code,code.toLowerCase()):link)
  await wait(guest,{screen:'room',room:code,seat:1})
  const players=[host,guest]
  if(n===4){
    const web=await open(link)
    assert.equal(await web.locator('#room-entry').inputValue(),code)
    await key(web,ok)
    await wait(web,{screen:'room',room:code,seat:2})
    const phone=await open(link,true)
    await phone.locator('[data-action="ok"]').tap()
    await wait(phone,{screen:'room',room:code,seat:3})
    players.push(web,phone)
    await shot(phone,'mobile')
  }
  await wait(host,{members:n})
  await guest.mouse.click(146,389)
  await wait(host,{ready:1})
  if(mode==='duos'){
    await guest.mouse.click(522,340)
    await wait(guest,{screen:'options',focus:0})
    await key(guest,down,down,down,down,ok)
    assert.equal((await prefs(guest)).mute,true)
    assert.equal((await prefs(host)).mute??false,false)
    await key(guest,back)
    await wait(guest,{screen:'room',focus:7,ready:1})
    await wait(host,{ready:1})
  }
  await host.mouse.click(300,157)
  await wait(guest,{teams:'1,1',ready:0})
  const away=mode==='duos'?players[2]:mode==='coop'?host:guest
  await away.mouse.click(608,159)
  await wait(host,{teams:'1,2'})
  await host.mouse.click(163,340)
  await wait(host,{screen:'roomSettings',overtime:60})
  await key(host,down,right)
  await host.waitForTimeout(125)
  await key(host,down,down,down,right)
  await Promise.all(players.map(p=>wait(p,{overtime:90})))
  await shot(host,'settings')
  await key(host,back)
  await wait(host,{screen:'room',focus:3})
  await Promise.all(players.map((p,i)=>i===3?p.locator('[data-action="ok"]').tap():p.mouse.click(160,388)))
  await wait(host,{ready:n})
  await shot(host,'ready-'+mode)
  await host.mouse.click(460,384)
  await Promise.all(players.map(p=>wait(p,{screen:'game',network:'countdown',tick:0,phase:'opening',holder:0})))
  await host.keyboard.down('l')
  if(mode==='versus')await shot(host,'countdown')
  await Promise.all(players.map(p=>wait(p,{screen:'game',network:'playing',score:'0-0'},12000)))
  assert.equal((await state(host)).hosting,'true')
  assert.equal((await state(guest)).hosting,'false')
  // The playing announcement precedes the first rendered tick, particularly
  // when the browser is rendering four independent profiles.
  await Promise.all(players.map(p=>tickAfter(p,12)))
  await host.keyboard.up('l')
  await wait(host,{holder:0,phase:'opening'})
  const opening=await Promise.all(players.map(state))
  for(const s of opening){
    assert.equal(s.court,opening[0].court)
    assert.equal(s.holder,opening[0].holder)
    assert.equal(s.lineup,opening[0].lineup)
    assert.equal(s.score,'0-0')
    assert.equal(s.overtime,'90')
    assert.match(s.ping,/^\d+$/,'Each seat should have a measured ping')
    assert.ok(+s.tick>0)
  }
  await shot(players.at(-1),'opening-'+mode)
  await host.keyboard.down('l')
  await host.waitForTimeout(500)
  await host.keyboard.up('l')
  await Promise.all(players.map(p=>p.waitForFunction(()=>document.querySelector('#game').dataset.phase!=='opening',null,{timeout:9000})))
  if(mode==='coop')await migrate(host,guest,code,true)
  if(mode==='duos'){
    await key(guest,back)
    await wait(guest,{screen:'remotePause'})
    const t=+(await state(host)).tick
    await key(guest,up,up,ok)
    await wait(guest,{screen:'options',focus:0})
    await key(guest,...Array(8).fill(down),ok)
    await wait(guest,{screen:'options',focus:8,overtime:90})
    assert.equal((await prefs(guest)).meter,false)
    assert.equal((await prefs(host)).meter??true,true)
    await shot(guest,'my-settings')
    await tickAfter(guest,t+30)
    assert.ok(+(await state(guest)).tick>t,'A local menu must not freeze anyone')
    await key(guest,back)
    await wait(guest,{screen:'remotePause',focus:4})
    await key(guest,back)
    await wait(guest,{screen:'game',network:'playing',seat:1})
    console.log('Guest sound and shot meter preferences are local and leave the room ready and the match running')
    await guest.evaluate(()=>window.dropLink())
    await wait(host,{seats:'0,cpu,2,3'})
    await wait(host,{seats:'0,1,2,3'})
    await wait(guest,{seat:1,seats:'0,1,2,3',network:'playing'})
    await shot(guest,'rejoined')
    const before=+(await state(host)).tick
    await guest.reload()
    await wait(guest,{screen:'home'})
    await wait(host,{seats:'0,cpu,2,3'})
    await key(guest,down,ok,down,ok)
    await wait(guest,{screen:'join'})
    assert.equal(await guest.locator('#room-entry').inputValue(),link)
    await key(guest,ok)
    await wait(guest,{screen:'game',seat:1,seats:'0,1,2,3',network:'playing'})
    assert.ok(+(await state(guest)).tick>before)
    await key(guest,back)
    await wait(guest,{screen:'remotePause'})
    await key(guest,up,ok)
    await wait(guest,{screen:'online'})
    await wait(host,{seats:'0,cpu,2,3',members:3})
    await key(guest,down,ok)
    await wait(guest,{screen:'join'})
    assert.equal(await guest.locator('#room-entry').inputValue(),'')
    console.log('Rejoined from a refreshed download, then gave up the seat with Leave Match')
  }
  assert.deepEqual(errors,[])
  for(const p of players)await p.close()
  console.log(mode,n+' independent profiles, ready reset, shared countdown, release and possession passed')
}
async function coach(){
  // Two browsers on the same configured game should only need a room code.
  const host=await open(origin),guest=await open(origin)
  await key(host,down,ok,right,ok)
  await wait(host,{screen:'room',multiplayer:'coop'})
  const code=(await state(host)).room
  await join(guest,code)
  await wait(guest,{screen:'room',seat:1})
  await host.mouse.click(163,340)
  await wait(host,{screen:'roomSettings'})
  await key(host,down,down,down)
  for(let i=0;i<4;i++){await key(host,'ArrowLeft');await host.waitForTimeout(100)}
  await key(host,back)
  await wait(host,{screen:'room',focus:3})
  await key(host,'ArrowUp','ArrowUp','ArrowUp',ok)
  await wait(guest,{ready:1})
  await key(guest,ok)
  await wait(host,{ready:2})
  await host.mouse.click(460,384)
  await wait(host,{screen:'game',network:'playing',captain:true,hosting:true})
  await wait(guest,{screen:'game',network:'playing',captain:false,hosting:false})
  assert.ok(host.workers().length>0)
  assert.equal(guest.workers().length,0)
  await key(host,'F4')
  await wait(host,{screen:'remotePlans'})
  await key(host,down,down,down,down)
  await wait(host,{focus:4})
  await shot(host,'plans')
  await key(host,ok)
  await wait(host,{screen:'remotePause'})
  await guest.waitForFunction(()=>document.querySelector('#game').dataset.tactics.startsWith('alley,'))
  await key(host,back)
  await wait(host,{screen:'game'})
  await host.keyboard.down('l')
  await host.waitForTimeout(500)
  await host.keyboard.up('l')
  await wait(host,{phase:'inbound',possession:0},30000)
  await key(host,'t')
  await wait(guest,{screen:'remotePause'})
  await wait(host,{screen:'remotePause'})
  const frozen=await state(host)
  assert.ok(+frozen.timeout>0)
  await shot(host,'timeout')
  await key(host,down,down,ok)
  await wait(host,{screen:'remoteSubs'})
  await key(host,down,ok)
  await wait(host,{screen:'remoteSubs',focus:0})
  await shot(host,'bench')
  await key(host,ok)
  for(const p of [host,guest])await wait(p,{screen:'remotePause',seats:'0,4',tick:frozen.tick})
  await key(host,'ArrowUp','ArrowUp',ok)
  await wait(guest,{screen:'game',timeout:'',seats:'0,4'})
  await wait(host,{screen:'game',timeout:'',seats:'0,4'})
  console.log('Team plans, shared timeout, substitute, position handoff and early resume passed')
  // The unattended portion is a CPU exhibition, using the same worker
  // commands as a handoff. Both browser profiles stay for rematch voting.
  // Speed up only this worker's clock, never write the score or game state.
  await host.workers()[0].evaluate(()=>{
    for(const seat of [0,1])
      self.dispatchEvent(new MessageEvent('message',{data:{type:'hostSeat',seat,connected:false}}))
    const now=performance.now.bind(performance),base=now()
    performance.now=()=>base+(now()-base)*5
  })
  let seenBreak=false
  const until=Date.now()+155_000
  let previous=0,report=0
  while(Date.now()<until){
    const s=await state(host)
    if(s.network==='final')break
    assert.equal(s.network,'playing','Lost match '+JSON.stringify(s))
    if(+s.period!==previous || Date.now()>report){
      console.log('Quarter',s.period,'tick',s.tick,'clock',s.clock,s.phase,s.score)
      previous=+s.period;report=Date.now()+20000
    }
    if(+s.interval>0 && !seenBreak){
      seenBreak=true
      await shot(host,'break')
    }
    await host.waitForTimeout(240)
  }
  assert.ok(seenBreak)
  await wait(guest,{screen:'remoteResult',network:'final'})
  await wait(host,{screen:'remoteResult',network:'final'})
  assert.equal((await state(host)).score,(await state(guest)).score)
  await key(host,ok)
  await wait(guest,{rematch:1})
  await shot(guest,'rematch')
  await key(host,ok)
  await wait(guest,{rematch:0})
  await key(guest,ok)
  await wait(host,{rematch:1})
  await key(host,ok)
  for(const p of [host,guest])await wait(p,{screen:'game',network:'countdown',room:code,rematch:0,score:'0-0',seats:'0,1',tick:0})
  await wait(guest,{network:'playing',phase:'opening',holder:0})
  console.log('Quarter breaks, final score, vote, withdrawal and unanimous rematch with reset teams passed')
  await migrate(host,guest,code,false)
  await guest.close()
}
async function checkWinterdome(hostWon){
  const host=await open(origin),guest=await open(pathToFileURL(file).href)
  // Give the title to exactly one of the independent browser profiles.
  const winner=hostWon?host:guest
  await winner.evaluate(key=>localStorage.setItem(key,'1'),winterdomeKey)
  await winner.reload()
  await wait(winner,{screen:'home'})
  await key(host,down,ok,ok)
  await wait(host,{screen:'room',members:1,seat:0})
  const code=(await state(host)).room
  await join(guest,origin+'/#room='+code)
  await wait(guest,{screen:'room',room:code,seat:1})
  await host.mouse.click(163,340)
  await wait(host,{screen:'roomSettings'})
  await key(host,down,'ArrowLeft')
  await host.waitForTimeout(350)
  await shot(host,hostWon?'winter-unlocked':'winter-locked')
  await key(host,back)
  await wait(host,{screen:'room',focus:3})
  for(const p of [host,guest])await p.mouse.click(160,388)
  await wait(host,{ready:2})
  await host.mouse.click(460,384)
  const court=hostWon?'winterdome':'hills'
  for(const p of [host,guest])await wait(p,{screen:'game',network:'playing',court},12000)
  if(hostWon)await migrate(host,guest,code,false)
  else await host.close()
  await guest.close()
  console.log('Title held by '+(hostWon?'host':'guest')+' • both loaded '+court)
}

try{
  if(process.argv.includes('--winterdome')){
    await checkWinterdome(false)
    await checkWinterdome(true)
  }else if(!process.argv.includes('--coaching')){
    await run('versus',2)
    await run('coop',2)
    await run('duos',4)
  }
  if(process.argv.includes('--coaching'))await coach()
  const guest=await open(origin)
  await join(guest,'ABCDEF')
  await wait(guest,{screen:'join',roomError:'Room not found or code expired'})
  await key(guest,back,back,'ArrowUp',ok,ok)
  await wait(guest,{screen:'game',network:''})
  console.log('Invalid code, offline fallback, CPU takeover and reconnect passed')
}finally{
  await browser.close()
  server.close()
}
