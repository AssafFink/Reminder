import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// Set before the test workers start, so date tests behave the same on every machine.
process.env.TZ = 'Asia/Jerusalem'

// GitHub Pages serves the site under the repository name.
const base = '/Reminder/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      strategies: 'generateSW',
      registerType: 'prompt',
      // Registration and updates are handled in src/pwa/serviceWorker.ts.
      injectRegister: false,
      // The icons are already matched by globPatterns.
      includeManifestIcons: false,
      manifest: {
        // Identifies the installed app, so it must never change.
        id: base,
        name: 'תזכורות',
        short_name: 'תזכורות',
        lang: 'he',
        dir: 'rtl',
        start_url: base,
        scope: base,
        display: 'standalone',
        theme_color: '#1B5E20',
        background_color: '#FFF9EC',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        // Opens the app when a system notification is pressed.
        importScripts: ['notification-click.js'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Lets the first visit work offline too, once everything is cached.
        clientsClaim: true,
      },
    }),
  ],
  // A dedicated port: other local PWAs may have left a service worker on Vite's default 4173.
  preview: { port: 4183, strictPort: true },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: './src/test/setup.ts',
  },
})
