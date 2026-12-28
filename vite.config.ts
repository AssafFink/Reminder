import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Set before the test workers start, so date tests behave the same on every machine.
process.env.TZ = 'Asia/Jerusalem'

export default defineConfig({
  // GitHub Pages serves the site under the repository name.
  base: '/Reminder/',
  plugins: [react()],
  // A dedicated port: other local PWAs may have left a service worker on Vite's default 4173.
  preview: { port: 4183, strictPort: true },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: './src/test/setup.ts',
  },
})
