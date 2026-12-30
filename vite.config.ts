import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { cpSync } from 'node:fs'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [vue(), {
    name: 'zhiji-offline-pdf-resources',
    apply: 'build',
    writeBundle(options) {
      // pdf.js 按固定名称读取映射表、字体和解码器，离线包不依赖 CDN。
      for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs', 'LICENSE']) {
        cpSync(resolve('node_modules/pdfjs-dist', folder), resolve(options.dir ?? 'dist', 'pdf-resources', folder), {recursive:true})
      }
    }
  }],
  optimizeDeps: { include: ['pdfjs-dist','@noble/hashes/sha2.js'] },
  server: {
    host: '127.0.0.1',
    port: 5173
  }
})
