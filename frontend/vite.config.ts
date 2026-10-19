import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Dominio canónico (con www) — el mismo que Vercel sirve y el que anuncia robots.txt.
const SITE_URL = 'https://www.recallyah.com';

// Rutas públicas indexables del deploy web (landing + legales + soporte).
// Las rutas de la app (auth/config/tienda…) no viven en el deploy WAITLIST_ONLY,
// así que no van al sitemap. `priority` orienta a los crawlers, no es obligatorio.
const SITEMAP_ROUTES: { path: string; priority: number; changefreq: string }[] = [
  { path: '/', priority: 1.0, changefreq: 'weekly' },
  { path: '/waitlist', priority: 0.8, changefreq: 'weekly' },
  { path: '/soporte', priority: 0.5, changefreq: 'monthly' },
  { path: '/legal/privacidad', priority: 0.3, changefreq: 'yearly' },
  { path: '/legal/terminos', priority: 0.3, changefreq: 'yearly' },
  { path: '/legal/reembolsos', priority: 0.3, changefreq: 'yearly' },
  // Recallyah Board (gimnasios): documentos propios, aparte de los de personas.
  { path: '/board/gimnasios', priority: 0.8, changefreq: 'weekly' },
  { path: '/board/terminos', priority: 0.3, changefreq: 'yearly' },
  { path: '/board/privacidad', priority: 0.3, changefreq: 'yearly' },
];

// Genera dist/sitemap.xml en el build (emitFile → queda como asset servido en
// /sitemap.xml por Vercel). Sin dependencias: rutas conocidas y estáticas.
function sitemapPlugin(): Plugin {
  const lastmod = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const urls = SITEMAP_ROUTES.map(
    (r) =>
      `  <url>\n` +
      `    <loc>${SITE_URL}${r.path}</loc>\n` +
      `    <lastmod>${lastmod}</lastmod>\n` +
      `    <changefreq>${r.changefreq}</changefreq>\n` +
      `    <priority>${r.priority.toFixed(1)}</priority>\n` +
      `  </url>`,
  ).join('\n');
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${urls}\n` +
    `</urlset>\n`;
  return {
    name: 'recallyah-sitemap',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: xml });
    },
  };
}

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
    sitemapPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      // En desarrollo NO registramos service worker: evita que un SW cachee la
      // app en dispositivos de la LAN (cel) y sirva versiones viejas ("no se
      // actualiza"). El SW solo se genera en el build de producción.
      devOptions: { enabled: false },
      // El landing (WAITLIST_ONLY) no debe instalar PWA: el NavigationRoute
      // interceptaba /app-ads.txt y devolvía index.html en vez del texto IAB.
      selfDestroying: process.env.VITE_WAITLIST_ONLY === 'true',
      workbox: {
        globIgnores: ['**/app-ads.txt', '**/ads.txt', '**/robots.txt', '**/sitemap.xml'],
        navigateFallbackDenylist: [/\.[^/]+$/],
      },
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
