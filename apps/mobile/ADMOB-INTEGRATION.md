# AdMob — anuncios recompensados (rewarded)

Estado: **integrado en el código** (SDK instalado, plugin configurado, servicio y
botones conectados). **Falta un build nativo** para verlo andar: el SDK es nativo,
no corre en Expo Go ni en un dev build viejo.

**Único formato: rewarded.** No hay banners, ni interstitials, ni rewarded
interstitials, ni app-open, ni nativos — y no conviene agregarlos sin volver a
tocar la política de privacidad y el formulario de Data Safety.

## Qué hay dónde

| Archivo | Qué hace |
| --- | --- |
| `app.json` → plugin `react-native-google-mobile-ads` | App ID de Android en el AndroidManifest (`com.google.android.gms.ads.APPLICATION_ID`) |
| `src/features/ads/config.ts` | IDs, interruptor prueba/producción, premio, caducidades |
| `src/features/ads/sdk.ts` | `require` perezoso y guardado del SDK nativo |
| `src/features/ads/AdService.ts` | consentimiento (UMP) + init + precarga + mostrar + recargar |
| `src/features/ads/useAds.ts` | `useRewardedAds()` para los botones |
| `app/_layout.tsx` | `initAds()` al arrancar la app |
| `app/tienda.tsx` | tarjeta "Ver un anuncio" (+7 geckcoin) |
| `src/features/coins/DailyRewardCard.tsx` | botón "Ver anuncio ×2" del cobro diario |

## IDs

```
App ID (Android):        ca-app-pub-8879912967464787~1680954736
Ad unit rewarded (And.): ca-app-pub-8879912967464787/9459106473
```

**Prueba vs. producción es automático:** con `__DEV__` (Metro/dev build) se usan
las unidades de prueba **oficiales de Google**; en un build de release, las reales.
Pedir anuncios reales desde desarrollo es tráfico inválido y motivo de suspensión
de la cuenta, así que el default nunca es el ID real.

Para verificar las unidades reales una vez desde un dev build:

```bash
EXPO_PUBLIC_ADS_REAL=1 pnpm start
```

**iOS está apagado a propósito** (`ADS_SOPORTADO = Platform.OS === "android"`):
todavía no existe la app en AdMob, y sin `GADApplicationIdentifier` en el
Info.plist el SDK nativo **crashea** al inicializar. Para encenderlo: crear la app
+ ad unit de iOS, agregar `"iosAppId"` al plugin en `app.json`, poner la unidad en
`REWARDED_REAL` y borrar la bandera. Además, en `app.json` hay que sumar el
propósito `ThirdPartyAdvertising` al `DeviceID` de `privacyManifests` (ver
`DATA-SAFETY.md`).

## Cómo se usa

```ts
import { useRewardedAds } from "../src/features/ads";

const ads = useRewardedAds();          // precarga uno al montar la pantalla

// SOLO desde el onPress de un botón:
const r = await ads.ver({
  onEarnedReward: (premio) => { /* acá se acreditan las geckcoins */ },
});
// r.earned  → lo vio completo
// r.error   → "unavailable" | "busy" | "load-failed" | "show-failed" | null
```

`ads.ocupado` sirve para deshabilitar el botón y mostrar el spinner;
`ads.disponible` es `false` si no hay módulo nativo, la plataforma no tiene ad
unit, o el usuario negó el consentimiento.

Ciclo que implementa `AdService`, tal como lo pide Google: inicializar una vez →
precargar antes del botón → mostrar solo por gesto del usuario → tirar la
instancia (son de un solo uso) → precargar la siguiente. Además: descarta el
precargado si pasaron 45 min (caduca cerca de la hora) y corta la espera a los 12 s
para no dejar el botón girando.

El consentimiento se resuelve con **UMP** (`AdsConsent.gatherConsent()`) antes de
inicializar. Fuera de la EEA / los estados de EE.UU. con ley de privacidad no
muestra ningún formulario y sigue de largo.

Las peticiones van con `requestNonPersonalizedAdsOnly: true`
(`SOLO_ADS_NO_PERSONALIZADOS`), que es lo que ya declaran la política de
privacidad, los términos y `DATA-SAFETY.md`. Activar personalizados implica
cambiar esos tres documentos y el manifiesto de privacidad de iOS primero.

## Lo que FALTA (backend)

El anuncio se muestra de verdad, pero **el premio todavía no se acredita**:

1. **`POST /coins/ad-reward`** (no existe): acredita `AD_REWARD_GECKCOIN` (7),
   idempotente por día, gateado por `ADS_ENABLED`. El seam está marcado en
   `app/tienda.tsx` (`onEarnedReward`). Mientras no exista, en desarrollo el
   crédito se simula en local (`previewCredit`) y el aviso al usuario dice que el
   crédito automático llega en la próxima versión — al conectarlo, poner
   `AD_REWARD_SE_ACREDITA = true` en `config.ts` para cambiar ese texto.
2. **`POST /coins/ad-bonus`** (el ×2) ya existe, pero confía en el cliente.
3. **Verificación server-side (SSV)** de AdMob para los dos: sin eso, un cliente
   modificado acredita monedas sin ver nada.

## Checklist para encender en producción

1. Endpoint `ad-reward` + SSV en el backend, y `ADS_ENABLED=true` en el `.env` del VPS.
2. `eas build --profile preview --platform android` y probar con las TestIds
   (tienda → "Ver un anuncio", y el ×2 del cobro diario).
3. Recién después, un build de release para ver las unidades reales.
4. Play Console: **Data Safety** con Ad ID = sí (ver `DATA-SAFETY.md`) y anuncios
   declarados en la ficha — ya está hecho.
5. Opcional: `MobileAds().openAdInspector()` desde Ajustes para depurar relleno.
