import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifestFilename: 'manifest.json',
      includeAssets: ['ikon-192.png', 'ikon-512.png'],
      manifest: {
        name: 'SILANKO',
        short_name: 'SILANKO',
        description: 'Sistem Informasi Logistik Nelayan Kokonao (prototipe penelitian)',
        lang: 'id',
        start_url: '/',
        display: 'standalone',
        theme_color: '#172741',
        background_color: '#172741',
        icons: [
          { src: '/ikon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/ikon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/ikon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        importScripts: ['sw-sinkron.js'],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
})
