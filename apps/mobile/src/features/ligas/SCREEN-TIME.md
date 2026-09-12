# Tiempo de pantalla para Ligas — listo, sin activar

La medición real está **armada y apagada**. `SCREEN_TIME_LIVE` en
`recoveredTime.ts` es `false`: el sync sigue mandando el delta de prueba
(`PLACEHOLDER_SECONDS_DELTA = 60`). Cuando Oscar pida activarla, se cambia
ese flag a `true` y se hace un **development build** (no Expo Go).

---

## iOS — lo que tenés que hacer VOS (Apple)

El Account Holder del equipo (`P89SU79ZX7`, bundle `com.recallyah.app`,
App Store ID `6794951200`) tiene que pedir el entitlement de **distribución**.
Sin eso no se puede subir a TestFlight ni App Store un binario que use Screen
Time. El de **development** se puede probar en un iPhone tuyo sin aprobación.

### Pasos exactos

1. Entrá a [developer.apple.com](https://developer.apple.com) con la cuenta
   **Account Holder** (no Admin / Developer).
2. Abrí el formulario:
   [Family Controls (Distribution)](https://developer.apple.com/contact/request/family-controls-distribution)
   También está en *Certificates, Identifiers & Profiles → Capability Requests*.
3. Completá **un request por bundle ID**. Hoy solo hace falta el de la app:
   `com.recallyah.app`.
   Si más adelante agregamos extensiones (Device Activity Monitor / Report /
   Shield), hay que **repetir el formulario** con cada bundle
   (`com.recallyah.app.DeviceActivityMonitor`, etc.). Apple solo deja un
   bundle por envío.
4. Campos que pide el formulario (los textos varían un poco; estos son los
   que Apple y los foros confirman):
   - **Bundle ID**: `com.recallyah.app`
   - **App name / Apple ID numérico**: Recallyah / `6794951200`
   - **Team ID**: `P89SU79ZX7`
   - **Qué APIs usás**: FamilyControls (autorización individual),
     DeviceActivity (monitoreo). ManagedSettings/Shields **no** los
     necesitamos para Ligas (no bloqueamos apps).
   - **Caso de uso**: bienestar digital / self-control. El usuario recupera
     tiempo al **no** usar redes, juegos y entretenimiento. Música y
     productividad son neutras. **No** es analítica ni publicidad.
   - **Individual vs padre/hijo**: individual (`AuthorizationCenter` `.individual`),
     no Family Sharing de un menor.
   - Privacy policy / web de la app si lo piden.
5. Mandá el mismo texto para cada extensión futura. No cambies la historia.
6. Estado: *Certificates, Identifiers & Profiles → Capability Requests →
   Family Controls*. Aprobado = **Assigned**. También llega mail.
7. Cuando esté Assigned: Identifiers → `com.recallyah.app` → Additional
   Capabilities → marcar **Family Controls (Distribution)** → Save.
   Regenerar el provisioning de distribución (EAS lo hace solo si el App ID
   ya tiene el capability).

### Cuánto tarda

Apple lo revisa a mano. Reportes reales: desde **minutos / 1 día hábil**
hasta **4 días** en el caso típico; a veces **1–5 semanas**. Si pasa de 3
semanas, ticket de Developer Support con el Team ID. Si rechazan, no dan
motivo: reenviar con el caso de uso más claro (bienestar, no tracking).

### Qué falta en el código (cuando Apple apruebe)

No tocar el resto de la app. Solo:

1. En `app.json` → `expo.ios.entitlements` (o el `.entitlements` que genere
   prebuild):
   ```
   com.apple.developer.family-controls = true
   ```
   Hoy **no** está: si lo ponemos sin el capability en el App ID, el
   signing de TestFlight rompe.
2. **No hace falta** una clave `NS…UsageDescription` en Info.plist para
   Family Controls. La autorización es `AuthorizationCenter.shared.requestAuthorization(for: .individual)`.
3. Development build (`expo-dev-client` ya está). **No corre en Expo Go**.
4. Módulo nativo iOS (Swift) todavía no está linkeado a propósito. El
   provider `ios-screentime` sigue en `isAvailable() = false`.
5. Poner `SCREEN_TIME_LIVE = true` cuando iOS y Android estén validados.

### Límite real de la API de Apple

Screen Time **no** te da “Instagram = 2 h” como Android. Da tokens opacos +
eventos de DeviceActivity. El cálculo de Ligas en iOS será por umbrales /
selección de categorías del usuario (`FamilyActivityPicker`), no por
package name. El modelo `recuperado = transcurrido − distrae` se mantiene;
cambia la fuente.

Docs oficiales:
- [Requesting the Family Controls entitlement](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement)
- Formulario: https://developer.apple.com/contact/request/family-controls-distribution

---

## Android — flujo ya armado (sin activar)

`PACKAGE_USAGE_STATS` **no** es un permiso runtime (`requestPermissions` no
sirve). El usuario lo prende en:

**Ajustes → Acceso especial → Uso de datos de apps → Recallyah**

### Qué hay en el repo

| Pieza | Dónde |
|---|---|
| Permiso en el manifest | `plugins/withUsageStats.js` (ya en `app.json`) |
| Nativo (check + Intent + query) | `modules/usage-stats/` |
| Categorías (redes/juegos restan) | `packageCategories.ts` |
| Provider | `recoveredTime.ts` → `android-usagestats` |

### Cómo se detecta si ya lo activó

`AppOpsManager.OPSTR_GET_USAGE_STATS` == `MODE_ALLOWED`
(`hasUsageAccess()`). Se consulta cada vez; el usuario puede revocarlo.

### Intent

`Settings.ACTION_USAGE_ACCESS_SETTINGS` con `package:<id>`. Si la ROM no
filtra por paquete, se abre la lista completa. No hay diálogo in-app.

### Manifest

```xml
<uses-permission android:name="android.permission.PACKAGE_USAGE_STATS"
  tools:ignore="ProtectedPermissions" />
```

Lo inyecta el plugin. Play Console: hay que declarar “Usage data access”
al publicar (permiso sensible).

### Fallback

Si `SCREEN_TIME_LIVE` es false, o el módulo no está (Expo Go / dev client
viejo), o el usuario no activó el acceso → se manda el **placeholder de
siempre**. Ligas no se rompe.

### Para activar de verdad

1. `SCREEN_TIME_LIVE = true`
2. Development / EAS build (el módulo Kotlin no existe en Expo Go)
3. Pedir el permiso en UI (Ajustes o la primera vez en Ligas) con
   `provider.requestPermission()`
4. En Play Console, el formulario de permisos sensibles
