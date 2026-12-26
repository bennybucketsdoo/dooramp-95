// Fold the production JS into a self-contained file that also works from file://.
import {copyFile,readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
const {values:{relay}}=parseArgs({options:{relay:{type:'string'}}})
let shell=await readFile('dist/index.html','utf8')
if(relay!==undefined){
  // Embed only a bare origin. Invite links and credentials never belong in a build.
  const error='--relay expects an HTTP or HTTPS origin, e.g. https://rooms.example.com'
  if(!/^https?:\/\/(?:[a-z0-9.-]+|\[[a-f0-9:.]+\])(?::\d+)?\/?$/i.test(relay) || !URL.canParse(relay))
    throw Error(error)
  const url=new URL(relay)
  if(url.port==='0' || url.hostname.split('.').some(part=>!part || part.startsWith('-') || part.endsWith('-')))
    throw Error(error)
  if(!shell.includes('</head>'))throw Error('Missing document head')
  shell=shell.replace('</head>',`  <meta name="dooramp-relay" content="${url.origin}">\n  </head>`)
}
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
