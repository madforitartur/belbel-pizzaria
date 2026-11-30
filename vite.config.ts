import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*.png'],
      manifest: {
        id: '/',
        name: 'Pizzaria Bel Bel',
        short_name: 'Bel Bel',
        description: 'Encomende pizzas e snacks e passe só para levantar.',
        lang: 'pt-PT',
        start_url: '/',
        display: 'standalone',
        background_color: '#1f1b13',
        theme_color: '#d3b676',
        categories: ['food'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [{ name: 'Fazer encomenda', url: '/menu' }, { name: 'As minhas encomendas', url: '/pedidos' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,png,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/__\//],
      },
    }),
  ],
});
