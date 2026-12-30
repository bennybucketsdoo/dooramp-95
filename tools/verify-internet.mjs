// node tools/verify-internet.mjs [path to standalone HTML] [--quick] [--local | --relay-only]
// Default: use the game's normal PeerJS service. --local replaces only discovery
// and disables external ICE servers. Chrome still creates real WebRTC channels.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { WebSocketServer } from 'ws'

const {values,positionals}=parseArgs({allowPositionals:true,options:{quick:{type:'boolean'},local:{type:'boolean'},'relay-only':{type:'boolean'}}})
const relayOnly=values['relay-only']
assert.ok(!(values.local && relayOnly),'A TURN test requires live discovery')
const file=resolve(positionals[0]??'Release/Dooramp 95.html')
const download=pathToFileURL(file).href,html=await readFile(file)
assert.ok(!html.includes('<meta name="dooramp-relay"'),'Verify the default build without --relay')
const out='test-results/internet'
await mkdir(out,{recursive:true})

// Static website only. It must not offer a Dooramp room service.
const site=createServer((req,res)=>{
  if(req.url==='/favicon.ico')return res.writeHead(204).end()
  if(req.url!=='/' && req.url!=='/dooramp-95.html')return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(html)
})

// A private, test-only PeerJS signaling fixture. Only SDP and ICE messages are
// exchanged here. The browser host owns the room, clock, inputs and game data.
function discovery(){
  const server=new WebSocketServer({server:site,path:'/peerjs'})
  const peers=new Map()
  let offers=0,answers=0
  server.on('connection',(ws,request)=>{
    const src=new URL(request.url,'http://localhost').searchParams.get('id')
    const send=(socket,message)=>{if(socket?.readyState===1)socket.send(JSON.stringify(message))}
    if(!src || peers.has(src)){send(ws,{type:'ID-TAKEN'});ws.close();return}
    peers.set(src,ws)
    send(ws,{type:'OPEN'})
    ws.on('error',()=>ws.terminate())
    ws.on('close',()=>peers.delete(src))
    ws.on('message',data=>{
      const {type,payload,dst}=JSON.parse(data.toString())
      if(!['OFFER','ANSWER','CANDIDATE','LEAVE'].includes(type))return
      const other=peers.get(dst)
      if(!other){
        if(type==='OFFER')send(ws,{type:'EXPIRE',src:dst})
        return
      }
      if(type==='OFFER')offers++
      if(type==='ANSWER')answers++
      send(other,{type,src,dst,payload})
    })
  })
  return {
    async install(page){
      await page.route('**/*',route=>{
        const u=new URL(route.request().url())
        if(u.origin===origin || ['file:','blob:','data:'].includes(u.protocol))return route.continue()
        if(u.pathname.endsWith('/peerjs/id'))
          return route.fulfill({body:randomUUID(),headers:{'access-control-allow-origin':'*'}})
        return route.abort()
      })
      await page.addInitScript(local=>{
        window.WebSocket=class extends WebSocket{
          constructor(url,...rest){
            const u=new URL(url)
            if(!u.pathname.endsWith('/peerjs'))throw Error('Unexpected socket path '+u.pathname)
            super(local+'/peerjs'+u.search,...rest)
          }
        }
        window.RTCPeerConnection=class extends RTCPeerConnection{
          constructor(config){super({...config,iceServers:[]})}
          setConfiguration(config){super.setConfiguration({...config,iceServers:[]})}
          createDataChannel(...args){
            const channel=super.createDataChannel(...args)
            window.dropInternet=()=>channel.close()
            return channel
          }
        }
      },origin.replace(/^http:/,'ws:'))
    },
    verify(){
      const expected=values.quick?2:7 // Versus and Co-op guests reconnect, then three duos guests.
      assert.ok(offers>=expected && answers>=expected,'Expected each guest to negotiate a new channel')
    },
    close(){
      for(const ws of server.clients)ws.terminate()
      server.close()
    },
  }
}

