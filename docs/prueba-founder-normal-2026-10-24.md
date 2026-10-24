# Prueba end-to-end: founder/normal + flujo de QR (24 oct 2026)

Pasos hechos para dejar el entorno local listo y probar en vivo el cambio de
precios founder/normal y el flujo de alta de un gimnasio + un socio por QR.

## 1. Qué se levantó

| Servicio | Dónde | Puerto |
|---|---|---|
| Backend (`recallyah/backend`, `npm run start:dev`) | local | 8787 |
| Recallyah Admin (`recalia-admin`, `npm run dev`) | local | 5190 |
| Recallyah Board (`recallyah-gym`, `npm run dev`) | local | 5191 |
| App móvil (Metro, `pnpm run device` en `recallyah-mono/apps/mobile`) | OPPO por USB | 8081 (+ reverse de 8787) |

MySQL local: contenedor Docker `recallyah-mysql` (se inició con
`docker start recallyah-mysql`, Docker Desktop estaba apagado y hubo que
abrirlo primero).

El script `pnpm run device` necesitó que se autorizara la depuración USB en
el teléfono (diálogo "¿Permitir depuración USB?" → "Permitir siempre desde
esta computadora") antes de poder aplicar los `adb reverse` y arrancar Metro.

## 2. Limpieza de la base de datos local

Se borraron los 5 gimnasios que había (`hola`, `Valerio`, `Gym Prueba`,
`pedrotes`, `pedritos`) y sus 5 dueños, **incluida la cuenta real
`owu16100@gmail.com`** (confirmado explícitamente antes de borrarla, porque
era el correo real del dueño de uno de los gimnasios, no uno de prueba).

Traba encontrada: `gym.deleteMany({})` fallaba con un error de llave foránea
(`exerciseId`) porque `GymBlockExercise.exercise` tiene `onDelete: Restrict`
a propósito (no se puede borrar un ejercicio mientras una rutina lo use).
Se resolvió borrando primero `gymBlockExercise` (104 filas) y después los
gimnasios, que si cascadean bien el resto (sedes, socios, personal, pagos,
rutinas, ejercicios, etc.).

## 3. Gimnasio y dueño nuevos

Creado a mano (vía Prisma, no por la UI, para poder fijar la contraseña
exacta en vez de la que genera `createGym` al azar):

- Gimnasio: **"Gimnasio de prueba"**, país CR, moneda CRC, con su
  "Sede principal" (plan `S` / Inicial por defecto).
- Dueño: **`b@b.com`** / contraseña **`b`** (con `mustChangePassword: true`,
  igual que un alta real — al entrar la primera vez va a pedir cambiarla).
- El QR de la sede principal = el QR del gimnasio (mismo token). Se ve/imprime
  desde Recallyah Board, logueado como `b@b.com`, en la pantalla del QR.

No se cargaron ejercicios/preguntas de onboarding por defecto: el flujo de
alta por QR (`GymJoinService`) se salta el cuestionario normal, así que no
hacían falta para esta prueba puntual.

## 4. Pendiente de probar (a mano, en el teléfono)

1. Abrir Recallyah Board (`localhost:5190` el que ve Admin, `localhost:5191`
   el panel del gimnasio) con `b@b.com` / `b`, cambiar la contraseña cuando
   la pida.
2. Imprimir/ver el QR del gimnasio desde ahí.
3. Desde la app móvil (ya conectada a Metro), registrar una cuenta nueva y
   escanear ese QR (mismo correo u otro, cualquiera de los dos sirve) para
   probar el alta de socio por QR.
4. Confirmar en Board que el socio aparece (o la solicitud pendiente, si el
   correo no coincidía con uno ya cargado como socio).

No se automatizó el paso 3: por la regla de no tocar la sesión del teléfono
(ver memoria `recallyah-session-feedback`), ese paso lo hace la persona, no
el agente.
