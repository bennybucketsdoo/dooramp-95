// HTTP and WebSocket adapter for the shared room hub.
import { createServer } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import { createHub } from './hub.ts'
import { protocol, socketPath } from './protocol.ts'

type Options={html:Buffer; countdownMs?:number; origins?:string; clock?:()=>number}

// Only the copy served by this process should default to its WebSocket endpoint.
function roomPage(html:Buffer){
  const source=html.toString()
  const end=source.search(/<\/head\s*>/i)
  if(end<0 || /<meta\b[^>]*\sname\s*=\s*["']?dooramp-relay(?=["'\s/>])/i.test(source.slice(0,end)))return html
  return Buffer.from(source.slice(0,end)+'<meta name="dooramp-relay" content="self">'+source.slice(end))
}

function allowedOrigins(value:string){
  const origins=new Set<string>()
  for(const entry of value.split(',')){
    const raw=entry.trim()
    if(raw==='null'){origins.add(raw);continue}
    const url=new URL(raw)
    if(!['http:','https:'].includes(url.protocol) || ![url.origin,url.origin+'/'].includes(raw))
      throw Error('ROOM_ORIGINS must contain complete origins without paths')
    origins.add(url.origin)
  }
  return origins
}

export function createRoomServer({html,countdownMs,origins,clock}:Options){
  const allowed=origins==null?undefined:allowedOrigins(origins)
  html=roomPage(html)
  const hub=createHub({countdownMs,clock})
  const http=createServer((req,res)=>{
    const path=req.url?.split('?')[0]
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    if(req.method!=='GET' && req.method!=='HEAD')return res.writeHead(405).end()
    if(path==='/health')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({protocol}))
    if(path==='/favicon.ico')return res.writeHead(204).end()
    if(path!=='/' && path!=='/dooramp-95.html')return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':html.length})
    res.end(html)
  })
  const sockets=new WebSocketServer({server:http,path:socketPath,maxPayload:1024*1024,perMessageDeflate:false,
    verifyClient:({origin}:{origin:string})=>!allowed || allowed.has(origin)})
  const pendingPong=new WeakSet<WebSocket>()
  sockets.on('connection',ws=>{
    const connection=hub.attach(ws)
    ws.on('pong',()=>pendingPong.delete(ws))
    ws.on('error',()=>ws.terminate())
    ws.on('message',(raw,binary)=>{
      if(binary || !Buffer.isBuffer(raw)){ws.close(1008,'Invalid traffic');return}
      connection.receive(raw.toString())
    })
    ws.on('close',connection.disconnect)
  })
  const heartbeat=setInterval(()=>{
    for(const ws of sockets.clients){
      if(pendingPong.has(ws)){ws.terminate();continue}
      pendingPong.add(ws)
      ws.ping()
    }
  },10_000)
  return {
    http,
    close(){
      clearInterval(heartbeat)
      hub.close()
      sockets.close()
      http.closeAllConnections()
      http.close()
    },
  }
}
