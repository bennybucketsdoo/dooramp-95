// Reuse the exact server and game already packaged for Wi-Fi play.
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { protocol } from '../src/online/protocol.ts'

const stem=resolve('Release','Dooramp95-v'+protocol.replace(/\.0-(alpha|beta)\./,'-$1.'))
const source=stem+'-rooms.zip',destination=stem+'-host.zip'
const windows=process.platform==='win32'
const files=['server.cjs','dooramp-95.html','ws-LICENSE.txt']
const templates=['Dockerfile','.dockerignore','compose.yaml','Caddyfile','host.env.example']

await mkdir('scratch',{recursive:true})
const stage=await mkdtemp(resolve('scratch/host-'))
try{
  for(const name of files){
    const data=execFileSync(windows?'tar.exe':'unzip',[windows?'-xOf':'-p',source,name],
      {windowsHide:true,maxBuffer:16*1024*1024})
    if(name==='dooramp-95.html' && !data.equals(await readFile('Play/Dooramp 95.html')))
      throw Error('The rooms ZIP has a different game. Run npm run rooms:package first.')
    if(name==='server.cjs' && !data.includes(protocol))
      throw Error('The rooms ZIP has a different protocol. Run npm run rooms:package first.')
    await writeFile(join(stage,name),data)
  }
  for(const name of templates)await copyFile(join('tools/hosting',name),join(stage,name))
  await copyFile('docs/Hosting.md',join(stage,'Hosting.md'))
  const archive=join(stage,'package.zip')
  const entries=[...files,...templates,'Hosting.md']
  execFileSync(windows?'tar.exe':'zip',windows?['-a','-cf',archive,...entries]:['-q','-X',archive,...entries],
    {cwd:stage,windowsHide:true})
  const zip=await readFile(archive)
  if(zip.readUInt32LE(0)!==0x04034b50)throw Error('Expected a ZIP archive')
  await rename(archive,destination)
  console.log(destination,zip.length,'bytes')
}finally{
  await rm(stage,{recursive:true,force:true})
}
