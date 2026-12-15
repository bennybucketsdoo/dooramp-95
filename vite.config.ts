import { defineConfig } from 'vite'
export default defineConfig({
  base:'./',
  publicDir:false,
  server:{ watch:{ignored:['**/Reference/**','**/Backups/**','**/Release/**','**/scratch/**','**/.cache/**','**/.pnpm-store/**']} },
  build:{
    target:'es2022',assetsInlineLimit:4*1024*1024,modulePreload:false,
    rollupOptions:{output:{inlineDynamicImports:true}},
  },
})
