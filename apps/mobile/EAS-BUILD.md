# Builds en la nube (EAS) — Android e iOS

> Estado al **2026-07-12**: `eas.json` listo, `app.json` preparado. Falta vincular
> el proyecto a una cuenta de Expo (paso interactivo: lo tiene que correr David).

## Por qué EAS

iOS **no se puede compilar en Windows**. EAS Build son máquinas macOS en la nube:
compilan el `.ipa` (iOS) y el `.aab`/`.apk` (Android) sin necesidad de una Mac.

---

## Primer arranque (una sola vez)

```bash
cd apps/mobile
npx eas login          # cuenta de Expo (gratis)
npx eas init           # crea el proyecto y escribe extra.eas.projectId en app.json
```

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
npx eas build --platform android --profile preview
```
Devuelve un link con el APK: se descarga y se instala en cualquier Android. Sirve
para que otras personas prueben sin tu PC ni cable.

Para la tienda (`--profile production`) hace falta la **cuenta de Google Play
Console (25 USD, pago único)**.

## iOS (BLOQUEADO hasta tener cuenta de Apple)

Para instalar en un iPhone real —incluso solo para probarlo— Apple exige el
**Apple Developer Program: 99 USD/año**. No hay atajo desde Windows.

Con la cuenta:
```bash
npx eas build --platform ios --profile preview   # EAS genera las credenciales solo
npx eas submit --platform ios                    # sube a TestFlight
```
Y la instalás desde TestFlight en el iPhone.

**Sin cuenta**, la única opción es un build de simulador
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
