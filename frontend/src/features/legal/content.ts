// Textos legales de Recallyah.
//
// ⚠️ ESTE ARCHIVO TIENE UN GEMELO EN OTRO REPO. NO es una fuente única:
//     repo `recallyah-mono` → packages/core/src/legal.ts             (el móvil)
//     repo `recallyah`      → frontend/src/features/legal/content.ts (la web)
//
// Los dos archivos son BYTE A BYTE IDÉNTICOS y tienen que seguir siéndolo. Son repos
// separados: ningún import los une, ningún test los compara, nada avisa si divergen.
// Si tocás uno y no el otro, la política de una de las dos superficies pasa a mentir —
// y la del móvil es la que lee el revisor de Google Play.
//
// NO es hipotético, ya pasó: el 16/07/2026 se corrigió la web (los terceros reales, el
// audio que no va a OpenAI) y este archivo se quedó semanas afirmando "el único tercero"
// y "ese texto y ese audio se envían a OpenAI". Al editar, aplicá el MISMO cambio en los
// dos, en el mismo momento.
//
// Dentro de cada repo sí es fuente única: el texto vivía como JSX a mano en cada pantalla
// y se desincronizó — la web siguió afirmando "no compartimos tus datos con terceros"
// meses después de que el asistente empezara a mandar texto a OpenAI. Una política de
// privacidad que miente no es deuda técnica, es un problema legal. Cada superficie sólo
// aporta su renderer.
//
// REGLA AL EDITAR: cada afirmación de acá abajo tiene que ser verificable contra el
// código, y la lista de terceros tiene que estar COMPLETA. La versión anterior falló en
// las dos direcciones a la vez: decía que el audio del dictado se manda a OpenAI (no es
// cierto: lo procesa el reconocedor del sistema, y a OpenAI sólo va el texto) y a la vez
// afirmaba que la IA era "el único tercero", con Expo/FCM, Brevo, Sentry, Backblaze y
// Cloudflare recibiendo datos. Si sumás un proveedor, sumalo también acá.
//
// Es data pura a propósito: sin JSX, sin dependencias. React Native y el DOM pintan
// los mismos bloques con componentes distintos (apps/mobile/src/features/legal/LegalDoc.tsx
// y frontend/src/features/legal/LegalDoc.tsx).

export type Bloque =
  | { tipo: "p"; texto: string }
  | { tipo: "h"; texto: string }
  | { tipo: "li"; texto: string }
  | { tipo: "meta"; texto: string };

export interface Documento {
  titulo: string;
  bloques: Bloque[];
}

/** Único canal de contacto publicado. No agregar otros: si cambia, cambia acá. */
export const CONTACTO = "recalliaofficial@gmail.com";

