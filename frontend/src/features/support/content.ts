// Texto de la página de soporte (/soporte). Vive separado del componente por la
// misma razón que los legales: el contenido cambia seguido y el renderer no.
//
// OJO: esto NO tiene gemelo en el móvil. Los documentos legales sí (content.ts ↔
// packages/core/src/legal.ts, que deben quedar idénticos byte a byte), pero esta
// página es sólo web: es la URL pública de soporte que piden Google Play y App
// Store, y a la que se llega sin instalar la app ni iniciar sesión.

export const CONTACTO = 'recalliaofficial@gmail.com';

// Lo que le pedimos a la gente que incluya en el correo. Cuanto más específico,
// menos ida y vuelta: casi todos los reportes llegan sin versión ni modelo.
export const QUE_INCLUIR = [
  'Qué esperabas que pasara y qué pasó en su lugar.',
  'Tu teléfono o navegador, y la versión de la app si la sabés.',
  'El correo con el que entrás a Recallyah.',
  'Una captura, si se puede.',
];

export type Problema = { q: string; a: string };

// Problemas operativos: lo que rompe de verdad. La FAQ del landing es otra cosa
// (vende la app); ésta la lee alguien que ya tiene un problema.
export const PROBLEMAS: Problema[] = [
  {
    q: 'No me llegan los recordatorios',
    a: 'Primero revisá que las notificaciones estén activadas en Ajustes de Recallyah y también en las del sistema. En Android, varias marcas (Xiaomi, OPPO, Samsung, Huawei) apagan las apps en segundo plano para ahorrar batería: buscá "optimización de batería" o "inicio automático" en los ajustes del teléfono y dejá a Recallyah sin restricciones. Si un recordatorio llega tarde o no llega, casi siempre es eso.',
  },
  {
    q: 'Perdí la racha',
    a: 'La racha cuenta días seguidos, así que se corta si pasa un día sin completar nada — pero tus puntos y tu progreso quedan intactos, y la mascota no retrocede. Podés retomarla cuando quieras. No borramos nada al cortarse una racha.',
  },
  {
    q: 'No puedo entrar a mi cuenta',
    a: 'Si olvidaste la contraseña, pedí el enlace de restablecimiento desde la pantalla de inicio de sesión y revisá también la carpeta de spam. El enlace vence, así que si tardaste, pedí uno nuevo. Si entrás con Google, usá siempre ese mismo botón: la cuenta de Google no tiene contraseña propia en Recallyah.',
  },
  {
    q: 'No me llegó el correo de verificación',
    a: 'Mirá en spam o promociones. Podés reenviarlo desde Ajustes. Verificar el correo no bloquea nada: la app funciona igual mientras tanto, es sólo para poder recuperar la cuenta.',
  },
  {
    q: 'El asistente de IA no responde',
    a: 'El asistente sólo funciona si aceptaste que tu texto se procese, porque se envía a un proveedor externo. Si lo rechazaste o lo apagaste, se desactiva. Podés encenderlo o apagarlo cuando quieras en Ajustes → Privacidad → Asistente de IA. También hay un límite diario de usos: si lo alcanzaste, vuelve a estar disponible al día siguiente.',
  },
  {
    q: 'Compré Pro y no se activó',
    a: 'Las tiendas a veces tardan unos minutos en confirmar el pago. Si pasó un rato, abrí Ajustes → Plan y usá la opción de restaurar compras: eso vuelve a preguntarle a Google Play o App Store por tus suscripciones activas. Entrá con la misma cuenta de tienda con la que compraste. Si aun así no aparece, escribinos con el comprobante.',
  },
];
