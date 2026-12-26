// Pack the Node room service and the exact same HTML used for the download.
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { isBuiltin } from 'node:module'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { protocol } from '../src/online/protocol.ts'

const name='Dooramp95-v'+protocol.replace(/\.0-(alpha|beta)\./,'-$1.')+'-rooms.zip'
const destination=resolve('Release',name)
const files={
  'dooramp-95.html':'Play/Dooramp 95.html',
  'Room server.txt':'docs/Room server.txt',
  'ws-LICENSE.txt':'node_modules/ws/LICENSE',
}
const launcher=[
  '@echo off',
  'setlocal',
  'pushd "%~dp0" || exit /b 1',
  'node.exe --version >nul 2>&1',
  'if errorlevel 1 (',
  '  echo Install Node.js 22.18 or later on this computer before starting the room server.',
  '  pause',
  '  exit /b 1',
  ')',
  'node.exe server.cjs --lan --file dooramp-95.html',
  'if errorlevel 1 pause',
  'popd',
  '',
].join('\r\n')

await mkdir('Release',{recursive:true})
await mkdir('scratch',{recursive:true})
const stage=await mkdtemp(resolve('scratch/rooms-'))
try{
  // Use the portable ws implementation so this archive runs across operating
  // systems and never attempts to load optional native modules on the host.
  const result=await build({
    entryPoints:['tools/rooms.ts'],outfile:join(stage,'server.cjs'),
    platform:'node',format:'cjs',target:'node22.18',bundle:true,metafile:true,
    define:{'process.env.WS_NO_BUFFER_UTIL':'"1"','process.env.WS_NO_UTF_8_VALIDATE':'"1"'},
  })
  for(const output of Object.values(result.metafile.outputs)){
    for(const item of output.imports)if(item.external && !isBuiltin(item.path))
      throw Error('Room bundle needs an extra dependency: '+item.path)
  }
  for(const [file,source] of Object.entries(files))await copyFile(source,join(stage,file))
  await writeFile(join(stage,'Start Rooms.cmd'),launcher)
  const archive=join(stage,'package.zip')
  const entries=['Start Rooms.cmd','server.cjs',...Object.keys(files)]
  if(process.platform==='win32'){
    execFileSync('tar.exe',['-a','-cf',archive,...entries],{cwd:stage,windowsHide:true})
  }else{
    execFileSync('zip',['-q','-X',archive,...entries],{cwd:stage})
  }
  const zip=await readFile(archive)
  if(zip.readUInt32LE(0)!==0x04034b50)throw Error('Expected a ZIP archive')
  await rename(archive,destination)
  console.log(destination,zip.length,'bytes')
}finally{
  await rm(stage,{recursive:true,force:true})
}
