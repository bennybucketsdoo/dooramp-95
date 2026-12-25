import { defineConfig } from 'vite'
export default defineConfig({
  base:'./',
  publicDir:false,
  // Let the HTML parser start decoding the cover as the game loads. Keep
  // the source-folder redirect free of resource requests when run offline.
  plugins:[{
    name:'dooramp-cover',
    transformIndexHtml:{
      order:'pre',
      handler:html=>html.replace('<body>',`<body>
    <img hidden id="cover" alt="" fetchpriority="high" src="./src/assets/cover-winterdome.png">`),
    },
  }],
  server:{ watch:{ignored:['**/Reference/**','**/Backups/**','**/Release/**','**/scratch/**','**/.cache/**','**/.pnpm-store/**']} },
  build:{
    target:'es2022',assetsInlineLimit:4*1024*1024,modulePreload:false,
    rollupOptions:{output:{inlineDynamicImports:true}},
  },
})
