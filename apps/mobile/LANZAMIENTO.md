# Lanzamiento — qué queda por hacer

> Estado al **2026-07-25**. AAB de producción generado y listo para Play; el
> backend y la web todavía NO están desplegados con los cambios que ese AAB
> espera.

## El AAB

```
C:\Users\david\recallyah-builds\recallyah-1.0.0-vc7.aab
```

162 MB · versionCode 7 · versionName 1.0.0 · perfil `production` · firmado con
el keystore de EAS (`Build Credentials Wgx6L4M_Wv`).

El versionCode lo lleva EAS en remoto (`appVersionSource: "remote"` +
`autoIncrement`), así que **no se toca a mano**: cada build sube uno solo.

**Respaldá el keystore.** Es la clave de subida de la app para siempre. Vive en
la cuenta de EAS; se baja con `eas credentials -p android`.

---

## iOS

Preparado el 2026-07-26, **sin buildear todavía**. Pasos, credenciales y trampas:
[`IOS-TESTFLIGHT.md`](./IOS-TESTFLIGHT.md). Resumen: cuenta de Apple + dos comandos
con el perfil `production`, y TestFlight con testers **internos** no pasa por App
Review.

---

## Pendiente de despliegue

### 1. Backend al VPS — NO se despliega solo

El push a GitHub no toca el VPS (PM2/Nginx, ver `DEPLOY`). Hay que desplegar a
mano el commit `2a5a6c0` del repo `recallyah`, que trae:

- `adsHabilitados` en el día pendiente (`GET /coins`), que es lo que el móvil
  usa para dibujar el botón ×2;
- `PHASE_BOUNDS` parejos (900 por fase).

**Al desplegar, agregar al `.env` del VPS:**

```
ADS_ENABLED=1
```

Solo se enciende con exactamente `true` o `1`. Sin esa línea, `adsHabilitados`
llega en `false` y **el botón ×2 no aparece nunca** — la función queda muerta
aunque el AAB la traiga.

### 2. Web (Vercel) — se despliega sola

`mejoras-fase-1-3` es la rama de la que Vercel publica recallyah.com, así que el
push ya disparó el deploy. Lo que va es `PHASE_BOUNDS` parejo. Mirar el
dashboard por si arrastró algo más que estuviera sin desplegar en esa rama.

---

## Sin terminar (no bloquea el lanzamiento)

### `POST /coins/ad-reward` no existe

La tarjeta de "ver un anuncio" de la tienda **está escondida** a propósito
(`AD_REWARD_SE_ACREDITA = false` en `src/features/ads/config.ts`). Mostrarla sin
el endpoint sería cobrar el impression y prometer 5 geckcoin que nunca llegan.

Para encenderla hacen falta las dos cosas juntas:

1. el endpoint en el backend, con verificación server-side (SSV) de AdMob e
   idempotencia por día, igual que `/coins/ad-bonus`;
2. `AD_REWARD_SE_ACREDITA = true`, y que `AD_REWARD_GECKCOIN` (hoy 5) coincida
   con lo que acredita el servidor — el servidor manda.

El ×2 del día **sí** funciona y sí acredita: usa `/coins/ad-bonus`, que ya
existe.

### El ×2 nunca se probó en un teléfono

Necesita un día cerrado con monedas sin cobrar, o sea que no se puede invocar a
demanda: hay que esperar al día siguiente de haber cumplido. Es la parte más
delicada del release — encadena `/coins/claim` → `/coins/ad-bonus` mientras la
tarjeta se desmonta en el medio.

`EXPO_PUBLIC_PREVIEW_REWARD=1` muestra la tarjeta pero **saltea el anuncio**, así
que no sirve para verificar el flujo completo.

### Sprites: se puede bajar más

Ya pasaron a WebP lossless (descarga de ~108 MB a ~80 MB) sin tocar resolución.
Queda margen: son de 1182×1794 y se ven a ~200 dp, o sea 2-3× más resolución de
la que cualquier teléfono muestra. Al 50% con WebP el ahorro medido era del 85%
contra el PNG original. Decidido hacerlo DESPUÉS de la beta.

---

## Trampas del build (documentadas para no repetirlas)

`android/` está en `.gitignore`: se regenera y se lleva puesto cualquier arreglo
hecho a mano ahí.

**Tras `expo prebuild`**, `android/app/build.gradle` queda con
`applicationId = '...'` y `@expo/config-plugins` 56 lo busca sin el `=`. Sin
sacarle el signo igual a mano, `expo run:android` muere con *"Failed to locate
the android application identifier"*. `EXPO_RUN_PREFER_APP_CONFIG_ID` no sirve:
`resolveLaunchProps` llama al resolvedor nativo directo.

**`react-native-google-mobile-ads` está fijado en `16.3.4` EXACTO** (sin caret).
La 16.4.0 arrastra `play-services-ads:25.4.0`, compilado con metadata de Kotlin
2.3, y Expo SDK 56 compila con 2.1.20 → `compileDebugKotlin` falla. La versión
la lee el paquete de su propio `package.json`: no se puede sobreescribir por
gradle. Antes de subirlo, verificar con:

```bash
npm view react-native-google-mobile-ads@<v> sdkVersions.android.googleMobileAds
```

**`.easignore` en la raíz del monorepo.** El archivador de EAS aplica las reglas
de la raíz, y el `/android` que excluye el proyecto nativo vive en el
`.gitignore` anidado de `apps/mobile`. Sin ese archivo el tarball se va a 967 MB
y el upload se corta. Ojo: si `.easignore` existe, **reemplaza** a `.gitignore`
para armar el tarball, no lo complementa.

---

## Banderas de desarrollo

Ninguna existe en release: se leen una vez y viven dentro de `__DEV__`, que Metro
reemplaza por `false` al compilar.

| Variable | Para qué |
|---|---|
| `EXPO_PUBLIC_PET_MAX=1` | Puntos del pet al tope: los 3 geckos, las 3 fases. Para revisar el arte sin esperar meses. |
| `EXPO_PUBLIC_PREVIEW_REWARD=1` | Muestra la tarjeta de recompensa diaria (saltea el anuncio). |
| `EXPO_PUBLIC_ADS_REAL=1` | Pide las unidades de AdMob REALES desde un dev build. **Casi nunca conviene**: es tráfico inválido y motivo de suspensión de la cuenta. |
