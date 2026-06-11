# Recallyah móvil — base de Capacitor

Estado: **plumbing listo, sin proyectos nativos generados.** La web no se ve
afectada por nada de esto. Cuando quieras compilar Android, corrés un comando.

## Qué quedó configurado

- Dependencias: `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`,
  `@capacitor/haptics`, `@capacitor/local-notifications`.
- `capacitor.config.ts` (appId `com.recallyah.app`, appName `Recallyah`, `webDir: 'dist'`).
- Scripts: `build:mobile` (`tsc -b && vite build && cap sync`) y `cap:sync`.
- Auth por **Bearer token** para móvil (la web sigue con su cookie). Ver abajo.
- Háptica del check ya usa el motor nativo en móvil (`src/data/haptics.ts`).
- Notificaciones reales preparadas pero **sin cablear** (`src/data/mobileNotifications.ts`).
- `.gitignore` con los artefactos de build de `android/` e `ios/`.

## Generar Android (cuando decidas, NO ahora)

```bash
cd frontend
npm run build                 # genera dist/
npx cap add android           # crea frontend/android/ (one-time)
npm run build:mobile          # build web + cap sync (copia dist/ al proyecto)
npx cap open android          # abre Android Studio para compilar/correr
```

iOS es análogo (`cap add ios`) pero necesita una Mac con Xcode.

## API base URL (IMPORTANTE)

Dentro de la app nativa el origen es `https://localhost` (WebView), así que la
derivación por hostname de `http.ts` no sirve. **El build móvil DEBE definir
`VITE_API_URL`** apuntando al backend absoluto. Creá `frontend/.env.production`
(o pasá la var al build):

- **Producción (backend público):**
  `VITE_API_URL=https://api.tu-dominio.com/api`
- **Emulador Android contra el backend local de tu compu:**
  `VITE_API_URL=http://10.0.2.2:8787/api`
  (`10.0.2.2` es el alias del emulador Android para el `localhost` de la máquina;
  `localhost` adentro del emulador sería el emulador mismo, no tu PC.)
- **Simulador iOS contra el backend local:** `http://localhost:8787/api` sirve
  (el simulador comparte la red del host).

Sin `VITE_API_URL`, la app nativa loguea un error claro en consola (no falla en
silencio).

## Sesión / auth en móvil — por qué Bearer

**Elegí token en header (`Authorization: Bearer`), no cookie cross-origin.**

- La web usa una **cookie httpOnly `sameSite:lax`**. Desde el WebView nativo, esa
  cookie es *cross-site* y no viaja de forma confiable (el WKWebView de iOS es
  especialmente restrictivo con cookies de terceros). Forzar `sameSite:none` +
  `secure` es frágil y obliga a HTTPS en todo.
- El backend **ya aceptaba** `Authorization: Bearer` como fallback del guard, así
  que el cambio fue mínimo y no toca la web.

Cómo funciona (todo detrás de `IS_NATIVE`, que es `false` en web):

1. El cliente nativo manda el header `X-Auth-Mode: token` en cada request
   (`src/data/http.ts`).
2. En login/register/google/logout-all, el backend ve ese header e **incluye el
   JWT en el body** además de setear la cookie (`auth.controller.ts → maybeWithToken`).
   La web no manda el header → respuesta igual que siempre, token solo en la
   cookie httpOnly.
3. El cliente nativo guarda el token (`src/data/native.ts`, localStorage del
   WebView) y lo adjunta como `Authorization: Bearer` en cada request.
4. `signOut` lo borra; `logout-all` guarda el token nuevo (el viejo queda inválido).

> Mejora futura: guardar el token con `@capacitor/preferences` o almacenamiento
> seguro del dispositivo en vez de localStorage.

## Pendiente para cuando exista el proyecto nativo

- **Notificaciones reales:** `src/data/mobileNotifications.ts` está listo pero no
  cableado. Para activarlo: en `App.tsx`, detrás de `IS_NATIVE`, pedir permiso una
  vez (`requestNotificationPermission()`) y llamar `syncReminders(items)` en lugar
  del `useReminders` in-app. (Android 13+ requiere el permiso de notificaciones.)
- **Háptica:** ya cableada; el plugin nativo se activa solo cuando exista el
  proyecto Android/iOS (mientras tanto, no-op en el WebView, vibrate en web).
- **Voz (SpeechRecognition):** no existe en WKWebView de iOS; si se quiere dictado
  en iOS, hace falta un plugin de speech o degradar el botón de voz.
- **Íconos/splash nativos:** generar con `@capacitor/assets` desde `public/logo512.png`.
- **appId:** `com.recallyah.app` es un placeholder; cambialo a tu dominio real
  ANTES de publicar (es permanente en las tiendas).
- **CORS:** agregar el origen nativo a `CORS_ORIGIN` del backend si hiciera falta
  (con Bearer + sin cookie, normalmente no es necesario).
