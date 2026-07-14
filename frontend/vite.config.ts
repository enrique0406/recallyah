import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Proxy: el frontend llama /api/* y Vite lo reenvía al backend de IA (8787),
// que es quien tiene la OPENAI_API_KEY. Así la key nunca llega al navegador.
const apiProxy = {
  '/api': { target: 'http://localhost:8787', changeOrigin: true },
};

// Los textos legales son una fuente única compartida con la app (packages/core/src/legal.ts).
// El web todavía NO es un paquete del workspace de pnpm (usa npm y su package-lock), así que
// no puede importar `@recallyah/core` por nombre: lo alcanzamos por alias al archivo. Cuando
// el web entre al workspace, esto se reemplaza por la dependencia y el alias se borra.
const monorepoRoot = fileURLToPath(new URL('..', import.meta.url));
const legal = fileURLToPath(new URL('../packages/core/src/legal.ts', import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@legal': legal,
    },
  },
  // host: true => escucha en 0.0.0.0 para acceder desde otros equipos de la LAN
  // (ej. el celular en la misma red). allowedHosts permite los nombres DNS internos.
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: apiProxy,
    allowedHosts: ['localhost', 'desktop-l7ipgbo.local', 'recallyah.local', '.local'],
    // legal.ts vive fuera de frontend/: en dev hay que permitir servirlo.
    fs: { allow: [monorepoRoot] },
  },
  preview: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: apiProxy,
    allowedHosts: ['localhost', 'desktop-l7ipgbo.local', 'recallyah.local', '.local'],
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon.ico', 'logo.png'],
      manifest: {
        name: 'Recallyah',
        short_name: 'Recallyah',
        description: 'Rutinas, hábitos y notas. Sin fricción.',
        lang: 'es-CR',
        theme_color: '#22334a',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'logo.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
