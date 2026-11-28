/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

/**
 * Dois tipos de build:
 *  - padrão (`npm run build`): PWA instalável, para publicar com HTTPS;
 *  - `npm run build:html`: um único arquivo .html para abrir direto no navegador
 *    do computador (sem servidor, sem instalação, sem modo offline).
 */
export default defineConfig(({ mode }) => {
  const single = mode === 'single'
  // No GitHub Pages o app fica em https://USUARIO.github.io/meu-consumo/
  const base = single ? './' : (process.env.BASE_PATH ?? '/')
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      single
        ? viteSingleFile()
        : VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['icon.svg', 'apple-touch-icon.png'],
            manifest: {
              name: 'Meu Consumo',
              short_name: 'Meu Consumo',
              description: 'Controle de despesas domésticas pela leitura de notas fiscais.',
              lang: 'pt-BR',
              theme_color: '#0f766e',
              background_color: '#f8fafc',
              display: 'standalone',
              orientation: 'portrait',
              start_url: base,
              scope: base,
              icons: [
                { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
                { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
            },
            workbox: { navigateFallback: `${base}index.html` },
          }),
    ],
    resolve: single ? { alias: { 'virtual:pwa-register': '/src/test/virtual-pwa.ts' } } : undefined,
    define: { __SINGLE_FILE__: JSON.stringify(single) },
    build: single
      ? { outDir: 'dist-html', emptyOutDir: true, copyPublicDir: false }
      : {
          rollupOptions: {
            output: {
              manualChunks: {
                react: ['react', 'react-dom', 'react-router-dom'],
                charts: ['recharts'],
              },
            },
          },
        },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      globals: true,
      alias: { 'virtual:pwa-register': '/src/test/virtual-pwa.ts' },
    },
  }
})