const fixture=values.local?discovery():undefined
site.listen(0,'127.0.0.1')
await once(site,'listening')
const origin='http://127.0.0.1:'+site.address().port
const web=origin+'/dooramp-95.html'
let browser
const errors=[]
const state=p=>p.locator('#game').evaluate(c=>({...c.dataset}))
const shot=(p,name)=>p.screenshot({path:out+'/'+name+'.png'})
const key=async(p,...keys)=>{for(const k of keys)await p.keyboard.press(k)}
const down='ArrowDown',right='ArrowRight',ok='Enter',back='Escape'
async function wait(p,fields,timeout=25000){
  await p.waitForFunction(f=>Object.entries(f).every(([k,v])=>
    document.querySelector('#game')?.dataset[k]===String(v)),fields,{timeout})
  assert.deepEqual(errors,[])
}
async function open(url){
  // browser.newPage creates a separate browser context for every device.
  const p=await browser.newPage({viewport:{width:640,height:480}})
  p.on('pageerror',e=>errors.push(e.message))
  const sockets=[]
  p.on('websocket',socket=>sockets.push(new URL(socket.url()).hostname))
  // Downloads upgraded from a previous version may still have a saved address.
  // It must not change how they create or join an ordinary private room.
  if(fixture && url===download)await p.addInitScript(()=>{
    localStorage.setItem('dooramp95.rooms.v1','http://127.0.0.1:1')
  })
  if(fixture)await fixture.install(p)
  if(relayOnly)await p.addInitScript(()=>{
    window.RTCPeerConnection=class extends RTCPeerConnection{
      constructor(config){
        super({...config,iceTransportPolicy:'relay'})
        this.addEventListener('icecandidate',e=>{
          if(e.candidate?.type==='relay')window.gotRelay=true
        })
      }
    }
  })
  await p.goto(url)
  await wait(p,{screen:url.includes('#join=')?'join':'home'})
  assert.equal(sockets.length,0,'Opening the game or invite must not contact a room service')
  return p
}
async function join(p,value,code,seat){
  if(value!==undefined){
    await key(p,down,ok,down,ok)
    await wait(p,{screen:'join'})
    await p.locator('#room-entry').fill(value)
  }else assert.equal(await p.locator('#room-entry').inputValue(),code)
  await key(p,ok)
  await wait(p,{screen:'room',room:code,seat})
}
async function advance(p,from){
  await p.waitForFunction(t=>Number(document.querySelector('#game').dataset.tick)>t+24,from,{timeout:10000})
}
async function run(mode){
  const duos=mode==='duos'
  const host=await open(duos?web:download)
  await key(host,down,ok)
  if(mode==='versus'){
    await wait(host,{screen:'online',focus:0})
    await shot(host,'online')
    await key(host,down)
    await wait(host,{screen:'online',focus:1})
    await key(host,down)
    await wait(host,{screen:'online',focus:0})
  }
  await key(host,...(duos?[right,right]:mode==='coop'?[right]:[]),ok)
  await wait(host,{screen:'room',members:1,seat:0,multiplayer:mode})
  const code=(await state(host)).room
  assert.match(code,/^[A-Z2-9]{6}$/)
  await host.mouse.click(555,101)
  await wait(host,{screen:'invite'})
  const invite=await host.locator('#room-entry').inputValue()
  assert.equal(invite,duos?web+'#join='+code:code)
  await shot(host,mode+'-invite')
  await key(host,back)
  await wait(host,{screen:'room'})
  const guest=await open(duos?download:origin)
  await join(guest,invite,code,1)
  const players=[host,guest]
  if(duos){
    const linked=await open(invite)
    await join(linked,undefined,code,2)
    const byCode=await open(origin)
    await join(byCode,code,code,3)
    players.push(linked,byCode)
  }
  const n=players.length
  await Promise.all(players.map(p=>wait(p,{members:n})))
  if(relayOnly)for(const p of players)assert.equal(await p.evaluate(()=>window.gotRelay),true,'Missing TURN candidate')
  await Promise.all(players.map(p=>p.mouse.click(146,389)))
  await wait(host,{ready:n})
  await shot(host,mode+'-ready')
  await host.mouse.click(460,384)
  await Promise.all(players.map((p,seat)=>wait(p,{screen:'game',seat,network:'playing',hosting:p===host,score:'0-0'})))
  const start=await Promise.all(players.map(state))
  await Promise.all(players.map((p,i)=>advance(p,+start[i].tick)))
  for(const player of start){
    assert.equal(player.court,start[0].court)
    assert.equal(player.lineup,start[0].lineup)
    assert.equal(player.holder,start[0].holder)
  }
  await host.keyboard.down('l')
  await host.waitForTimeout(500)
  await host.keyboard.up('l')
  await Promise.all(players.map(p=>p.waitForFunction(()=>
    document.querySelector('#game').dataset.phase!=='opening',null,{timeout:6000})))
  await shot(guest,mode+'-game')
  if(mode==='versus'){
    const before=+(await state(host)).tick
    await guest.reload()
    await wait(guest,{screen:'home'})
    await host.waitForFunction(()=>document.querySelector('#game').dataset.seats.split(',')[1]==='cpu',null,{timeout:15000})
    await key(guest,down,ok,down,ok)
    await wait(guest,{screen:'join'})
    assert.ok((await guest.locator('#room-entry').inputValue()).includes(code))
    await key(guest,ok)
    await wait(guest,{screen:'game',seat:1,network:'playing',hosting:false,room:code})
    await host.waitForFunction(()=>document.querySelector('#game').dataset.seats.split(',')[1]!=='cpu',null,{timeout:10000})
    await advance(guest,before)
    await shot(guest,'rejoined')
    console.log('Guest refresh, CPU cover and return to the live match passed')
  }
  if(mode==='coop' && fixture){
    const before=+(await state(host)).tick
    await guest.evaluate(()=>window.dropInternet())
    await wait(host,{seats:'0,cpu'})
    await wait(guest,{network:'playing',seat:1,seats:'0,1'})
    await wait(host,{seats:'0,1'})
    await advance(guest,before)
    console.log('Co-op data channel drop and automatic rejoin passed')
  }
  // A fresh connection needs a round trip and the next shared latency update.
  await guest.waitForFunction(()=>document.querySelector('#game').dataset.ping!=='',null,{timeout:6000})
  const before=await state(guest)
  assert.ok(before.ping!=='' && Number(before.ping)>=0)
  if(mode==='coop'){
    await key(host,back)
    await wait(host,{screen:'remotePause'})
    await key(host,'ArrowUp')
    await wait(host,{focus:5})
    await key(host,ok)
    await wait(host,{screen:'online',room:'',hosting:false})
  }else if(duos)await host.close()
  else await host.reload()
  await wait(guest,{network:'countdown',migrating:true,seat:1,hosting:true,room:code})
  const frozen=await state(guest)
  await shot(guest,mode+'-handoff')
  await guest.waitForTimeout(370)
  assert.equal((await state(guest)).tick,frozen.tick,'clock must freeze for migration')
  assert.ok(+frozen.tick>=+before.tick)
  const others=players.slice(1)
  await Promise.all(others.map((p,i)=>wait(p,{network:'playing',migrating:false,seat:i+1,hosting:i===0,room:code})))
  await Promise.all(others.map(p=>advance(p,+frozen.tick)))
  if(duos)await wait(guest,{seats:'cpu,1,2,3'})
  if(mode==='versus'){
    await wait(host,{screen:'home'})
    await key(host,down,ok,down,ok)
    await wait(host,{screen:'join'})
    assert.ok((await host.locator('#room-entry').inputValue()).includes(code))
    await key(host,ok)
    await wait(host,{screen:'game',seat:0,network:'playing',hosting:false,room:code})
    await advance(host,+frozen.tick)
    console.log('Former host rejoined the match as a guest')
  }
  for(const p of players)if(!p.isClosed())await p.close()
  console.log(mode,n+' separate profiles, invitation, ping, shared ticks, paused host transfer and resume passed')
}

try{
  console.log('Dooramp internet rooms using '+(fixture?'loopback signaling and local ICE':'default PeerJS signaling'))
  if(relayOnly)console.log('Testing only relayed WebRTC candidates')
  browser=await chromium.launch({channel:process.env.DOORAMP_BROWSER??'chrome',headless:true,args:['--disable-gpu']})
  await run('versus')
  if(!values.quick){
    await run('coop')
    await run('duos')
  }
  fixture?.verify()
  assert.deepEqual(errors,[])
}catch(error){
  for(const [index,context] of (browser?.contexts()??[]).entries()){
    const p=context.pages()[0]
    if(!p || p.isClosed())continue
    console.error('Browser',index,await state(p).catch(()=>({})))
    await shot(p,'failure-'+index).catch(()=>{})
  }
  console.error('Browser errors',errors)
  throw error
}finally{
  await browser?.close()
  fixture?.close()
  site.closeAllConnections()
  site.close()
}
