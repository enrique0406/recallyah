# AdMob (anuncios recompensados) — integración turnkey

Estado: **código listo abajo, sin instalar**. Requiere tu cuenta de AdMob (App IDs +
ad units) y un **build nativo EAS** (el SDK es nativo; no corre en Expo Go ni se puede
probar en este entorno). Por eso no se commiteó el SDK: instalar un módulo nativo que
no se puede compilar acá tocaría el lockfile del monorepo sin poder verificar el build.

La política y los términos (web + móvil) **ya declaran los anuncios**; ver
`DATA-SAFETY.md` para el formulario de Play.

## 1. Instalar (pnpm, desde `apps/mobile`)

```bash
npx expo install react-native-google-mobile-ads
```

## 2. `app.json` → agregar el plugin (con TUS App IDs de AdMob)

```jsonc
"plugins": [
  // …los que ya están…
  [
    "react-native-google-mobile-ads",
    {
      "androidAppId": "ca-app-pub-XXXXXXXX~XXXXXXXX",
      "iosAppId": "ca-app-pub-XXXXXXXX~XXXXXXXX",
      "userTrackingUsageDescription": "Usamos esto solo para mostrarte anuncios recompensados opcionales; no seguimos tu actividad en otras apps."
    }
  ]
]
```

## 3. Módulo de anuncios (crear `src/features/ads/`)

**`config.ts`** — gateado: `ADS_ENABLED=false` hasta tener las ad units reales.
```ts
import { Platform } from "react-native";
import { TestIds } from "react-native-google-mobile-ads";

export const ADS_ENABLED = false; // → true cuando existan ad units + build
export const AD_REWARD_GECKCOIN = 7;

export const REWARDED_AD_UNIT =
  ADS_ENABLED
    ? (Platform.select({
        ios: "ca-app-pub-XXX/XXX",
        android: "ca-app-pub-XXX/XXX",
        default: TestIds.REWARDED,
      }) as string)
    : TestIds.REWARDED; // unidad de PRUEBA de Google (no paga)
```

**`consent.ts`** — UMP (obligatorio en GDPR/US):
```ts
import { AdsConsent } from "react-native-google-mobile-ads";

export async function ensureAdConsent(): Promise<void> {
  await AdsConsent.requestInfoUpdate();
  await AdsConsent.loadAndShowConsentFormIfRequired();
}
```

**`rewarded.ts`** — carga + muestra, resuelve `true` si ganó la recompensa:
```ts
import mobileAds, {
  RewardedAd, RewardedAdEventType, AdEventType,
} from "react-native-google-mobile-ads";
import { REWARDED_AD_UNIT } from "./config";
import { ensureAdConsent } from "./consent";

let init = false;
async function ready() {
  if (init) return;
  await ensureAdConsent();
  await mobileAds().initialize();
  init = true;
}

export async function showRewardedAd(): Promise<boolean> {
  await ready();
  return new Promise((resolve) => {
    const ad = RewardedAd.createForAdRequest(REWARDED_AD_UNIT);
    let earned = false;
    const cleanup: Array<() => void> = [];
    const off = () => cleanup.forEach((f) => f());
    cleanup.push(ad.addAdEventListener(RewardedAdEventType.LOADED, () => ad.show()));
    cleanup.push(ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { earned = true; }));
    cleanup.push(ad.addAdEventListener(AdEventType.CLOSED, () => { off(); resolve(earned); }));
    cleanup.push(ad.addAdEventListener(AdEventType.ERROR, () => { off(); resolve(false); }));
    ad.load();
  });
}
```

## 4. Wiring (donde hoy dice "Próximamente")

- `app/tienda.tsx` — el `AdCard` (+7 geckcoin): `onPress` → si `ADS_ENABLED`,
  `const ok = await showRewardedAd(); if (ok) creditá +7 geckcoin`; si no, `proximamente(...)`.
- `src/features/coins/DailyRewardCard.tsx` — el botón "Ver anuncio ×2": antes de
  `duplicar()`, `const ok = await showRewardedAd(); if (ok) duplicar()`.

**Backend**: el ×2 ya tiene endpoint (`POST /coins/ad-bonus`, gateado por `ADS_ENABLED`).
Para el **+7 geckcoin** de la tienda falta un endpoint equivalente (acredita 7 geckcoin,
idempotente por día, gateado por `ADS_ENABLED`). Recomendado: **verificación server-side
(SSV)** de AdMob para no confiar en el cliente al acreditar.

## 5. Checklist para encender

1. Crear app + ad units (rewarded) en AdMob (Android + iOS).
2. Poner App IDs en `app.json` y ad units en `config.ts`; `ADS_ENABLED = true`.
3. `app.json` iOS: agregar el propósito `ThirdPartyAdvertising` al `DeviceID` (ver `DATA-SAFETY.md`).
4. Endpoint `+7 geckcoin` en el backend (con SSV).
5. **Build EAS** (dev/preview) y probar el flujo con las TestIds antes de las reales.
6. Play Console: completar **Data Safety** (Ad ID = sí) y declarar anuncios en la ficha.
