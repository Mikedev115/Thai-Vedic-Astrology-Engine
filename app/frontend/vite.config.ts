import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [svelte()],
  // The window is WebView2, which keeps itself up to date.
  build: { target: 'chrome120', emptyOutDir: true },
  // The mock reads the list of places of the Go program.
  server: { fs: { allow: ['..'] } },
  test: { include: ['tests/**/*.test.ts'] },
})
