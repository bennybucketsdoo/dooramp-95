import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

// Keep the network library notices with the game when users share just the HTML.
const notices=['peerjs','peerjs-js-binarypack','webrtc-adapter','sdp','eventemitter3','@msgpack/msgpack']
  .map(name=>{
    const file=name==='webrtc-adapter'?'LICENSE.md':'LICENSE'
    const license=readFileSync(new URL('./node_modules/'+name+'/'+file,import.meta.url),'utf8')
    return name+'\n'+license.trim()
  }).join('\n\n')
if(notices.includes('-->'))throw Error('Unexpected closing comment in library notices')

export default defineConfig({
  base:'./',
  publicDir:false,
  // Let the HTML parser start decoding the cover as the game loads. Keep
  // the source-folder redirect free of resource requests when run offline.
  plugins:[{
    name:'dooramp-cover',
    transformIndexHtml:{
      order:'pre',
        handler:html=>html.replace('</head>',()=>`<!--\n${notices}\n-->\n</head>`).replace('<body>',`<body>
    <img hidden id="cover" alt="" fetchpriority="high" src="./src/assets/cover-winterdome.png">`),
    },
  }],
  server:{ watch:{ignored:['**/Reference/**','**/Backups/**','**/Release/**','**/scratch/**','**/.cache/**','**/.pnpm-store/**']} },
  build:{
    target:'es2022',assetsInlineLimit:4*1024*1024,modulePreload:false,
    rollupOptions:{output:{inlineDynamicImports:true}},
  },
})
