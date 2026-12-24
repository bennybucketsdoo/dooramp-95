// Headless art proof. Node 24 and native typed arrays only, no browser required.
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { Pixels } from '../src/art/pixels.ts'
import { paintBackyard } from '../src/art/backyards.ts'
import { paintEquipment, drawTowels } from '../src/art/equipment.ts'
import { drawPlayer } from '../src/art/players.ts'
import { fromScreen } from '../src/art/projection.ts'
import { openingFixture, playerAt, ballAt } from '../src/fixture.ts'
import { COURT } from '../src/preset.ts'
import { renderPixels } from '../src/art/scene.ts'
import { featured } from '../src/game/replay.ts'

function chunk(name, data) {
  const out=Buffer.alloc(12+data.length)
  out.writeUInt32BE(data.length)
  out.write(name,4)
  data.copy(out,8)
  out.writeUInt32BE(crc32(out.subarray(4,-4)),data.length+8)
  return out
}

function save(g,name) {
  const header=Buffer.alloc(13)
  header.writeUInt32BE(g.w)
  header.writeUInt32BE(g.h,4)
  header[8]=8
  header[9]=6
  const pixels=Buffer.from(g.a.buffer,g.a.byteOffset,g.a.byteLength)
  const row=g.w*4,scan=Buffer.alloc((row+1)*g.h)
  for(let y=0;y<g.h;y++) pixels.copy(scan,y*(row+1)+1,y*row,(y+1)*row)
  const file=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))])
  writeFileSync('scratch/art/'+name+'.png',file)
}

mkdirSync('scratch/art',{recursive:true})
const g=new Pixels()
paintBackyard(g,'mice')
save(g,'yard')
paintEquipment(g)
drawTowels(g,0)
save(g,'court')

const s=openingFixture()
const options={training:true,showMarkers:true,debug:false,replay:false}
renderPixels(g,s,options)
save(g,'opening')
const rally=openingFixture()
rally.tick=180;rally.phase='play';rally.status='live';rally.target=1
rally.players=[
  playerAt(0,-1.3,-3.1),playerAt(1,3.5,1.5),playerAt(2,-2.3,3.3),playerAt(3,1.5,3.8)
]
for(let i=0;i<4;i++){
  const p=rally.players[i]
  p.pose=['pass','header','run','block'][i]
  p.p.z=[1.3,2.1,.1,1.3][i]
  p.grounded=false
  p.v.x=[.3,-.2,6,-1][i]
  p.v.z=[-4,1,7,-7][i]
  p.face=[{x:.8,y:.6},{x:-.17,y:.985},{x:.74,y:-.67},{x:.6,y:-.8}][i]
}
rally.lines[0]=-2.84
rally.ball=ballAt(3.4,2.41,7.52)
rally.contacts=[{kind:'touch',action:'header',p:rally.ball.p,tick:177}]
renderPixels(g,rally,options)
save(g,'rally')
renderPixels(g,{...rally,court:'river'},options)
save(g,'river')
rally.events=[{kind:'score',tick:120}]
renderPixels(g,rally,options)
save(g,'cheer')
for(const bar of [false,true]){
  const {frames}=featured(bar)
  for(const f of frames){
    const hit=f.contacts.find(c=>c.tick===f.tick&&['goal','touch','bounce','release'].includes(c.kind))
    if(!hit)continue
    const action=hit.action??hit.surface
    if(bar&&action!=='bar')continue
    renderPixels(g,f,options)
    save(g,'play-'+action)
    console.log(f.tick,action)
    if(action==='bar')break
  }
}

const poses=['idle','run','knee','kick','shoot','clamp','spens','header','rear','bobble','miss','block','stumble','pass','steal','hold']
const stud=new Pixels(1024,576)
stud.a.fill(0xff3a2820)
for(let row=0;row<4;row++)for(let i=0;i<8;i++){
  const {x,y}=fromScreen(64+i*128,124+row*144)
  const p=playerAt((i+row)%4,x,y)
  const yaw=(row<2?i:row===2?3:1)*Math.PI/4
  p.face={x:COURT.sin*Math.cos(yaw)+COURT.cos*Math.sin(yaw),y:-COURT.cos*Math.cos(yaw)+COURT.sin*Math.sin(yaw)}
  p.pose=row===0?'idle':row===1?'run':poses[(row-2)*8+i]
  if(p.pose==='run')p.v.x=6.7
  drawPlayer(stud,p,s.teams[p.team],row===1?20:0,ballAt(0,0,0))
}
save(stud,'study')
if(process.argv.includes('--zoom')){
  const blowup=new Pixels(1536,1152)
  for(let y=0;y<blowup.h;y++)for(let x=0;x<blowup.w;x++)
    blowup.a[y*blowup.w+x]=stud.a[(y>>2)*stud.w+(x>>2)]
  save(blowup,'zoom')
}
if(process.argv.includes('--match')){
  const {createGame}=await import('../src/game/flow.ts')
  const {stepGame}=await import('../src/game/step.ts')
  const {frame}=await import('../src/game/model.ts')
  const game=createGame({humans:0,seed:1995}),seen=new Set()
  for(let i=0;i<3600;i++){
    stepGame(game)
    const shots=game.contacts.filter(c=>['release','touch','goal','catch'].includes(c.kind))
    for(const c of shots){
      const key=[c.kind,c.action,c.part].filter(Boolean).join('-')
      if(seen.has(key))continue
      seen.add(key)
      renderPixels(g,frame(game),options)
      save(g,key)
    }
  }
  console.log([...seen])
}
