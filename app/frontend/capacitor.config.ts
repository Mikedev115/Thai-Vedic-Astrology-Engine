import type { CapacitorConfig } from '@capacitor/cli'

// The Android app wraps the mobile build of app/frontend (see vite.mobile.config.ts).
// The Capacitor project lives in app/frontend so that `cap sync` sees the plugin
// packages in this project's node_modules.
const config: CapacitorConfig = {
  appId: 'com.aetox.astro',
  appName: 'Astro',
  webDir: '../build/bin/mobile',
  server: {
    // The default: the page is served from https://localhost/ in the WebView.
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
}

export default config
