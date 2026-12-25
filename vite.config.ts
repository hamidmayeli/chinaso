import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // All interfaces, so that phones and dev containers can reach it
  server: { host: '0.0.0.0', port: 5173 },
  preview: { host: '0.0.0.0', port: 4173 },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // An update must never reload the page in the middle of a game: the home page asks first
      registerType: 'prompt',
      injectRegister: false,
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,svg}'] },
      manifest: {
        name: 'Chinaso',
        short_name: 'Chinaso',
        description: 'The card game Chinaso, with everyone on their own phone.',
        start_url: '.',
        display: 'standalone',
        background_color: '#0a6670',
        theme_color: '#0a6670',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' },
})
