import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Proxy: el frontend llama /api/* y Vite lo reenvía al backend de IA (8787),
// que es quien tiene la OPENAI_API_KEY. Así la key nunca llega al navegador.
const apiProxy = {
  '/api': { target: 'http://localhost:8787', changeOrigin: true },
};

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // host: true => escucha en 0.0.0.0 para acceder desde otros equipos de la LAN
  // (ej. el celular en la misma red). allowedHosts permite los nombres DNS internos.
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: apiProxy,
    allowedHosts: ['localhost', 'desktop-l7ipgbo.local', 'recallyah.local', '.local'],
    // HMR por LAN: el cliente del celular conecta el websocket a esta IP (si no,
    // a veces intenta localhost y el hot-reload no engancha desde la red).
    // ⚠️ Si tu IP de LAN cambia (DHCP), actualizá este valor.
    hmr: { host: '192.168.100.77', port: 5173 },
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
      // En desarrollo NO registramos service worker: evita que un SW cachee la
      // app en dispositivos de la LAN (cel) y sirva versiones viejas ("no se
      // actualiza"). El SW solo se genera en el build de producción.
      devOptions: { enabled: false },
      includeAssets: ['favicon.svg', 'favicon.ico', 'logo.png', 'logo192.png', 'logo512.png'],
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
          { src: 'logo192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'logo512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // Maskable: el glifo SVG simple se adapta mejor al safe-zone que recortar
          // el logo completo. Un PNG maskable dedicado (con padding) queda pendiente.
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