// En los textos, **esto** se renderiza en negrita (ver los RichText de cada renderer).
export const PRIVACIDAD: Documento = {
  titulo: "Política de Privacidad",
  bloques: [
    { tipo: "meta", texto: "Última actualización: 16 de julio de 2026" },
    {
      tipo: "p",
      texto:
        "En **Recallyah** creemos que tus rutinas, hábitos y notas son tuyos. Esta política explica de forma sencilla qué datos guardamos, dónde y para qué.",
    },

    { tipo: "h", texto: "Qué datos guardamos" },
    {
      tipo: "li",
      texto:
        "**Tu cuenta:** el correo electrónico y una versión cifrada de tu contraseña, necesarios para iniciar sesión.",
    },
    {
      tipo: "li",
      texto:
        "**Tu contenido:** las rutinas, hábitos, notas, etiquetas y preferencias que creás dentro de Recallyah.",
    },
    {
      tipo: "li",
      texto:
        "**Notificaciones:** si activás avisos, guardamos un identificador del dispositivo (token de push) con el único fin de enviarte los avisos que pediste. Se elimina cuando cerrás sesión.",
    },

    { tipo: "h", texto: "Dónde se guardan" },
    {
      tipo: "p",
      texto:
        "Tu contenido se guarda en tu cuenta en nuestro servidor para que puedas acceder a él desde cualquier dispositivo. Recallyah necesita conexión a internet para funcionar.",
    },

    { tipo: "h", texto: "Para qué los usamos" },
    {
      tipo: "p",
      texto:
        "Únicamente para que Recallyah funcione: autenticarte, guardar y sincronizar tu información. **No vendemos tus datos** ni usamos analítica de terceros. La **app** puede mostrarte **anuncios recompensados opcionales** —los ves solo si elegís mirarlos para ganar monedas del juego— a través de Google AdMob; **no hay anuncios en la web ni en el resto de la app**, y no usamos tus datos para publicidad personalizada fuera del consentimiento que te pedimos. Para que la app funcione trabajamos con algunos proveedores que procesan datos por encargo nuestro — te los listamos todos más abajo, con qué recibe cada uno.",
    },

    { tipo: "h", texto: "Asistente de inteligencia artificial" },
    {
      tipo: "p",
      texto:
        "El asistente de Recallyah crea hábitos y rutinas a partir de lo que le escribís o le dictás. Para eso, **ese texto se envía a OpenAI**, que lo procesa por nosotros y nos devuelve los hábitos detectados.",
    },
    {
      tipo: "li",
      texto:
        "**Qué se envía:** el texto que escribís en el asistente y, junto con él, **los nombres de las etiquetas que ya tenés creadas** — para que el asistente reutilice las tuyas en vez de inventar duplicados. Nada más: ni tu correo, ni tus notas, ni tu historial de completados.",
    },
    {
      tipo: "li",
      texto:
        "**Dictado por voz:** el dictado no manda audio a OpenAI. Cuando dictás, el audio lo procesa el reconocedor de voz de tu sistema operativo (Google en Android, Apple en iPhone). Según la configuración de tu dispositivo, ese servicio puede enviar el audio a los servidores de Google o Apple para transcribirlo, y en ese caso se rige por sus políticas de privacidad. El audio no pasa por los servidores de Recallyah: a nosotros nos llega únicamente el texto transcrito. El dictado es opcional; podés escribir tus hábitos y notas a mano.",
    },
    {
      tipo: "li",
      texto:
        "**Para qué:** exclusivamente para extraer los hábitos y rutinas que vas a crear. No se usa para publicidad ni para entrenar modelos con tus datos.",
    },
    {
      tipo: "li",
      texto:
        "**Es tu decisión:** te lo pedimos explícitamente la primera vez que abrís el asistente. Si no aceptás, el asistente queda desactivado y **no se envía nada** — el resto de la app funciona igual.",
    },
    {
      tipo: "li",
      texto:
        "**Podés revocarlo cuando querás** desde **Ajustes → Privacidad → Asistente de IA**. Al apagarlo, dejamos de enviar contenido de inmediato.",
    },

    { tipo: "h", texto: "Con quién compartimos, y qué recibe cada uno" },
    {
      tipo: "p",
      texto:
        "Ninguno de estos proveedores usa tus datos para sus propios fines: los procesan por encargo nuestro, para que la app haga lo que promete. Esta lista es completa.",
    },
    {
      tipo: "li",
      texto:
        "**OpenAI** — el texto que le escribís al asistente y los nombres de tus etiquetas, sólo si aceptaste usarlo. Es lo que explicamos arriba.",
    },
    {
      tipo: "li",
      texto:
        "**El reconocedor de voz de Google o de Apple** — el audio del dictado, y sólo si usás el dictado. Según la configuración de tu dispositivo, el servicio de tu sistema operativo puede enviar ese audio a sus servidores para transcribirlo. Es un servicio de ellos, no nuestro, y nosotros nunca recibimos el audio.",
    },
    {
      tipo: "li",
      texto:
        "**Expo y Firebase Cloud Messaging (Google)** — son el camino por el que un aviso llega a tu teléfono, así que reciben el identificador de tu dispositivo y **el texto del aviso, que puede incluir el nombre del hábito** (por ejemplo: “Nos falta Meditar”). Sólo si activaste las notificaciones.",
    },
    {
      tipo: "li",
      texto:
        "**Brevo** — tu correo y tu nombre, únicamente para enviarte los correos de tu cuenta: verificación, bienvenida y recuperación de contraseña.",
    },
    {
      tipo: "li",
      texto:
        "**Sentry** — cuando algo falla en nuestro servidor, recibe el error junto con tu identificador de usuario y la dirección que fallaba, para que podamos arreglarlo. No recibe tu contenido ni los datos de tu sesión.",
    },
    {
      tipo: "li",
      texto:
        "**Backblaze** — guarda la copia de seguridad diaria de nuestra base de datos, que incluye tu contenido. Existe para que un fallo del servidor no borre tus rutinas para siempre. Está fuera de nuestro servidor a propósito: una copia que vive en el mismo disco que el original no protege de nada.",
    },
    {
      tipo: "li",
      texto:
        "**Cloudflare** — todo el tráfico entre tu dispositivo y nuestro servidor pasa por su red, que lo cifra y lo protege de ataques.",
    },
    {
      tipo: "li",
      texto:
        "**Google AdMob** — solo si mirás un anuncio recompensado en la app: recibe identificadores del dispositivo, incluido el identificador de publicidad, para mostrar el anuncio y prevenir fraude. No recibe tu contenido. No corre en la web.",
    },
    {
      tipo: "li",
      texto:
        "**Paddle, Google Play y App Store** — procesan el pago de la suscripción Pro, según dónde te suscribas: **Paddle** en la web (actúa como *merchant of record*), y **Google Play o App Store** en la app.",
    },

    { tipo: "h", texto: "Pagos" },
    {
      tipo: "p",
      texto:
        "Las suscripciones a Pro se procesan a través de **Paddle** (si te suscribís en la web) o de **Google Play / App Store** (si te suscribís en la app). **Nunca vemos ni guardamos los datos de tu tarjeta**: el cobro lo maneja el procesador de pagos, y a nosotros solo nos llega la confirmación de que tu suscripción está activa.",
    },

    { tipo: "h", texto: "Anuncios" },
    {
      tipo: "p",
      texto:
        "La app puede ofrecerte **anuncios recompensados**: son opcionales y los ves solo si elegís mirarlos para ganar monedas del juego. No hay anuncios en el resto de la app ni en la web. Los provee **Google AdMob**. La primera vez te pedimos tu **consentimiento** con el formulario de Google (UMP) según tu región, y podés cambiarlo cuando quieras. AdMob recibe identificadores del dispositivo, incluido el **identificador de publicidad**, para mostrar el anuncio y prevenir fraude; podés restablecer o limitar ese identificador desde los ajustes de tu teléfono.",
    },

    { tipo: "h", texto: "Tus controles" },
    { tipo: "li", texto: "Podés **cerrar sesión** en cualquier momento." },
    {
      tipo: "li",
      texto:
        "Podés **eliminar tu cuenta y todo su contenido** del servidor de forma permanente desde **Ajustes → Cuenta → Eliminar cuenta**. El borrado es inmediato e irreversible.",
    },
    {
      tipo: "li",
      texto: `También podés pedirlo **sin instalar la app**: entrá a **recallyah.com/borrar-cuenta**, donde te explicamos cómo, o escribinos a **${CONTACTO}** desde la dirección de correo de tu cuenta y lo hacemos por vos.`,
    },

    { tipo: "h", texto: "Cambios" },
    {
      tipo: "p",
      texto:
        "Si actualizamos esta política, cambiaremos la fecha de arriba. Te recomendamos revisarla de vez en cuando.",
    },
    { tipo: "meta", texto: "Recallyah · app personal de organización · hecha local-first." },
  ],
};

