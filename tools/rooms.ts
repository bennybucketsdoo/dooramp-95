import { readFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { parseArgs } from 'node:util'
import { createRoomServer } from '../src/online/server.ts'
import { defaultPort, protocol } from '../src/online/protocol.ts'

const {values}=parseArgs({options:{
  lan:{type:'boolean'},port:{type:'string'},file:{type:'string',default:'Play/Dooramp 95.html'},
}})
const port=Number(values.port??process.env.PORT??defaultPort)
if(!Number.isInteger(port) || port<0 || port>65535)throw Error('Invalid port')
const server=createRoomServer({html:readFileSync(values.file),origins:process.env.ROOM_ORIGINS})
server.http.on('error',err=>{
  console.error('Could not start the room server.',err.message)
  server.close()
  process.exitCode=1
})
server.http.listen(port,values.lan?'0.0.0.0':'127.0.0.1',()=>{
  const address=server.http.address()
  if(!address || typeof address==='string')return
  const site=(host:string)=>'http://'+host+':'+address.port+'/'
  console.log('DOORAMP 95   v'+protocol)
  if(values.lan){
    console.log('Open the matching Wi-Fi address on each device, including the host.')
    for(const net of Object.values(networkInterfaces()).flat()){
      if(net && net.family==='IPv4' && !net.internal)console.log('  '+site(net.address))
    }
  }
  console.log('This computer only   '+site('127.0.0.1'))
  console.log('Choose Online > Host Game. Keep this window open while you play. Ctrl+C stops the server.')
})
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close())
