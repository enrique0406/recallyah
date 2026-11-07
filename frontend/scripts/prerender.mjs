// Prerender: después de `vite build`, carga cada página pública en SSR
// (via Vite's ssrLoadModule, que resuelve @-alias, assets y CSS igual que en
// dev) y escribe su HTML real dentro de dist/<ruta>/index.html, a partir de la
// plantilla ya construida por el build de cliente. Así el HTML que recibe un
// crawler ya trae el texto, sin depender de que ejecute el JS.
import { createServer } from 'vite';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = process.cwd();
const template = readFileSync(join(root, 'dist/index.html'), 'utf-8');
// TODO: confirmar el dominio real de producción (no está en el repo) y
// pasarlo como SITE_URL en el build de Vercel en vez de este placeholder.
const SITE_URL = (process.env.SITE_URL || 'https://recallyah.com').replace(/\/+$/, '');

// El SSR de prerender corre con ssrLoadModule (fuera del build de cliente), así
// que los imports de assets (ej. la imagen del gecko en LandingPage) quedan
// como ruta de fuente ("/src/assets/...") en vez del archivo con hash del
// build. Se resuelven acá con el manifest que generó `vite build` (build.manifest
// en vite.config.ts), reemplazando esas rutas por la URL real en /assets/.
const manifest = JSON.parse(readFileSync(join(root, 'dist/.vite/manifest.json'), 'utf-8'));
function resolveDevAssetPaths(html) {
  return html.replace(/\/src\/([^"']+\.[a-z0-9]+)/gi, (match, srcPath) => {
    const entry = manifest[`src/${srcPath}`];
    return entry ? `/${entry.file}` : match;
  });
}

const vite = await createServer({
  root,
  appType: 'custom',
  server: { middlewareMode: true, hmr: false },
});

try {
  const { PRERENDER_ROUTES, renderRoute } = await vite.ssrLoadModule('/src/entry-prerender.tsx');

  for (const route of PRERENDER_ROUTES) {
    const { html, title, description } = renderRoute(route.path);

    let page = template.replace('<div id="root"></div>', `<div id="root">${resolveDevAssetPaths(html)}</div>`);
    page = page.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
    page = page.replace(
      '</head>',
      `    <meta name="description" content="${description.replace(/"/g, '&quot;')}" />\n  </head>`,
    );

    const outPath =
      route.path === '/' ? join(root, 'dist/index.html') : join(root, 'dist', route.path, 'index.html');
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, page);
    console.log(`[prerender] ${route.path} -> ${outPath.slice(root.length + 1)}`);
  }

  const urls = PRERENDER_ROUTES.map(
    (r) => `  <url><loc>${SITE_URL}${r.path}</loc></url>`,
  ).join('\n');
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  writeFileSync(join(root, 'dist/sitemap.xml'), sitemap);
  console.log('[prerender] dist/sitemap.xml');

  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
  writeFileSync(join(root, 'dist/robots.txt'), robots);
  console.log('[prerender] dist/robots.txt');
} finally {
  await vite.close();
}
