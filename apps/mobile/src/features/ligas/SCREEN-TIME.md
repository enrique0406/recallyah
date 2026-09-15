# Tiempo de pantalla para Ligas — Android e iOS

`SCREEN_TIME_LIVE` es **`true`**.

- **Android** (build nativo, no Expo Go): UsageStats. `recuperado = transcurrido − redes/juegos/entretenimiento`.
- **iOS** (TestFlight / EAS, no Expo Go ni simulador): Family Controls individual + picker de apps + Device Activity. Apple no da “Instagram = 2 h”; se usa un piso de minutos por umbral (1…480 min).

Sin permiso el delta es **0**. Ya no se inventan 60 s en un build nativo.

---

## iOS — Family Controls ya Assigned

Entitlement en la app: `com.apple.developer.family-controls`.
App Group: `group.com.recallyah.app`.
Extensión: `com.recallyah.app.DeviceActivityMonitor`.

### Una sola vez en developer.apple.com

1. Identifiers → `com.recallyah.app` → Additional Capabilities → **Family Controls (Distribution)** (ya lo tenés).
2. Crear el App ID **`com.recallyah.app.DeviceActivityMonitor`** (tipo App). Pedir Family Controls (Distribution) **otra vez** para ese bundle (Apple deja un bundle por formulario) y marcarlo Assigned. Sin esto, TestFlight firma la app y **rompe en la extensión**.
3. Identifiers → App Groups → crear **`group.com.recallyah.app`** y activarlo en los dos App IDs.

Después: `cd apps/mobile && pnpm testflight` (build nativo; un OTA de JS no alcanza).

### En el iPhone

Ligas → Continuar → Face ID → elegir **redes, juegos y videos**. Música y productividad no restan.

---

## Android

Ajustes → Acceso especial → Uso de datos de apps → Recallyah. Play Console: declarar Usage data access.

### Fallback

Expo Go / simulador / dev client viejo → placeholder de 60 s para no romper Ligas.
