// The web page of the program (GitHub Pages). It draws the sky with the code of the program itself.
//   npx vite -c vite.site.config.ts          to work on it
//   npx vite build -c vite.site.config.ts    into app/build/bin/site
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
export default defineConfig({
  root: here('site'),
  base: './',
  build: { target: 'es2022', outDir: here('../build/bin/site'), emptyOutDir: true, assetsInlineLimit: 0 },
  server: { port: 5190, fs: { allow: [here('..'), here('../../docs')] } },
  plugins: [{
    // The page has no Go: site/suriyayat.ts stands in for it, and the mock with its data stays out.
    name: 'no-go',
    enforce: 'pre',
    resolveId: (id, from) => (id === '../api' && from?.replaceAll('\\', '/').endsWith('/space/pace.ts') ? '\0no-go' : null),
    load: (id) => (id === '\0no-go' ? 'export const api = {}' : null),
  }],
})
