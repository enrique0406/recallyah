# Configuración de Brevo (whitelist / correos transaccionales)

El sistema de whitelist envía el correo de confirmación con la **API transaccional
de Brevo** (no SMTP, no plantillas de Brevo: el HTML va en el código). Acá está
**lo que falta configurar** para dejarlo listo en producción.

## Estado actual (ya hecho en el código)

- Envío implementado en `src/modules/whitelist/infrastructure/email/brevo-email.service.ts`
  (POST a `https://api.brevo.com/v3/smtp/email` con el header `api-key`).
- Plantilla HTML inline en `infrastructure/email/templates/whitelist-confirmation.template.ts`.
- Endpoint `POST /api/whitelist { email }` → guarda en MySQL + envía el correo.
- Variables leídas por `ConfigService`: `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`.
- Probado en vivo: Brevo respondió **HTTP 201** con `messageId` (con el remitente actual ya verificado).

## Variables de entorno (`backend/.env`)

```env
BREVO_API_KEY="xkeysib-...."        # API key transaccional de Brevo
BREVO_SENDER_EMAIL="hola@recallyah.com"  # DEBE ser un remitente verificado en Brevo
BREVO_SENDER_NAME="Recallyah"
```

> Hoy `BREVO_SENDER_EMAIL` está en `dehanose@gmail.com` (verificado como *single sender*,
> por eso el envío funciona). Para producción conviene un remitente del dominio propio.

---

## Lo que FALTA configurar en el panel de Brevo

### 1. 🔐 Rotar la API key (importante)

La key actual se compartió en texto plano (chat). Generá una nueva y reemplazala:

1. Brevo → **SMTP & API → API Keys**.
2. Borrá la key vieja y creá una **nueva** (tipo *API key*, no SMTP).
3. Pegala en `backend/.env` (`BREVO_API_KEY`). Nunca la subas a git (`.env` está en `.gitignore`).

### 2. ✉️ Verificar el remitente (sin esto, Brevo rechaza el envío)

**Opción A — Single sender (rápido, para empezar):**
1. Brevo → **Senders, Domains & Dedicated IPs → Senders → Add a sender**.
2. Poné el correo (ej. `hola@recallyah.com`) y confirmá el mail de verificación que llega.
3. Ese mismo valor va en `BREVO_SENDER_EMAIL`.

**Opción B — Dominio autenticado (recomendado para producción):**
Mejor entregabilidad (menos spam). Requiere acceso al DNS de `recallyah.com`.
1. Brevo → **Senders, Domains & Dedicated IPs → Domains → Add a domain** → `recallyah.com`.
2. Brevo te da registros DNS; agregalos en tu proveedor de dominio:
   - **DKIM** (TXT) — firma los correos.
   - **SPF** (TXT) — autoriza a Brevo a enviar por tu dominio.
   - **DMARC** (TXT, recomendado): `v=DMARC1; p=none; rua=mailto:dmarc@recallyah.com`.
   - El registro de **verificación de dominio** (TXT) que indique Brevo.
3. Esperá la propagación y pulsá **Verify** en Brevo (puede tardar minutos/horas).
4. Usá cualquier `algo@recallyah.com` como `BREVO_SENDER_EMAIL`.

### 3. 📊 Plan y límites de envío

- Revisá tu plan: el **gratis de Brevo** permite ~300 correos/día. Si esperás más altas
  en la beta, considerá un plan pago o controlá el ritmo.
- El endpoint ya tiene **rate limit** (10 req/60s por IP) para no abusar.

### 4. 🧾 (Opcional) Buenas prácticas de correo

- **Pie con motivo**: la plantilla ya dice por qué recibe el correo y con qué dirección.
- **Lista de contactos**: si querés gestionar la whitelist también en Brevo (campañas
  futuras), podés sincronizar los correos a una *Contact List* vía la API de contactos.
  Hoy la fuente de verdad es la tabla MySQL `whitelist_entries`.

---

## Verificar que funciona

Con el backend corriendo:

```bash
# Alta (debería responder 201 y enviar el correo)
curl -s -X POST http://localhost:8787/api/whitelist \
  -H "Content-Type: application/json" \
  -d '{"email":"tu-correo-de-prueba@gmail.com"}'

# Conteo
curl -s http://localhost:8787/api/whitelist/count
```

- **201** + el correo llega → todo OK.
- Si NO llega el correo pero el alta dio 201: el envío es *best-effort*. Revisá los logs
  del backend (`Brevo respondió 4xx: ...`). Causas típicas:
  - `BREVO_SENDER_EMAIL` no verificado → verificá el remitente (paso 2).
  - `BREVO_API_KEY` inválida o revocada → regenerá la key (paso 1).
  - Límite diario alcanzado → plan/ritmo (paso 3).

## Resolución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| `brevo-401` en logs | API key inválida | Regenerar key (paso 1) |
| `brevo-400` "sender not valid" | Remitente sin verificar | Verificar sender/dominio (paso 2) |
| Correos caen en spam | Falta DKIM/SPF/DMARC | Autenticar el dominio (paso 2-B) |
| `email-not-configured` | `BREVO_API_KEY` vacía | Setear la variable en `.env` |
