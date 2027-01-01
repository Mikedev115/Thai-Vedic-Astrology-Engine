// Builds the Android page: app/build/bin/mobile, which Capacitor packs into the APK.
//   npm run build:mobile
// Needs the WebAssembly engine from app/build-wasm.ps1 (app/build/bin/wasm); the
// two engine files are copied beside index.html so that wasm.ts finds them there.
import { existsSync, readFileSync } from 'node:fs'
import { copyFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, type Plugin } from 'vite'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const outDir = here('../build/bin/mobile')
const wasmDir = here('../build/bin/wasm')
const ENGINE = ['astro.wasm', 'wasm_exec.js']

// The version the app shows comes from the one place it is kept: wails.json.
const wails = JSON.parse(readFileSync(here('../wails.json'), 'utf8')) as { info?: { productVersion?: string } }
const version = wails.info?.productVersion ?? '0.0.0'

function missingEngine(): string[] {
  return ENGINE.filter((name) => !existsSync(join(wasmDir, name)))
}

/** Copies the Go engine beside index.html after the page is written. */
function engineFiles(): Plugin {
  return {
    name: 'astro-engine-files',
    enforce: 'post',
    buildStart() {
      const missing = missingEngine()
      if (missing.length) {
        throw new Error(`ไม่พบ ${missing.join(', ')} ใน ${wasmDir} — รัน app/build-wasm.ps1 ก่อน`)
      }
    },
    async closeBundle() {
      const missing = missingEngine()
      if (missing.length) throw new Error(`ไม่พบ ${missing.join(', ')} ใน ${wasmDir} — รัน app/build-wasm.ps1 ก่อน`)
      for (const name of ENGINE) await copyFile(join(wasmDir, name), join(outDir, name))
    },
  }
}

export default defineConfig({
  root: here('.'),
  // Capacitor serves the page from https://localhost/, whose paths are all relative.
  base: './',
  plugins: [svelte(), engineFiles()],
  define: {
    'import.meta.env.VITE_TARGET': JSON.stringify('mobile'),
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(version),
  },
  // The phone's WebView is Android System WebView, kept up to date by the store.
  build: { target: 'chrome120', outDir, emptyOutDir: true },
})
