// Fold the production JS into a self-contained file that also works from file://.
import {copyFile,readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
const shell=await readFile('dist/index.html','utf8')
const tag=/<script type="module"[^>]+src="([^"]+)"[^>]*><\/script>/
const src=shell.match(tag)?.[1]
if(!src) throw Error('Missing Vite entry point')
const code=await readFile(join('dist',src),'utf8')
const html=shell.replace(tag,()=>'<script type="module">'+code.replace(/<\/script/gi,'<\\/script')+'</script>')
if(/<(script|link|img)\b[^>]*(src|href)="(?!data:)/i.test(html)) throw Error('Standalone build still depends on another file')
await mkdir('Release',{recursive:true})
await writeFile('Release/Dooramp 95.html',html)
await copyFile('docs/How to play.txt','Release/How to play.txt')
await copyFile('docs/Update log.txt','Release/Update log.txt')
console.log('Release/Dooramp 95.html',Buffer.byteLength(html),'bytes • self-contained')
