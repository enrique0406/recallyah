# Recallyah — capturas de tienda

Kit para generar las capturas de Play Store y App Store (6 pantallas × ES / EN).

Las de iPhone salen en 1242×2688 o 1284×2778.
Las de iPad 12.9"/13" salen en 2048×2732 o 2064×2752.

## Salida lista

`out/Recallyah-capturas-ipad.zip` (solo iPad), `out/Recallyah-capturas-tienda.zip` y `out/store-2026/`

```
es|en/
  google-play/                   1080×1920  Play Store · mockup Pixel
  app-store-iphone-1284x2778/    1284×2778  App Store iPhone 6.7"
  app-store-iphone-1242x2688/    1242×2688  App Store iPhone 6.5"
  app-store-ipad-2048x2732/      2048×2732  App Store iPad 12.9"
  app-store-ipad-2064x2752/      2064×2752  App Store iPad 13"
```

Orden: `01-hoy` `02-asistente` `03-gecko` `04-agua` `05-ligas` `06-notas`

Arrastrá iPhone o iPad en el drop zone de App Store Connect (hasta 10 capturas, 3 vistas previas).
Android se arma con las capturas de iPhone + mockup Pixel. `node render.mjs ipad` regenera solo iPad.

Feature graphic (banner 1024×500): `out/google-play/feature-graphic-1024x500.png` (opción B coral).
Opciones extra en `out/google-play/banner-opciones/`. `node render-banner.mjs` las regenera.

## Regenerar

```bash
cd marketing/play-store
npm install
npx playwright install chromium
node render.mjs
```

Capturas crudas: `screens/iphone/{es,en}/` y `screens/ipad/{es,en}/`.
Android siempre usa las de iPhone + mockup Pixel.
