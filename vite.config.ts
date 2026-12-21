import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { functionsMixins } from 'vite-plugin-functions-mixins'

export default defineConfig({
  build: { cssTarget: 'esnext' },
  plugins: [
    svelte(),
    tailwindcss(),
    functionsMixins({ deps: ['m3-svelte'] }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-dark.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Finances',
        short_name: 'Finances',
        description: 'Personal finance tracker',
        categories: ['finance', 'productivity'],
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#f7f8f6',
        theme_color: '#f7f8f6',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': `${import.meta.dirname}/src`,
    },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8788',
    },
  },
  preview: {
    proxy: {
      '/api': 'http://localhost:8788',
    },
  },
})
