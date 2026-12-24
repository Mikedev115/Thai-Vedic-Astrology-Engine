import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [svelte()],
  // The window is WebView2, which keeps itself up to date.
  build: { target: 'chrome120', emptyOutDir: true },
  // A port of its own: on Vite's default 5173, another app's dev window opened
  // this page. The mock reads the list of places of the Go program.
  server: { port: 5171, strictPort: true, fs: { allow: ['..'] } },
  test: { include: ['tests/**/*.test.ts'] },
})
