# Google Play — Data Safety (formulario de la consola)

Fuente de verdad de lo que hay que declarar en Play Console → **Data safety**. Refleja
el comportamiento REAL del código (verificado), incluida la integración de **AdMob**
(anuncios recompensados). El manifiesto de privacidad de iOS ya está en `app.json`
(`ios.privacyManifests`) y debe quedar consistente con esto.

Regla general: todo es **App functionality** salvo el identificador de publicidad,
que es **Advertising or marketing**. **No** hay tracking entre apps (sin ATT/IDFA para
seguimiento) mientras los anuncios sean no personalizados.

## Data collected / shared

| Dato | Colectado | Compartido | Propósito | Destinatario |
|---|---|---|---|---|
| Email | Sí | No | Cuenta, correos transaccionales | Brevo |
| Nombre | Sí | No | Cuenta | Brevo |
| Contenido del usuario (hábitos, rutinas, notas, tags) | Sí | No | Funcionalidad; backup | Backblaze (backup) |
| Texto del asistente + nombres de tags | Sí (con consentimiento) | Sí | Extraer hábitos con IA | OpenAI |
| Audio de dictado | Procesado por el SO | No | Transcripción (opt-in) | Reconocedor Google/Apple |
| Identificador del dispositivo / push token | Sí | Sí | Notificaciones (opt-in) | Expo, Firebase Cloud Messaging |
| **Identificador de publicidad (Ad ID)** | **Sí (si mira anuncios)** | **Sí** | **Anuncios recompensados, antifraude** | **Google AdMob** |
| Historial de compras | Sí | No | Pro + monedas (IAP) | Google Play / expo-iap |
| Diagnóstico / crashes + user id | Sí (backend) | Sí | Estabilidad | Sentry |

## Puntos clave para la consola

- **Ads / Advertising ID**: al integrar AdMob, marcar en la sección de la consola
  "**Does your app use an advertising ID?**" → **Sí**. Declarar el "Device or other IDs"
  como colectado y compartido, propósito **Advertising or marketing** + **Fraud prevention**.
- **Consent (UMP)**: los anuncios usan el formulario de consentimiento de Google (UMP)
  según región. Anuncios **no personalizados** por defecto → sin ATT en iOS y
  `NSPrivacyTracking = false` sigue siendo correcto. Si en el futuro se activan anuncios
  **personalizados**, hay que: pedir ATT en iOS (`NSUserTrackingUsageDescription`),
  poner `NSPrivacyTracking = true` + dominios, y cambiar el propósito del Ad ID.
- **Data deletion**: ya existe borrado de cuenta in-app y por web (declararlo en el
  campo de URL de borrado: `recallyah.com/borrar-cuenta`).
- **Ficha**: declarar que la app tiene **compras dentro de la app** (IAP vía `expo-iap`)
  y **anuncios**.

## Consistencia con iOS (`app.json`)

Hoy `ios.privacyManifests` declara Email, Name, OtherUserContent, AudioData, DeviceID,
PurchaseHistory. Al encender AdMob hay que **añadir** el tipo de dato del Ad ID:

```jsonc
{
  "NSPrivacyCollectedDataType": "NSPrivacyCollectedDataTypeDeviceID",
  "NSPrivacyCollectedDataTypeLinked": true,
  "NSPrivacyCollectedDataTypeTracking": false,
  "NSPrivacyCollectedDataTypePurposes": [
    "NSPrivacyCollectedDataTypePurposeAppFunctionality",
    "NSPrivacyCollectedDataTypePurposeThirdPartyAdvertising"
  ]
}
```

(El plugin de `react-native-google-mobile-ads` agrega además las SKAdNetwork IDs.)
