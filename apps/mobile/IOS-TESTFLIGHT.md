# iOS — del repo a TestFlight

> Estado al **2026-09-11**. El primer build de TestFlight ya salió:
> **1.1.1 (37)** está en App Store Connect. Para mandar otro, no hace falta
> login interactivo: el robot `cursor-eas-testflight` + certificados de Apple
> ya viven en EAS. Solo hace falta el secret `EXPO_TOKEN` (no va al git).

TestFlight con **testers internos** (vos y hasta 100 usuarios de tu equipo de App
Store Connect) **no pasa por App Review**. El build sube, Apple lo procesa
(10-40 min) y ya se instala. La revisión de Apple recién aparece si agregás
testers **externos** o si mandás la app a la tienda.

---

## Antes de empezar (lo que no puedo hacer yo)

1. **Apple Developer Program activo** — 99 USD/año. No hay atajo: sin eso no se
   puede firmar un `.ipa` ni existe App Store Connect. La inscripción puede tardar
   entre unas horas y varios días si Apple pide verificación de identidad.
2. **`eas-cli`**. Hoy **no está instalado** en esta máquina (ni global ni en el
   proyecto), y `npx eas …` **no funciona**: npm busca un paquete llamado `eas`,
   que no trae ejecutable, y muere con *"could not determine executable to run"*.
   El paquete es `eas-cli` y el binario se llama `eas`. Dos formas:
   ```bash
   npx eas-cli@latest --version     # sin instalar nada (verificado: 21.3.0)
   npm install -g eas-cli           # o instalarlo y usar `eas …` a secas
   ```
   **En este documento todos los comandos van con `npx eas-cli@latest`.**
3. **`EXPO_TOKEN`** (robot `cursor-eas-testflight`, rol Admin del team
   `oscarwu2007s-team`). Guardalo como secret del environment de Cursor y,
   para el workflow de GitHub, como Actions secret del mismo nombre. **Nunca
   en el repo.** Con eso `eas-cli` ya entra sin `login`.
   El `projectId` ya está en `app.json` (`451307b9-…`): **no** vuelvas a correr
   `eas init`.

Todo lo demás (certificados, provisioning profile, App ID, clave de push) lo crea
**EAS solo** la primera vez que corras el build. Te va a pedir el usuario y la
contraseña de Apple, y el 2FA.

---

## Reutilizar (un comando)

```bash
cd apps/mobile
# EXPO_TOKEN tiene que estar en el environment (Cursor secret o GitHub Actions)
pnpm testflight
```

Eso corre `eas build -p ios --profile production --auto-submit --non-interactive`.
EAS incrementa el `buildNumber` solo (`appVersionSource: remote`). Certificados,
provisioning y la API Key de App Store Connect (`VG6HJA8692`) ya están en el
servidor de Expo.

Lo mismo desde GitHub, a mano: Actions → **TestFlight** → Run workflow
(el archivo es `.github/workflows/testflight.yml`; el botón aparece cuando
ese workflow esté en `main`).

## Los dos comandos (si preferís a mano)

```bash
cd apps/mobile

# 1. Compilar el .ipa firmado para la tienda (~20-40 min en la cola de EAS)
npx eas-cli@latest build --platform ios --profile production --non-interactive

# 2. Subirlo a App Store Connect → TestFlight
npx eas-cli@latest submit --platform ios --latest --non-interactive
```

**Usá `production`, no `preview`.** El perfil `preview` es *ad hoc*: exige
registrar el UDID de cada iPhone a mano y **no** sirve para TestFlight. El de
`production` es distribución de tienda, que es lo que TestFlight acepta.

En el primer `build`, EAS pregunta:

| Pregunta | Qué contestar |
|---|---|
| *Generate a new Apple Distribution Certificate?* | **Sí** |
| *Generate a new Apple Provisioning Profile?* | **Sí** |
| *Register bundle identifier `com.recallyah.app`?* | **Sí** — lo crea en tu cuenta |
| *Set up Push Notifications (APNs key)?* | **Sí** — sin esto el push del gecko nunca va a llegar a iOS |

