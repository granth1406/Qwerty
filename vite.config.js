import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The version the app reports is the one in package.json, in the browser
// fallback as well as in the packaged build.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react()],
  server: { port: 5273, strictPort: true },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome128',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 4000,
    // Two windows: the app, and the floating focus widget it opens.
    rollupOptions: {
      input: { main: resolve(__dirname, 'index.html'), widget: resolve(__dirname, 'widget.html') },
      output: { manualChunks: undefined }
    }
  }
})
