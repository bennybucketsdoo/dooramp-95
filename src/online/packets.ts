// Ordered WebRTC data channels have smaller per-message limits than a full
// game snapshot. Bound memory before parsing JSON, including incomplete frames.
const payload=15*1024
const encode=new TextEncoder()
const decode=new TextDecoder('utf-8',{fatal:true})
export const maxPacket=1024*1024

export function sendPacket(text:string,write:(chunk:Uint8Array)=>void){
  const data=encode.encode(text)
  if(!data.length || data.length>maxPacket)throw Error('Invalid packet size')
  for(let index=0;index<data.length;index+=payload){
    const block=data.subarray(index,index+payload)
    const packet=new Uint8Array(block.length+1)
    packet[0]=index+block.length===data.length?1:0
    packet.set(block,1)
    write(packet)
  }
}

export function packetReader(limit:number){
  let parts:Uint8Array[]=[],size=0
  return (message:unknown)=>{
    if(!(message instanceof ArrayBuffer) || message.byteLength<2 || message.byteLength>payload+1)
      throw Error('Invalid data channel packet')
    const bytes=new Uint8Array(message),final=bytes[0],block=bytes.subarray(1)
    size+=block.length
    if(final>1 || !final && block.length!==payload || size>limit)throw Error('Invalid packet size')
    if(!final){parts.push(block);return}
    let data:Uint8Array=block
    if(parts.length){
      data=new Uint8Array(size)
      parts.forEach((part,i)=>data.set(part,i*payload))
      data.set(block,parts.length*payload)
      parts=[]
    }
    size=0
    return decode.decode(data)
  }
}