En el primer `submit`, si la app todavía no existe en App Store Connect, EAS la
crea. Te va a pedir un **nombre único en toda la App Store**: si "Recallyah" está
tomado, elegí otro (el nombre de la ficha se puede cambiar después; el
*bundle identifier* no).

### Cuando ya sepas los IDs (opcional, evita las preguntas)

Después del primer submit, en `eas.json`:

```jsonc
"submit": {
  "production": {
    "ios": {
      "appleId": "tu-apple-id@ejemplo.com",
      "ascAppId": "6123456789",        // App Store Connect → App Information → Apple ID
      "appleTeamId": "ABCDE12345"
    }
  }
}
```

---

## Instalarla en el iPhone

1. App Store Connect → tu app → **TestFlight**.
2. El build aparece en *Processing* unos minutos. Si queda en
   **"Missing Compliance"**, no debería: `ITSAppUsesNonExemptEncryption: false`
   ya está en `app.json` y responde esa pregunta sola.
3. **Internal Testing** → creá un grupo → agregate a vos mismo (tiene que ser un
   usuario de tu equipo de ASC) → asigná el build.
4. Instalá **TestFlight** desde la App Store en el iPhone, entrá con el mismo
   Apple ID, y la app aparece ahí.

---

## Qué cambié para que esto compile y no crashee

### 1. AdMob: App ID de iOS — era un crash al arrancar

`react-native-google-mobile-ads` está en las dependencias, así que el SDK de
Google va **linkeado dentro del binario de iOS** aunque no mostremos ni un
anuncio. Y ese SDK **revienta la app al arrancar** si no encuentra
`GADApplicationIdentifier` en el `Info.plist` — no al pedir un anuncio: al
arrancar. La app se habría cerrado sola apenas la abrías desde TestFlight.

Puse en `app.json` el **App ID de prueba oficial de Google**
(`ca-app-pub-3940256099942544~1458002511`). Es seguro: en iOS
`ADS_SOPORTADO === false`, o sea que la app **no pide un solo anuncio**; el ID
solo existe para que el SDK no proteste.

> **Pendiente para cuando quieras anuncios en iOS:** crear la app iOS en AdMob
> (es gratis y son 2 minutos), reemplazar ese ID por el real, poner la ad unit
> real en `REWARDED_REAL` y borrar la bandera `ADS_SOPORTADO`
> (`src/features/ads/config.ts`).

### 2. Saqué el texto de ATT

El plugin tenía `userTrackingUsageDescription`, que escribe
`NSUserTrackingUsageDescription` en el `Info.plist` — la pantalla de "permitir
rastreo". La app **nunca la muestra** y `DATA-SAFETY.md` + el manifiesto de
privacidad declaran lo contrario (`NSPrivacyTracking: false`, anuncios no
personalizados). Dejarla era contradecirse frente al revisor sin ganar nada.

Si algún día se activan anuncios **personalizados** en iOS hay que volver a
ponerla, junto con `NSPrivacyTracking: true` y los dominios (está documentado en
`DATA-SAFETY.md`).

### Lo que ya estaba bien y no toqué

- `bundleIdentifier: com.recallyah.app`, `privacyManifests` completo,
  `ITSAppUsesNonExemptEncryption: false`, permisos de micrófono y de
  reconocimiento de voz.
- El ícono (`assets/icon.png`) es **opaco** (1024×1024, sin transparencia): Apple
  rechaza los que tienen canal alfa. Este pasa.
- `.easignore` de la raíz ya excluye `apps/mobile/ios/`.
- El módulo nativo `modules/exact-alarm` declara `"platforms": ["android"]` y su
  JS degrada solo en iOS. No rompe el build.
- El número de build lo lleva EAS en remoto (`appVersionSource: "remote"` +
  `autoIncrement`): **no lo toques a mano**. Android e iOS llevan contadores
  separados, así que el primer iOS va a salir con build 1.

### Lo único que no se pudo probar de antemano: CocoaPods + pnpm

