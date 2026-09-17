# Recallyah — capturas de tienda

Kit para generar las **36 piezas** (6 pantallas × iPhone / Android / iPad × ES / EN).

## Salida lista

`out/Recallyah-capturas-tienda-36.zip` y `out/store-2026/`

```
es|en/
  google-play/          1080×1920  mockup Pixel (desde capturas iPhone)
  app-store-iphone/     1320×2868  mockup iPhone
  app-store-ipad/       2048×2732  mockup iPad
```

Orden: `01-hoy` `02-asistente` `03-gecko` `04-agua` `05-ligas` `06-notas`

## Regenerar

```bash
cd marketing/play-store
npm install
npx playwright install chromium
node render.mjs
```

Capturas crudas: `screens/iphone/{es,en}/` y `screens/ipad/{es,en}/`.
Android siempre usa las de iPhone + mockup Pixel.
