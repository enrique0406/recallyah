// Textos legales de Recallyah: FUENTE ÚNICA para la app y para el web.
//
// Vivían duplicados (JSX a mano en frontend/src/features/legal/screens/* y una copia
// en apps/mobile/src/features/legal/content.ts). El duplicado se desincronizó: el web
// siguió afirmando "no compartimos tus datos con terceros" meses después de que el
// asistente empezara a mandar texto y audio a OpenAI. Una política de privacidad que
// miente no es deuda técnica, es un problema legal — así que el texto vive acá, una
// sola vez, y cada superficie sólo aporta su renderer.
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
    { tipo: "meta", texto: "Última actualización: 14 de julio de 2026" },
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
        "Únicamente para que Recallyah funcione: autenticarte, guardar y sincronizar tu información. **No vendemos tus datos**, y no usamos analítica ni publicidad. El único tercero que recibe contenido tuyo es el proveedor de inteligencia artificial, y solo si usás el asistente: lo explicamos acá abajo.",
    },

    { tipo: "h", texto: "Asistente de inteligencia artificial" },
    {
      tipo: "p",
      texto:
        "El asistente de Recallyah crea hábitos y rutinas a partir de lo que le escribís o le dictás. Para eso, **ese texto y ese audio se envían a OpenAI**, que los procesa por nosotros y nos devuelve los hábitos detectados.",
    },
    {
      tipo: "li",
      texto:
        "**Qué se envía:** el texto que escribís en el asistente y el audio de voz cuando usás el dictado. Nada más: ni tu correo, ni tu historial, ni tus notas.",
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

    { tipo: "h", texto: "Pagos" },
    {
      tipo: "p",
      texto:
        "Las suscripciones a Pro se procesan a través de **Google Play o App Store**. **Nunca vemos ni guardamos los datos de tu tarjeta**: el cobro lo maneja la tienda, y a nosotros solo nos llega la confirmación de que tu suscripción está activa.",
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
      texto: `También podés pedirlo sin la app, desde **recallyah.com/borrar-cuenta**, o escribiéndonos a **${CONTACTO}**.`,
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
        "El plan gratis permite hasta 10 elementos activos. **Pro es una suscripción mensual** que se cobra a través de tu tienda (Google Play o App Store) y se renueva sola hasta que la cancelés desde ahí. **Nunca vemos ni guardamos los datos de tu tarjeta.**",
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
