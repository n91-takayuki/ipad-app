import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // 相対パスにして、リポジトリ名が何であっても GitHub Pages で動くようにする
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'iPad App',
        short_name: 'iPad App',
        lang: 'ja',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#f4f6f8',
        theme_color: '#f4f6f8',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
})
