// Pack the shipping HTML and a small, explicit set of website files only.
import {execFileSync} from 'node:child_process'
import {copyFile, mkdir, mkdtemp, readFile, rename, rm} from 'node:fs/promises'
import {resolve, join} from 'node:path'

const files={
  'dooramp-95.html':'Release/Dooramp 95.html',
  'dooramp-95.png':'docs/evidence/title.png',
  'controls.txt':'Release/How to play.txt',
  'update-log.txt':'docs/Update log.txt',
  'embed.txt':'Website/embed.txt',
  'README.md':'Website/README.md',
}
const destination=resolve('Website/Dooramp95-website.zip')
await mkdir('scratch',{recursive:true})
const stage=await mkdtemp(resolve('scratch/website-'))
try{
  for(const [name,source] of Object.entries(files))await copyFile(source,join(stage,name))
  const archive=join(stage,'package.zip')
  const entries=Object.keys(files)
  if(process.platform==='win32'){
    execFileSync('tar.exe',['-a','-cf',archive,...entries],{cwd:stage,windowsHide:true})
  }else{
    execFileSync('zip',['-q','-X',archive,...entries],{cwd:stage})
  }
  const zip=await readFile(archive)
  if(zip.readUInt32LE(0)!==0x04034b50)throw Error('Expected a ZIP archive')
  await rename(archive,destination)
  await copyFile(files['dooramp-95.html'],'Play/Dooramp 95.html')
  console.log(destination,zip.length,'bytes')
}finally{
  await rm(stage,{recursive:true,force:true})
}
