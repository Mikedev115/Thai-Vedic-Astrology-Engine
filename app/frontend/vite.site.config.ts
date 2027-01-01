// The web page of the program (GitHub Pages). It draws the sky with the code of the program itself,
// and carries the installers (download/) that app/build/bin holds.
//   npx vite -c vite.site.config.ts          to work on it
//   npx vite build -c vite.site.config.ts    into app/build/bin/site
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

// The installers are too large to live beside the page source: the config reads them
// from app/build/bin, serves them under /download in dev and copies them into the build.
// A missing one stops the dev server and the build, naming the file it wants.
const version = (JSON.parse(readFileSync(here('../wails.json'), 'utf8')) as { info: { productVersion: string } }).info.productVersion
const installers = [
  { key: 'android', file: `Astro-${version}-android.apk` },
  { key: 'windows', file: 'AetoxAstro.exe' },
].map((one) => {
  let data: Buffer
  try {
    data = readFileSync(here(`../build/bin/${one.file}`))
  } catch {
    throw new Error(`site: ${one.file} is missing from app/build/bin. Build it first (app\\build-android.ps1, app\\build.ps1)`)
  }
  return { ...one, data, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') }
})
const files = installers.map(({ key, file, bytes, sha256 }) => ({ key, file, bytes, sha256 }))

const downloads: Plugin = {
  name: 'downloads',
  configureServer(server) {
    server.middlewares.use('/download', (req, res, next) => {
      const name = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\//, '')
      const one = installers.find((item) => item.file === name)
      if (!one) return next()
      res.setHeader('Content-Type', one.file.endsWith('.apk') ? 'application/vnd.android.package-archive' : 'application/octet-stream')
      res.setHeader('Content-Length', String(one.bytes))
      res.end(req.method === 'HEAD' ? undefined : one.data)
    })
  },
  // generateBundle runs for a build only: there the files land beside index.html, in download/.
  generateBundle() {
    for (const one of installers) this.emitFile({ type: 'asset', fileName: `download/${one.file}`, source: one.data })
  },
}

export default defineConfig({
  root: here('site'),
  base: './',
  // The page shows the names and sizes of the files from this one list.
  define: { __DOWNLOADS__: JSON.stringify({ version, files }) },
  build: { target: 'es2022', outDir: here('../build/bin/site'), emptyOutDir: true, assetsInlineLimit: 0 },
  server: { port: 5190, fs: { allow: [here('..'), here('../../docs')] } },
  plugins: [{
    // The page has no Go: site/suriyayat.ts stands in for it, and the mock with its data stays out.
    name: 'no-go',
    enforce: 'pre',
    resolveId: (id, from) => (id === '../api' && from?.replaceAll('\\', '/').endsWith('/space/pace.ts') ? '\0no-go' : null),
    load: (id) => (id === '\0no-go' ? 'export const api = {}' : null),
  }, downloads],
})