`node_modules/.modules.yaml` dice `nodeLinker: "isolated"`: el `node-linker=hoisted`
del `.npmrc` de la raíz **no se está aplicando**. No es un descuido de la máquina —
pnpm 11 ya no lee esos ajustes del `.npmrc` (migraron a `pnpm-workspace.yaml`), así
que ese archivo quedó de adorno desde que se actualizó pnpm. En la práctica no
molestó a nadie: Metro y el build de Android salieron bien igual.

Pero **Android no usa CocoaPods**, así que el layout de symlinks de pnpm nunca se
probó contra `pod install`. Expo lo soporta oficialmente y debería andar; si aun así
el build falla en la fase *Install pods*, el arreglo conocido es mover el ajuste a
`pnpm-workspace.yaml` (`nodeLinker: hoisted`), reinstalar y volver a buildear:

```yaml
# pnpm-workspace.yaml
nodeLinker: hoisted
```

Es lo primero que hay que mirar si el build se cae temprano. No lo cambio de
antemano porque re-linkear todo `node_modules` invalidaría el árbol exacto con el
que se generó el AAB de Android que ya funciona.

### Trampa: en Windows no se puede verificar el proyecto nativo

`npx expo prebuild --platform ios` desde Windows **no genera nada**: avisa
*"Skipping generating the iOS native project files. Run npx expo prebuild again
from macOS or Linux"* y termina con `CommandError: At least one platform must be
enabled when syncing`. No es un error de configuración — es que el prebuild de
iOS necesita macOS/Linux. El `Info.plist`, el `Podfile` y las entitlements los
arma **EAS en su máquina**, así que la primera vez que vas a ver el resultado es
en el build de la nube. No pierdas tiempo intentándolo acá.

Corolario: si algo del `Info.plist` está mal, el error aparece a los ~20 minutos
de cola. Vale la pena leer los primeros logs del build (fase *Prebuild*) apenas
arranca en vez de esperar el `.ipa`.

---

## Qué va a funcionar (y qué no) en ese primer build

| | En iOS |
|---|---|
| La app entera, recordatorios locales, gecko, tienda, notas | **Sí** |
| Backend | El de **producción** (`api.recallyah.com`), horneado en el bundle |
| Anuncios recompensados (botón ×2) | **No** — apagados a propósito en iOS |
| Precio del Pro / comprar | **No** — el producto `pro_monthly` no existe todavía en App Store Connect. La hoja cae al estado "sin precio", que es lo correcto |
| Push del gecko | Solo si aceptaste crear la clave de APNs **y** el backend está desplegado |
| Alarmas exactas | N/A — en iOS las notificaciones locales ya son exactas |

Ojo con lo que dice `LANZAMIENTO.md`: el backend del VPS todavía no está
desplegado con el commit que trae `adsHabilitados`. No afecta a iOS (no hay
anuncios), pero sí a lo que veas de monedas si el server quedó viejo.

---

## Antes de mandarla a la App Store (esto NO bloquea TestFlight)

1. **El precio del Pro.** Sigue vigente lo de `EAS-BUILD.md`: el copy dice
   "$3.99/mes" y activa el plan gratis. Apple rechaza eso (guideline 3.1.1). O se
   crea la suscripción `pro_monthly` en App Store Connect de verdad, o se saca el
   precio del copy y se presenta como beta gratuita.
2. **Restaurar compras** ya existe (`usePro().restaurar`) — Apple lo exige.
3. **Capturas.** Apple pide las del iPhone de 6.9" sí o sí. Y como `app.json`
   tiene `supportsTablet: true`, **también va a pedir las de iPad** y la app tiene
   que verse bien ahí. Si no querés bancarte el iPad, poné
   `"supportsTablet": false` antes del build de la tienda — para TestFlight da
   igual. Confirmá las medidas exactas en App Store Connect: Apple las cambia.
4. **URL de política de privacidad** y de borrado de cuenta
   (`recallyah.com/borrar-cuenta`) en la ficha.
5. **App Privacy** en ASC: se llena a mano y tiene que coincidir con
   `ios.privacyManifests` y con `DATA-SAFETY.md`.
