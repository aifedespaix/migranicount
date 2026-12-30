import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

const appVersion = new Date().toISOString()

/** Publie la version en ligne, pour que l'appli installée puisse savoir si elle est à jour. */
const versionFile: Plugin = {
  name: 'version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: appVersion }) })
  },
}

// https://vite.dev/config/
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  plugins: [
    vue(),
    versionFile,
    VitePWA({
      registerType: 'autoUpdate',
      // Enregistré par src/lib/appUpdate.ts, avec la version dans l'adresse.
      injectRegister: false,
      manifest: {
        name: 'Migracount',
        short_name: 'Migracount',
        description: "Suivi et analyse de vos crises de migraine, avec synchronisation cloud optionnelle.",
        id: '/',
        start_url: '/',
        theme_color: '#8b5cf6',
        background_color: '#faf8fc',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait-primary',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
    }),
  ],
})
