# Pendiente: pagos del plan Pro con Paddle

> Estado: **botón listo, falta enchufar Paddle.** Retomamos cuando tengas los
> códigos del dashboard de Paddle (ver "Pendiente de tu lado").

## Contexto / decisión

- **No se puede usar Stripe** → el proveedor de pagos es **Paddle** (asumimos
  **Paddle Billing**, que es lo que reciben las cuentas nuevas; si tu cuenta es
  *Paddle Classic* avisar, cambia un par de líneas).
- Integración elegida: **overlay de Paddle.js** (no un link pelado). Ventajas:
  - El checkout abre **dentro de la app** (overlay), sin redirigir.
  - **Email prellenado** del usuario logueado.
  - Se adjunta el **`userId`** al checkout → habilita el _fulfillment_
    automático por webhook más adelante (marcar la cuenta como Pro).

## Estado actual (ya hecho)

- Sección **"Plan"** en Ajustes (`frontend/src/features/config/screens/ConfigScreen.tsx`)
  con badge "Gratis · Tu plan actual" + botón dorado **"✨ Mejorar a Pro · $3.99 / mes"**.
- El botón es **agnóstico**: hoy abre `VITE_PRO_CHECKOUT_URL` en una pestaña
  nueva (sirve con cualquier link de pago). Si la URL está vacía, muestra un
  aviso recordando configurarla.
- Estilos en `frontend/src/index.css` (`.cfg-plan`, `.cfg-pro-btn`).
- Variables ya creadas: `VITE_PRO_CHECKOUT_URL` en `frontend/.env` y `.env.example`.

> Si solo querés algo rápido YA: generá un checkout link en Paddle y pegalo en
> `VITE_PRO_CHECKOUT_URL`. El botón lo abre tal cual, sin tocar código. El
> overlay de abajo es la versión prolija.

## Pendiente de tu lado (conseguir en el dashboard de Paddle)

1. **Producto + Precio** del plan Pro ($3.99/mes) → anotar el **Price ID** (`pri_...`).
2. **Client-side token** (Paddle → Developer Tools → Authentication → *client-side token*).
3. **Aprobar el dominio/web** en Paddle (Checkout settings → approved domains).
   Necesario solo para **producción**; en **sandbox** se puede probar ya.
4. Definir el entorno: **sandbox** (pruebas) o **production**.

## Variables de entorno a completar (`frontend/.env`)

```env
VITE_PADDLE_CLIENT_TOKEN=""      # client-side token de Paddle
VITE_PADDLE_PRICE_ID=""          # price del plan Pro (pri_...)
VITE_PADDLE_ENV="sandbox"        # "sandbox" o "production"
```
> Tras completarlas, **reiniciar el dev server de Vite** (lee `.env` al arrancar).

## Qué falta implementar (lo hago cuando estén los códigos)

1. Cargar **Paddle.js v2** (`https://cdn.paddle.com/paddle/v2/paddle.js`) —
   dinámicamente o en `index.html`.
2. Inicializar: `Paddle.Environment.set(env)` + `Paddle.Initialize({ token })`.
3. En el botón "Mejorar a Pro", reemplazar el `window.open(link)` por:
   ```js
   Paddle.Checkout.open({
     items: [{ priceId: VITE_PADDLE_PRICE_ID, quantity: 1 }],
     customer: { email: user.email },
     customData: { userId: user.id },
   });
   ```
   (Se puede dejar el link como _fallback_ si Paddle.js no cargó.)

## Fulfillment automático (fase 2, opcional)

Para que la cuenta pase a **Pro sola** después de pagar (y se levanten los
límites del plan Free):

- **Webhook de Paddle** en el backend (NestJS): escuchar
  `subscription.activated` / `transaction.completed`, leer `customData.userId`,
  y marcar al usuario como Pro.
- Requiere agregar un campo **`plan`** (`free` | `pro`) al modelo `User`
  (Prisma) + migración, y aplicar los límites según el plan.
- **Verificar la firma** del webhook con el secret de Paddle.

## Notas

- Paddle es **Merchant of Record**: maneja impuestos/IVA por vos (por eso es
  buena alternativa si no podés Stripe).
- El botón y la UI ya existen; lo único que falta del lado del código es
  enchufar Paddle.js con tus 3 valores de entorno (+ el webhook para la fase 2).