export const TERMINOS: Documento = {
  titulo: "Términos y Condiciones",
  bloques: [
    { tipo: "meta", texto: "Última actualización: 14 de julio de 2026" },
    {
      tipo: "p",
      texto:
        "Al usar **Recallyah** aceptás estos términos. Están escritos para ser claros: es una app personal de organización para ayudarte con tus rutinas, hábitos y notas.",
    },

    { tipo: "h", texto: "Uso de Recallyah" },
    { tipo: "li", texto: "Recallyah es para **uso personal y no comercial**." },
    {
      tipo: "li",
      texto:
        "Sos responsable de mantener la seguridad de tu cuenta y de la actividad realizada con ella.",
    },
    {
      tipo: "li",
      texto:
        "No debés usar Recallyah para fines ilegales ni para almacenar contenido que no te pertenezca o que dañe a terceros.",
    },

    { tipo: "h", texto: "Tu contenido" },
    {
      tipo: "p",
      texto:
        "Todo lo que creás en Recallyah es **tuyo**. No reclamamos propiedad sobre tus rutinas, hábitos ni notas. Solo procesamos ese contenido para prestarte el servicio (guardarlo y sincronizarlo).",
    },

    { tipo: "h", texto: "Plan Pro" },
    {
      tipo: "p",
      texto:
        "El plan gratis permite hasta 10 elementos activos. **Pro es una suscripción mensual** que se cobra a través de **Paddle** (si te suscribís en la web) o de **tu tienda, Google Play o App Store** (si te suscribís en la app), y se renueva sola hasta que la cancelés. **Nunca vemos ni guardamos los datos de tu tarjeta.**",
    },
    {
      tipo: "li",
      texto:
        "Al cancelar, seguís siendo Pro **hasta el final del período que ya pagaste**. No se cobra de más.",
    },
    {
      tipo: "li",
      texto:
        "Si volvés al plan gratis con más elementos de los que este permite, **no se borra nada**: los que excedan quedan congelados (los ves, conservan su historial, sus puntos y su racha) y vuelven solos si retomás Pro. Vos elegís cuáles quedan activos.",
    },

    { tipo: "h", texto: "Disponibilidad y garantías" },
    {
      tipo: "p",
      texto:
        'Recallyah se ofrece **"tal cual"**, sin garantías de ningún tipo. Hacemos lo posible por mantenerla disponible y tus datos a salvo, pero no podemos garantizar que el servicio esté libre de errores o interrupciones. Te recomendamos no depender de ella como único respaldo de información crítica.',
    },

    { tipo: "h", texto: "Limitación de responsabilidad" },
    {
      tipo: "p",
      texto:
        "En la medida que la ley lo permita, Recallyah no será responsable por pérdidas de datos ni por daños derivados del uso o la imposibilidad de uso de Recallyah.",
    },

    { tipo: "h", texto: "Cambios y cierre" },
    {
      tipo: "p",
      texto:
        "Podemos actualizar estos términos; reflejaremos la fecha arriba. Podés dejar de usar la app y **eliminar tu cuenta y todo su contenido** cuando quieras desde **Ajustes → Cuenta → Eliminar cuenta**; la eliminación es permanente e irreversible.",
    },

    { tipo: "h", texto: "Contacto" },
    {
      tipo: "p",
      texto: `¿Dudas sobre estos términos? Escribinos a **${CONTACTO}**.`,
    },
    { tipo: "meta", texto: "Recallyah · app personal de organización · hecha local-first." },
  ],
};
