# Builds en la nube (EAS) — Android e iOS

> Estado al **2026-07-26**: proyecto ya vinculado a la cuenta de Expo
> (`owner: oscarwu2007`, `extra.eas.projectId` en `app.json`). Android ya salió a
> producción; iOS preparado y sin buildear todavía.
>
> **`eas-cli` no está instalado en la máquina de David, y `npx eas …` NO funciona**
> (npm busca un paquete llamado `eas`, que no trae ejecutable, y falla con *"could
> not determine executable to run"*). Todos los comandos de acá van con
> `npx eas-cli@latest`; la alternativa es `npm install -g eas-cli` y usar `eas`.

## Por qué EAS

iOS **no se puede compilar en Windows**. EAS Build son máquinas macOS en la nube:
compilan el `.ipa` (iOS) y el `.aab`/`.apk` (Android) sin necesidad de una Mac.

---

## Primer arranque (YA HECHO — no repetir)

```bash
cd apps/mobile
npx eas-cli@latest login    # cuenta de Expo (gratis)
npx eas-cli@latest init     # crea el proyecto y escribe extra.eas.projectId en app.json
```

`init` ya corrió y el `projectId` está en `app.json`: **no lo vuelvas a correr**.
Generaría un proyecto nuevo y perdería el versionCode remoto de Android. Si solo
querés saber con qué cuenta estás: `npx eas-cli@latest whoami`.

---

## Perfiles (`eas.json`)

| Perfil | Para qué | API que apunta |
|---|---|---|
| `development` | Dev client (el que usás hoy, pero compilado en la nube en vez de local) | la de tu `.env` |
| `preview` | **Probar la app real** en un dispositivo, sin tienda. Android: APK que se instala directo. iOS: requiere cuenta paga (ver abajo) | `https://api.recallyah.com/api` |
| `production` | Subir a las tiendas (Play: `.aab`; App Store: `.ipa`) | `https://api.recallyah.com/api` |

**Ojo:** `EXPO_PUBLIC_API_URL` se **hornea en el bundle** al compilar. Un build de
`preview`/`production` habla con el backend de producción (`api.recallyah.com`),
NO con tu backend local.

---

## Android (se puede HOY, sin pagar nada)

```bash
npx eas-cli@latest build --platform android --profile preview
```
Devuelve un link con el APK: se descarga y se instala en cualquier Android. Sirve
para que otras personas prueben sin tu PC ni cable.

Para la tienda (`--profile production`) hace falta la **cuenta de Google Play
Console (25 USD, pago único)**.

## iOS → TestFlight

El proyecto ya está preparado (2026-07-26). **Los pasos, las trampas y lo que
falta están en [`IOS-TESTFLIGHT.md`](./IOS-TESTFLIGHT.md)** — leelo antes de
correr nada.

Resumen: hace falta el **Apple Developer Program (99 USD/año)**, y después son dos
comandos con el perfil `production` (no `preview`: ese es *ad hoc* y no sirve para
TestFlight).

```bash
# Reutilizable: el token va en EXPO_TOKEN (secret), no en el repo
cd apps/mobile && pnpm testflight
```

Equivale a `eas build -p ios --profile production --auto-submit --non-interactive`.

> `npx eas …` (sin `-cli`) **no funciona**: no existe ese ejecutable. O se usa
> `npx eas-cli@latest`, o se instala con `npm install -g eas-cli` y se llama `eas`.

**Sin cuenta de Apple**, la única opción es un build de simulador
(`--profile development`, que trae `"simulator": true`), pero el simulador de iOS
**solo corre en macOS**. Desde Windows no sirve.

---

## ⚠️ Antes de mandar CUALQUIER build a revisión

1. **El precio del Pro.** El botón dice "$3.99/mes" y activa el plan **gratis**
   (`POST /auth/pro`, sin cobro). Apple y Google **rechazan** esto: o se implementa
   la compra in-app de verdad, o se saca el precio del copy y se presenta como
   beta gratuita.
2. **`USE_EXACT_ALARM`** (Android): Google Play pide un **formulario de
   declaración** — la app tiene que calificar como app de alarmas/recordatorios. Si
   no, hay que migrar a `SCHEDULE_EXACT_ALARM` con permiso pedido en runtime.
3. **Push del gecko**: el móvil nunca registra su token (`push_tokens` está vacía),
   así que el backend manda las notificaciones al vacío. No bloquea el build, pero
   la función no existe en la práctica.
