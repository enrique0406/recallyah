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
//
// IDIOMAS: cada documento tiene una versión en español (fuente, exportada con su nombre
// de siempre — PRIVACIDAD, TERMINOS, REEMBOLSOS — para no romper a quien ya las importa
// así) y cuatro traducciones (_EN, _PT, _FR, _DE). `LEGAL_DOCS` es el mapa de conveniencia
// para elegir el set completo según el idioma activo. Si cambiás el español, cambiá TODAS
// las traducciones en el mismo commit: un documento traducido a medias es peor que uno
// sin traducir, porque no se nota con solo mirar el idioma activo.

export type Lang = 'es' | 'en' | 'pt' | 'fr' | 'de';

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
    { tipo: "meta", texto: "Última actualización: 19 de octubre de 2026" },
    {
      tipo: "p",
      texto:
        "En **Recallyah** creemos que tus rutinas, hábitos y notas son tuyos. Esta política explica de forma sencilla qué datos guardamos, dónde, para qué, y qué derechos tenés sobre ellos.",
    },

    { tipo: "h", texto: "Quién trata tus datos" },
    {
      tipo: "p",
      texto: `Recallyah es responsable de los datos que describe esta política. Para cualquier consulta, pedido o reclamo sobre tus datos, escribinos a **${CONTACTO}** — es nuestro único canal de contacto.`,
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

    { tipo: "h", texto: "Con qué base legal" },
    {
      tipo: "p",
      texto: "Según para qué usemos tus datos, la base legal cambia:",
    },
    {
      tipo: "li",
      texto:
        "**Para darte el servicio** (guardar y sincronizar tu cuenta y tu contenido): porque es necesario para cumplir el contrato que aceptás al crear tu cuenta.",
    },
    {
      tipo: "li",
      texto:
        "**Para el asistente de IA y para los anuncios**: con tu **consentimiento**, que pedimos explícitamente y podés retirar cuando quieras.",
    },
    {
      tipo: "li",
      texto:
        "**Para mantener Recallyah funcionando de forma segura** (por ejemplo, el registro de errores o la protección contra ataques): por nuestro **interés legítimo** en que el servicio funcione y esté protegido, sin usar tu contenido para nada más.",
    },
    {
      tipo: "li",
      texto:
        "**Cuando la ley nos obliga** (por ejemplo, si una autoridad nos lo requiere formalmente): por **obligación legal**.",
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
        "**Paddle, Google Play y App Store** — procesan el pago de la suscripción Pro, según dónde te suscribas: **Paddle** en la web (actúa como merchant of record), y **Google Play o App Store** en la app.",
    },
    {
      tipo: "p",
      texto:
        "**Transferencias internacionales:** varios de estos proveedores procesan datos fuera de tu país (por ejemplo, en Estados Unidos). Cuando eso pasa, dependemos de las garantías que esos proveedores ofrecen para proteger tus datos —como cláusulas contractuales estándar u otros mecanismos reconocidos por la normativa de protección de datos— para que el nivel de protección no baje por cruzar una frontera.",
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

    { tipo: "h", texto: "Cuánto tiempo guardamos tus datos" },
    {
      tipo: "p",
      texto:
        "Guardamos tu contenido mientras tu cuenta esté activa. Si la eliminás, tu contenido se borra de nuestro servidor de forma inmediata y permanente. Las copias de seguridad (ver Backblaze, arriba) existen solo para poder recuperarnos de una falla del servidor: se conservan por un período acotado y se sobrescriben en el ciclo normal de backups, no de forma indefinida.",
    },

    { tipo: "h", texto: "Menores de edad" },
    {
      tipo: "p",
      texto: `Recallyah no está dirigida específicamente a niños. Para usarla necesitás tener la capacidad legal para aceptar estos términos según las leyes de tu país; si sos menor de edad, necesitás el permiso de un padre, madre o tutor. Si creés que un menor a tu cargo nos dio datos sin ese permiso, escribinos a **${CONTACTO}** y lo resolvemos.`,
    },

    { tipo: "h", texto: "Tus derechos sobre tus datos" },
    {
      tipo: "p",
      texto: `Tenés derecho a **acceder** a tus datos, pedir su **rectificación** si están mal, pedir su **eliminación**, pedir una copia en un formato común (**portabilidad**), **oponerte** a un uso concreto y **retirar tu consentimiento** cuando lo hayas dado (como el del asistente de IA o los anuncios). Para ejercer cualquiera de estos derechos escribinos a **${CONTACTO}**, o usá los controles de acá abajo.`,
    },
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

    { tipo: "h", texto: "Si estás en la Unión Europea" },
    {
      tipo: "p",
      texto: `Si vivís en la Unión Europea y considerás que no tratamos tus datos correctamente, tenés derecho a presentar un reclamo ante la autoridad de protección de datos de tu país, además de poder escribirnos directamente a **${CONTACTO}** para resolverlo.`,
    },

    { tipo: "h", texto: "Si tu gimnasio usa Recallyah Board" },
    { tipo: "p", texto: "Si tu gimnasio usa **Recallyah Board** (su panel de administración), el gimnasio puede guardar y ver datos tuyos que él mismo registra: nombre, correo, teléfono, documento, fecha de nacimiento, contacto de emergencia, pagos de la mensualidad, rutinas asignadas y medidas (por ejemplo, de InBody). Esos datos los carga y gestiona el gimnasio." },
    { tipo: "li", texto: "El gimnasio **no ve tus notas ni los hábitos que creás vos por tu cuenta**: solo lo que él te asigna y tu avance en esas rutinas." },
    { tipo: "li", texto: "Solo accede el personal autorizado del gimnasio, cada quien con su propia cuenta y sus permisos." },
    { tipo: "li", texto: `El gimnasio debe tener tu permiso para registrar tus datos. Si querés corregirlos o eliminarlos, pedíselo a tu gimnasio o escribinos a **${CONTACTO}**.` },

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
    { tipo: "meta", texto: "Última actualización: 19 de octubre de 2026" },
    {
      tipo: "p",
      texto: `Al usar **Recallyah** aceptás estos términos. Están escritos para ser claros: es una app personal de organización para ayudarte con tus rutinas, hábitos y notas. Podés escribirnos cuando quieras a **${CONTACTO}**.`,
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

    { tipo: "h", texto: "Quién puede usar Recallyah" },
    {
      tipo: "p",
      texto:
        "Para usar Recallyah necesitás tener la capacidad legal para aceptar estos términos según las leyes de tu país. Si sos menor de edad, necesitás el permiso de un padre, madre o tutor.",
    },

    { tipo: "h", texto: "Tu contenido" },
    {
      tipo: "p",
      texto:
        "Todo lo que creás en Recallyah es **tuyo**. No reclamamos propiedad sobre tus rutinas, hábitos ni notas. Solo procesamos ese contenido para prestarte el servicio (guardarlo y sincronizarlo).",
    },

    { tipo: "h", texto: "Propiedad intelectual de Recallyah" },
    {
      tipo: "p",
      texto:
        "La app en sí —su código, diseño, marca y personajes (los geckos)— es propiedad de quienes la crearon. Estos términos no te dan derecho a copiar, modificar, descompilar o redistribuir la app; sí podés usarla normalmente, como usuario, para tu organización personal.",
    },

    { tipo: "h", texto: "Plan Pro" },
    {
      tipo: "p",
      texto:
        "El plan gratis permite hasta 10 elementos activos. **Pro es una suscripción** que se cobra a través de **Paddle** (si te suscribís en la web) o de **tu tienda, Google Play o App Store** (si te suscribís en la app). **Se renueva automáticamente al final de cada período** salvo que la canceles antes de la fecha de renovación. **Nunca vemos ni guardamos los datos de tu tarjeta.**",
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
    {
      tipo: "li",
      texto:
        "Los reembolsos dependen de dónde compraste: tenemos una **Política de Reembolsos** aparte que lo explica canal por canal.",
    },

    { tipo: "h", texto: "Suspensión y cierre de cuentas" },
    {
      tipo: "p",
      texto:
        "Podemos suspender o cerrar una cuenta que use Recallyah de forma fraudulenta, abusiva o para fines ilegales —por ejemplo, para evadir los límites del plan gratis con múltiples cuentas, o para dañar a otros usuarios o al servicio—. Cuando sea razonablemente posible, te avisamos antes.",
    },

    { tipo: "h", texto: "Disponibilidad y garantías" },
    {
      tipo: "p",
      texto:
        'Recallyah se ofrece **"tal cual"**, sin garantías de ningún tipo, **en la medida que lo permita la legislación aplicable**. Hacemos lo posible por mantenerla disponible y tus datos a salvo, pero no podemos garantizar que el servicio esté libre de errores o interrupciones. Te recomendamos no depender de ella como único respaldo de información crítica.',
    },

    { tipo: "h", texto: "Limitación de responsabilidad" },
    {
      tipo: "p",
      texto:
        "En la medida que la ley lo permita, Recallyah no será responsable por pérdidas de datos ni por daños derivados del uso o la imposibilidad de uso de Recallyah.",
    },

    { tipo: "h", texto: "Si sos consumidor en la Unión Europea" },
    {
      tipo: "p",
      texto:
        "Nada en estos términos limita los derechos que la ley te reconoce como consumidor en tu país de residencia. Si alguna cláusula de acá entra en conflicto con esos derechos, prevalece la ley que te protege.",
    },

    { tipo: "h", texto: "Cambios y cierre" },
    {
      tipo: "p",
      texto:
        "Podemos actualizar estos términos; reflejaremos la fecha arriba. Podés dejar de usar la app y **eliminar tu cuenta y todo su contenido** cuando quieras desde **Ajustes → Cuenta → Eliminar cuenta**; la eliminación es permanente e irreversible.",
    },

    { tipo: "h", texto: "Gimnasios (Recallyah Board)" },
    { tipo: "p", texto: "Si un gimnasio usa **Recallyah Board**, el panel para gimnasios, estas condiciones se suman a las anteriores y aplican al gimnasio y a su personal." },
    { tipo: "li", texto: "El gimnasio es responsable de los datos de sus clientes que carga en el panel (contacto, pagos, rutinas y medidas) y declara que tiene permiso de ellos para registrarlos." },
    { tipo: "li", texto: "Cada persona del equipo entra con su propia cuenta y los permisos que le da el jefe. **Confirmar un pago exige la contraseña del jefe o de un gerente**, y queda anotado quién lo registró." },
    { tipo: "li", texto: "**Un cliente que se agrega no se puede eliminar hasta el mes siguiente.** Primero se da de baja: sigue activo hasta el último día del mes y desde el mes siguiente se puede eliminar. La baja se puede cancelar mientras tanto." },
    { tipo: "li", texto: "La prueba gratis dura **7 días**. Después, el precio depende de la cantidad de clientes y de sedes, y se acuerda con el equipo de Recallyah antes de cobrar." },
    { tipo: "li", texto: "Mientras estén activos en su gimnasio, sus clientes reciben Recallyah Pro incluido." },

    { tipo: "h", texto: "Contacto" },
    {
      tipo: "p",
      texto: `¿Dudas sobre estos términos? Escribinos a **${CONTACTO}**.`,
    },
    { tipo: "meta", texto: "Recallyah · app personal de organización · hecha local-first." },
  ],
};

export const REEMBOLSOS: Documento = {
  titulo: "Política de Reembolsos",
  bloques: [
    { tipo: "meta", texto: "Última actualización: 5 de agosto de 2026" },
    {
      tipo: "p",
      texto:
        "En **Recallyah** queremos que pruebes Pro sin preocupaciones. Cómo se gestiona un reembolso depende de **dónde hiciste la compra** —web, App Store o Google Play—, porque cada canal tiene su propio proceso. Esta política explica los tres.",
    },

    { tipo: "h", texto: "Compras en la web (Paddle)" },
    {
      tipo: "p",
      texto:
        "Si comprás Pro desde **recallyah.com**, el pago lo procesa **Paddle**, que actúa como merchant of record de la transacción.",
    },
    {
      tipo: "li",
      texto:
        "**Garantía de 7 días:** si no es lo que esperabas, pedí el reembolso completo dentro de los 7 días posteriores a la compra. Sin letra chica: te devolvemos el importe íntegro.",
    },
    {
      tipo: "li",
      texto: `**Cómo pedirlo:** escribinos a **${CONTACTO}** con el correo de tu cuenta y la fecha de compra. Procesamos las solicitudes que cumplan la garantía lo antes posible.`,
    },
    {
      tipo: "li",
      texto:
        "**Cómo se devuelve:** una vez aprobado, Paddle devuelve el importe al mismo medio de pago que usaste. El tiempo de acreditación depende de tu banco o emisor.",
    },
    {
      tipo: "li",
      texto:
        "**Cancelar:** podés cancelar cuando quieras; mantenés el acceso Pro hasta el final del período ya pagado y después pasás sola/o al plan gratis, sin perder tus rutinas, hábitos ni notas.",
    },

    { tipo: "h", texto: "Compras en App Store (iPhone/iPad)" },
    {
      tipo: "p",
      texto:
        "Si te suscribiste desde la app en **iOS**, el pago lo procesa **Apple**, y es **Apple quien gestiona los reembolsos** de esas compras — nosotros no tenemos acceso a tu pago ni podemos autorizarlo desde Recallyah.",
    },
    {
      tipo: "li",
      texto:
        "**Cómo pedirlo:** entrá a **reportaproblem.apple.com**, o en tu iPhone andá a **Ajustes → [tu nombre] → Suscripciones**, elegí Recallyah y seguí las opciones de Apple, o escribile al soporte de Apple.",
    },
    {
      tipo: "li",
      texto: "**Cancelar:** se cancela desde el mismo lugar (**Ajustes → Suscripciones**), no dentro de Recallyah.",
    },
    {
      tipo: "li",
      texto:
        "No podemos prometer el resultado ni el tiempo de un reembolso de Apple: lo decide Apple según sus propias políticas.",
    },

    { tipo: "h", texto: "Compras en Google Play (Android)" },
    {
      tipo: "p",
      texto:
        "Si te suscribiste desde la app en **Android**, el pago lo procesa **Google**, y es **Google quien gestiona los reembolsos** de esas compras.",
    },
    {
      tipo: "li",
      texto:
        "**Cómo pedirlo:** abrí **Google Play → Perfil → Pagos y suscripciones → Historial de pedidos**, buscá el cargo de Recallyah y elegí “Informar un problema”, o escribile al soporte de Google Play.",
    },
    {
      tipo: "li",
      texto: "**Cancelar:** se cancela desde **Google Play → Suscripciones**, no dentro de Recallyah.",
    },
    {
      tipo: "li",
      texto:
        "Igual que con Apple: no podemos prometer el resultado ni el tiempo de un reembolso de Google — lo decide Google.",
    },

    { tipo: "h", texto: "¿No sabés dónde compraste?" },
    {
      tipo: "p",
      texto: `Revisá el recibo que recibiste: si fue por correo electrónico, la compra fue en la web (Paddle); si aparece en tu cuenta de Apple o de Google, fue en la app. Si igual no lográs identificarlo, escribinos a **${CONTACTO}** desde el correo de tu cuenta y te ayudamos.`,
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

// ============================================================================
// ENGLISH
// ============================================================================

export const PRIVACIDAD_EN: Documento = {
  titulo: "Privacy Policy",
  bloques: [
    { tipo: "meta", texto: "Last updated: October 19, 2026" },
    {
      tipo: "p",
      texto:
        "At **Recallyah** we believe your routines, habits, and notes are yours. This policy explains, in plain terms, what data we store, where, why, and what rights you have over it.",
    },

    { tipo: "h", texto: "Who processes your data" },
    {
      tipo: "p",
      texto: `Recallyah is responsible for the data described in this policy. For any question, request, or complaint about your data, write to us at **${CONTACTO}** — it's our only contact channel.`,
    },

    { tipo: "h", texto: "What data we store" },
    {
      tipo: "li",
      texto: "**Your account:** your email address and an encrypted version of your password, needed to sign in.",
    },
    {
      tipo: "li",
      texto: "**Your content:** the routines, habits, notes, tags, and preferences you create inside Recallyah.",
    },
    {
      tipo: "li",
      texto:
        "**Notifications:** if you turn on alerts, we store a device identifier (push token) for the sole purpose of sending you the alerts you asked for. It's deleted when you sign out.",
    },

    { tipo: "h", texto: "Where it's stored" },
    {
      tipo: "p",
      texto:
        "Your content is stored in your account on our server so you can access it from any device. Recallyah needs an internet connection to work.",
    },

    { tipo: "h", texto: "What we use it for" },
    {
      tipo: "p",
      texto:
        "Only to make Recallyah work: to authenticate you, and to save and sync your information. **We don't sell your data** or use third-party analytics. The **app** may show you optional **rewarded ads** — you only see them if you choose to watch one to earn in-game coins — through Google AdMob; **there are no ads on the web or anywhere else in the app**, and we don't use your data for personalized advertising beyond the consent we ask for. To make the app work, we rely on a few providers who process data on our behalf — we list all of them below, with exactly what each one receives.",
    },

    { tipo: "h", texto: "Legal basis" },
    { tipo: "p", texto: "Depending on what we use your data for, the legal basis changes:" },
    {
      tipo: "li",
      texto:
        "**To provide the service** (saving and syncing your account and content): because it's necessary to perform the contract you accept when you create your account.",
    },
    {
      tipo: "li",
      texto:
        "**For the AI assistant and for ads**: with your **consent**, which we ask for explicitly and which you can withdraw at any time.",
    },
    {
      tipo: "li",
      texto:
        "**To keep Recallyah running securely** (for example, error logging or protection against attacks): based on our **legitimate interest** in keeping the service working and protected, without using your content for anything else.",
    },
    {
      tipo: "li",
      texto: "**When the law requires it** (for example, if an authority formally requests it): based on **legal obligation**.",
    },

    { tipo: "h", texto: "AI assistant" },
    {
      tipo: "p",
      texto:
        "Recallyah's assistant creates habits and routines from what you type or dictate to it. To do that, **that text is sent to OpenAI**, which processes it on our behalf and returns the detected habits to us.",
    },
    {
      tipo: "li",
      texto:
        "**What's sent:** the text you type into the assistant, along with **the names of the tags you already have** — so the assistant reuses yours instead of inventing duplicates. Nothing else: not your email, not your notes, not your completion history.",
    },
    {
      tipo: "li",
      texto:
        "**Voice dictation:** dictation doesn't send audio to OpenAI. When you dictate, your operating system's own voice recognizer processes the audio (Google on Android, Apple on iPhone). Depending on your device settings, that service may send the audio to Google's or Apple's servers to transcribe it, and in that case it's governed by their own privacy policies. The audio never passes through Recallyah's servers: we only ever receive the transcribed text. Dictation is optional; you can type your habits and notes by hand.",
    },
    {
      tipo: "li",
      texto:
        "**What for:** exclusively to extract the habits and routines you're creating. It's not used for advertising or to train models on your data.",
    },
    {
      tipo: "li",
      texto:
        "**It's your choice:** we ask you explicitly the first time you open the assistant. If you don't accept, the assistant stays off and **nothing gets sent** — the rest of the app works the same.",
    },
    {
      tipo: "li",
      texto:
        "**You can revoke it whenever you want** from **Settings → Privacy → AI Assistant**. Turning it off stops us from sending content immediately.",
    },

    { tipo: "h", texto: "Who we share data with, and what each one receives" },
    {
      tipo: "p",
      texto:
        "None of these providers use your data for their own purposes: they process it on our behalf, so the app does what it promises. This list is complete.",
    },
    {
      tipo: "li",
      texto: "**OpenAI** — the text you write to the assistant and your tag names, only if you agreed to use it. That's what we explain above.",
    },
    {
      tipo: "li",
      texto:
        "**Google's or Apple's voice recognizer** — the dictation audio, and only if you use dictation. Depending on your device settings, your operating system's own service may send that audio to its servers to transcribe it. It's their service, not ours, and we never receive the audio.",
    },
    {
      tipo: "li",
      texto:
        "**Expo and Firebase Cloud Messaging (Google)** — they're the path a notification takes to reach your phone, so they receive your device identifier and **the notification text, which may include the habit's name** (for example: “You're missing Meditate”). Only if you turned on notifications.",
    },
    {
      tipo: "li",
      texto: "**Brevo** — your email and name, solely to send you your account emails: verification, welcome, and password recovery.",
    },
    {
      tipo: "li",
      texto:
        "**Sentry** — when something fails on our server, it receives the error along with your user identifier and the address that failed, so we can fix it. It doesn't receive your content or your session data.",
    },
    {
      tipo: "li",
      texto:
        "**Backblaze** — stores our database's daily backup, which includes your content. It exists so a server failure doesn't erase your routines forever. It's deliberately outside our server: a copy that lives on the same disk as the original protects against nothing.",
    },
    {
      tipo: "li",
      texto: "**Cloudflare** — all traffic between your device and our server passes through their network, which encrypts it and protects it from attacks.",
    },
    {
      tipo: "li",
      texto:
        "**Google AdMob** — only if you watch a rewarded ad in the app: it receives device identifiers, including the advertising identifier, to show the ad and prevent fraud. It doesn't receive your content. It doesn't run on the web.",
    },
    {
      tipo: "li",
      texto:
        "**Paddle, Google Play, and App Store** — process the Pro subscription payment, depending on where you subscribe: **Paddle** on the web (acting as merchant of record), and **Google Play or App Store** in the app.",
    },
    {
      tipo: "p",
      texto:
        "**International transfers:** several of these providers process data outside your country (for example, in the United States). When that happens, we rely on the safeguards those providers offer to protect your data — such as standard contractual clauses or other mechanisms recognized by applicable data protection law — so the level of protection doesn't drop just because it crosses a border.",
    },

    { tipo: "h", texto: "Payments" },
    {
      tipo: "p",
      texto:
        "Pro subscriptions are processed through **Paddle** (if you subscribe on the web) or through **Google Play / App Store** (if you subscribe in the app). **We never see or store your card details**: the charge is handled by the payment processor, and we only receive confirmation that your subscription is active.",
    },

    { tipo: "h", texto: "Ads" },
    {
      tipo: "p",
      texto:
        "The app may offer you **rewarded ads**: they're optional, and you only see them if you choose to watch one to earn in-game coins. There are no ads anywhere else in the app or on the web. They're provided by **Google AdMob**. The first time, we ask for your **consent** through Google's consent form (UMP) based on your region, and you can change it whenever you want. AdMob receives device identifiers, including the **advertising identifier**, to show the ad and prevent fraud; you can reset or limit that identifier from your phone's settings.",
    },

    { tipo: "h", texto: "How long we keep your data" },
    {
      tipo: "p",
      texto:
        "We keep your content for as long as your account is active. If you delete it, your content is removed from our server immediately and permanently. Backups (see Backblaze, above) exist only so we can recover from a server failure: they're kept for a limited period and overwritten in the normal backup cycle, not indefinitely.",
    },

    { tipo: "h", texto: "Minors" },
    {
      tipo: "p",
      texto: `Recallyah isn't specifically directed at children. To use it you need the legal capacity to accept these terms under the laws of your country; if you're a minor, you need permission from a parent or guardian. If you believe a minor in your care gave us data without that permission, write to us at **${CONTACTO}** and we'll sort it out.`,
    },

    { tipo: "h", texto: "Your rights over your data" },
    {
      tipo: "p",
      texto: `You have the right to **access** your data, request its **rectification** if it's wrong, request its **erasure**, request a copy in a common format (**portability**), **object** to a specific use, and **withdraw your consent** whenever you've given it (like for the AI assistant or ads). To exercise any of these rights, write to us at **${CONTACTO}**, or use the controls below.`,
    },
    { tipo: "li", texto: "You can **sign out** at any time." },
    {
      tipo: "li",
      texto:
        "You can **permanently delete your account and all its content** from the server from **Settings → Account → Delete account**. Deletion is immediate and irreversible.",
    },
    {
      tipo: "li",
      texto: `You can also request it **without installing the app**: go to **recallyah.com/borrar-cuenta**, where we explain how, or write to us at **${CONTACTO}** from your account's email address and we'll do it for you.`,
    },

    { tipo: "h", texto: "If you're in the European Union" },
    {
      tipo: "p",
      texto: `If you live in the European Union and believe we're not handling your data correctly, you have the right to file a complaint with your country's data protection authority, in addition to writing to us directly at **${CONTACTO}** to resolve it.`,
    },

    { tipo: "h", texto: "If your gym uses Recallyah Board" },
    { tipo: "p", texto: "If your gym uses **Recallyah Board** (its management panel), the gym can store and see data about you that it records itself: name, email, phone, ID number, date of birth, emergency contact, membership payments, assigned routines and measurements (for example, from InBody). The gym enters and manages this data." },
    { tipo: "li", texto: "The gym **cannot see your notes or the habits you create on your own**: only what it assigns you and your progress on those routines." },
    { tipo: "li", texto: "Only authorized gym staff have access, each with their own account and permissions." },
    { tipo: "li", texto: `The gym must have your permission to record your data. To correct or delete it, ask your gym or write to us at **${CONTACTO}**.` },

    { tipo: "h", texto: "Changes" },
    { tipo: "p", texto: "If we update this policy, we'll change the date above. We recommend checking it every once in a while." },
    { tipo: "meta", texto: "Recallyah · a personal organization app · built local-first." },
  ],
};

export const TERMINOS_EN: Documento = {
  titulo: "Terms and Conditions",
  bloques: [
    { tipo: "meta", texto: "Last updated: October 19, 2026" },
    {
      tipo: "p",
      texto: `By using **Recallyah** you accept these terms. They're written to be clear: it's a personal organization app to help you with your routines, habits, and notes. You can write to us anytime at **${CONTACTO}**.`,
    },

    { tipo: "h", texto: "Using Recallyah" },
    { tipo: "li", texto: "Recallyah is for **personal, non-commercial use**." },
    { tipo: "li", texto: "You're responsible for keeping your account secure and for any activity carried out with it." },
    { tipo: "li", texto: "You must not use Recallyah for illegal purposes or to store content that isn't yours or that harms others." },

    { tipo: "h", texto: "Who can use Recallyah" },
    {
      tipo: "p",
      texto:
        "To use Recallyah you need the legal capacity to accept these terms under the laws of your country. If you're a minor, you need permission from a parent or guardian.",
    },

    { tipo: "h", texto: "Your content" },
    {
      tipo: "p",
      texto:
        "Everything you create in Recallyah is **yours**. We don't claim ownership over your routines, habits, or notes. We only process that content to provide you the service (storing and syncing it).",
    },

    { tipo: "h", texto: "Recallyah's intellectual property" },
    {
      tipo: "p",
      texto:
        "The app itself — its code, design, brand, and characters (the geckos) — is the property of its creators. These terms don't give you the right to copy, modify, decompile, or redistribute the app; you can use it normally, as a user, for your personal organization.",
    },

    { tipo: "h", texto: "Pro plan" },
    {
      tipo: "p",
      texto:
        "The free plan allows up to 10 active items. **Pro is a subscription** billed through **Paddle** (if you subscribe on the web) or through **your store, Google Play or App Store** (if you subscribe in the app). **It renews automatically at the end of each period** unless you cancel before the renewal date. **We never see or store your card details.**",
    },
    {
      tipo: "li",
      texto: "When you cancel, you keep Pro **until the end of the period you already paid for**. You're never overcharged.",
    },
    {
      tipo: "li",
      texto:
        "If you go back to the free plan with more items than it allows, **nothing gets deleted**: the ones over the limit are frozen (you can still see them, and they keep their history, points, and streak) and come back on their own if you go Pro again. You choose which ones stay active.",
    },
    {
      tipo: "li",
      texto: "Refunds depend on where you bought: we have a separate **Refund Policy** that explains it channel by channel.",
    },

    { tipo: "h", texto: "Suspending and closing accounts" },
    {
      tipo: "p",
      texto:
        "We may suspend or close an account that uses Recallyah fraudulently, abusively, or for illegal purposes — for example, to get around the free plan's limits with multiple accounts, or to harm other users or the service. When reasonably possible, we'll notify you beforehand.",
    },

    { tipo: "h", texto: "Availability and warranties" },
    {
      tipo: "p",
      texto:
        'Recallyah is provided **"as is"**, without warranties of any kind, **to the extent permitted by applicable law**. We do our best to keep it available and your data safe, but we can\'t guarantee the service will be free of errors or interruptions. We recommend not relying on it as your only backup for critical information.',
    },

    { tipo: "h", texto: "Limitation of liability" },
    {
      tipo: "p",
      texto: "To the extent the law allows, Recallyah won't be liable for data loss or damages arising from the use or inability to use Recallyah.",
    },

    { tipo: "h", texto: "If you're a consumer in the European Union" },
    {
      tipo: "p",
      texto:
        "Nothing in these terms limits the rights the law gives you as a consumer in your country of residence. If any clause here conflicts with those rights, the law protecting you prevails.",
    },

    { tipo: "h", texto: "Changes and closing your account" },
    {
      tipo: "p",
      texto:
        "We may update these terms; we'll reflect the date above. You can stop using the app and **delete your account and all its content** whenever you want from **Settings → Account → Delete account**; deletion is permanent and irreversible.",
    },

    { tipo: "h", texto: "Gyms (Recallyah Board)" },
    { tipo: "p", texto: "If a gym uses **Recallyah Board**, the gym panel, these terms are added to the ones above and apply to the gym and its staff." },
    { tipo: "li", texto: "The gym is responsible for the client data it enters in the panel (contact details, payments, routines and measurements) and states that it has their permission to record it." },
    { tipo: "li", texto: "Each staff member signs in with their own account and the permissions the owner gives them. **Confirming a payment requires the password of the owner or a manager**, and the system records who registered it." },
    { tipo: "li", texto: "**A client who is added cannot be deleted until the following month.** The client is first scheduled to leave: they stay active until the last day of the month and can be deleted from the following month. The departure can be cancelled in the meantime." },
    { tipo: "li", texto: "The free trial lasts **7 days**. After that, the price depends on the number of clients and locations, and is agreed with the Recallyah team before any charge." },
    { tipo: "li", texto: "While they are active at their gym, its clients get Recallyah Pro included." },

    { tipo: "h", texto: "Contact" },
    { tipo: "p", texto: `Questions about these terms? Write to us at **${CONTACTO}**.` },
    { tipo: "meta", texto: "Recallyah · a personal organization app · built local-first." },
  ],
};

export const REEMBOLSOS_EN: Documento = {
  titulo: "Refund Policy",
  bloques: [
    { tipo: "meta", texto: "Last updated: August 5, 2026" },
    {
      tipo: "p",
      texto:
        "At **Recallyah** we want you to try Pro worry-free. How a refund is handled depends on **where you made the purchase** — web, App Store, or Google Play — because each channel has its own process. This policy explains all three.",
    },

    { tipo: "h", texto: "Purchases on the web (Paddle)" },
    {
      tipo: "p",
      texto: "If you buy Pro from **recallyah.com**, the payment is processed by **Paddle**, which acts as the transaction's merchant of record.",
    },
    {
      tipo: "li",
      texto:
        "**7-day guarantee:** if it's not what you expected, request a full refund within 7 days of the purchase. No fine print: we refund the full amount.",
    },
    {
      tipo: "li",
      texto: `**How to request it:** write to us at **${CONTACTO}** with your account email and the purchase date. We process requests that meet the guarantee as soon as possible.`,
    },
    {
      tipo: "li",
      texto: "**How it's refunded:** once approved, Paddle returns the amount to the same payment method you used. Crediting time depends on your bank or card issuer.",
    },
    {
      tipo: "li",
      texto:
        "**Cancel:** you can cancel whenever you want; you keep Pro access until the end of the period you already paid for, and then you're automatically moved to the free plan, without losing your routines, habits, or notes.",
    },

    { tipo: "h", texto: "Purchases on the App Store (iPhone/iPad)" },
    {
      tipo: "p",
      texto:
        "If you subscribed from the app on **iOS**, the payment is processed by **Apple**, and **Apple handles refunds** for those purchases — we don't have access to your payment and can't authorize it from Recallyah.",
    },
    {
      tipo: "li",
      texto:
        "**How to request it:** go to **reportaproblem.apple.com**, or on your iPhone go to **Settings → [your name] → Subscriptions**, choose Recallyah and follow Apple's options, or contact Apple Support.",
    },
    { tipo: "li", texto: "**Cancel:** it's cancelled from the same place (**Settings → Subscriptions**), not inside Recallyah." },
    {
      tipo: "li",
      texto: "We can't promise the outcome or timing of an Apple refund: Apple decides according to its own policies.",
    },

    { tipo: "h", texto: "Purchases on Google Play (Android)" },
    {
      tipo: "p",
      texto: "If you subscribed from the app on **Android**, the payment is processed by **Google**, and **Google handles refunds** for those purchases.",
    },
    {
      tipo: "li",
      texto:
        "**How to request it:** open **Google Play → Profile → Payments & subscriptions → Order history**, find the Recallyah charge and choose “Report a problem”, or contact Google Play Support.",
    },
    { tipo: "li", texto: "**Cancel:** it's cancelled from **Google Play → Subscriptions**, not inside Recallyah." },
    {
      tipo: "li",
      texto: "Same as with Apple: we can't promise the outcome or timing of a Google refund — Google decides.",
    },

    { tipo: "h", texto: "Not sure where you bought it?" },
    {
      tipo: "p",
      texto: `Check the receipt you got: if it arrived by email, the purchase was on the web (Paddle); if it shows up in your Apple or Google account, it was in the app. If you still can't tell, write to us at **${CONTACTO}** from your account's email and we'll help you figure it out.`,
    },

    { tipo: "h", texto: "Changes" },
    { tipo: "p", texto: "If we update this policy, we'll change the date above. We recommend checking it every once in a while." },
    { tipo: "meta", texto: "Recallyah · a personal organization app · built local-first." },
  ],
};

// ============================================================================
// PORTUGUÊS (Brasil)
// ============================================================================

export const PRIVACIDAD_PT: Documento = {
  titulo: "Política de Privacidade",
  bloques: [
    { tipo: "meta", texto: "Última atualização: 19 de outubro de 2026" },
    {
      tipo: "p",
      texto:
        "Na **Recallyah** acreditamos que suas rotinas, hábitos e notas são seus. Esta política explica de forma simples quais dados guardamos, onde, para quê e quais direitos você tem sobre eles.",
    },

    { tipo: "h", texto: "Quem trata seus dados" },
    {
      tipo: "p",
      texto: `A Recallyah é responsável pelos dados descritos nesta política. Para qualquer dúvida, pedido ou reclamação sobre seus dados, escreva para **${CONTACTO}** — é nosso único canal de contato.`,
    },

    { tipo: "h", texto: "Quais dados guardamos" },
    { tipo: "li", texto: "**Sua conta:** o e-mail e uma versão criptografada da sua senha, necessários para entrar." },
    {
      tipo: "li",
      texto: "**Seu conteúdo:** as rotinas, hábitos, notas, etiquetas e preferências que você cria dentro da Recallyah.",
    },
    {
      tipo: "li",
      texto:
        "**Notificações:** se você ativar avisos, guardamos um identificador do dispositivo (token de push) com o único fim de enviar os avisos que você pediu. É apagado quando você sai da conta.",
    },

    { tipo: "h", texto: "Onde ficam guardados" },
    {
      tipo: "p",
      texto:
        "Seu conteúdo fica guardado na sua conta em nosso servidor para que você possa acessá-lo de qualquer dispositivo. A Recallyah precisa de conexão com a internet para funcionar.",
    },

    { tipo: "h", texto: "Para que os usamos" },
    {
      tipo: "p",
      texto:
        "Somente para que a Recallyah funcione: autenticar você, guardar e sincronizar suas informações. **Não vendemos seus dados** nem usamos análise de terceiros. O **app** pode mostrar **anúncios recompensados opcionais** — você só os vê se escolher assistir para ganhar moedas do jogo — através do Google AdMob; **não há anúncios na web nem no restante do app**, e não usamos seus dados para publicidade personalizada além do consentimento que pedimos. Para que o app funcione, trabalhamos com alguns fornecedores que processam dados por nossa conta — listamos todos abaixo, com o que cada um recebe.",
    },

    { tipo: "h", texto: "Com que base legal" },
    { tipo: "p", texto: "Dependendo do uso que damos aos seus dados, a base legal muda:" },
    {
      tipo: "li",
      texto:
        "**Para prestar o serviço** (guardar e sincronizar sua conta e seu conteúdo): porque é necessário para cumprir o contrato que você aceita ao criar sua conta.",
    },
    {
      tipo: "li",
      texto: "**Para o assistente de IA e para os anúncios**: com seu **consentimento**, que pedimos explicitamente e que você pode retirar quando quiser.",
    },
    {
      tipo: "li",
      texto:
        "**Para manter a Recallyah funcionando com segurança** (por exemplo, o registro de erros ou a proteção contra ataques): pelo nosso **interesse legítimo** em manter o serviço funcionando e protegido, sem usar seu conteúdo para mais nada.",
    },
    {
      tipo: "li",
      texto: "**Quando a lei nos obriga** (por exemplo, se uma autoridade solicitar formalmente): por **obrigação legal**.",
    },

    { tipo: "h", texto: "Assistente de inteligência artificial" },
    {
      tipo: "p",
      texto:
        "O assistente da Recallyah cria hábitos e rotinas a partir do que você escreve ou dita para ele. Para isso, **esse texto é enviado à OpenAI**, que o processa por nós e nos devolve os hábitos detectados.",
    },
    {
      tipo: "li",
      texto:
        "**O que é enviado:** o texto que você escreve no assistente e, junto com ele, **os nomes das etiquetas que você já criou** — para que o assistente reutilize as suas em vez de inventar duplicadas. Nada mais: nem seu e-mail, nem suas notas, nem seu histórico de conclusões.",
    },
    {
      tipo: "li",
      texto:
        "**Ditado por voz:** o ditado não envia áudio para a OpenAI. Quando você dita, o áudio é processado pelo reconhecedor de voz do seu sistema operacional (Google no Android, Apple no iPhone). Dependendo da configuração do seu dispositivo, esse serviço pode enviar o áudio aos servidores do Google ou da Apple para transcrevê-lo, e nesse caso segue as políticas de privacidade deles. O áudio não passa pelos servidores da Recallyah: recebemos apenas o texto transcrito. O ditado é opcional; você pode digitar seus hábitos e notas manualmente.",
    },
    {
      tipo: "li",
      texto: "**Para quê:** exclusivamente para extrair os hábitos e rotinas que você vai criar. Não é usado para publicidade nem para treinar modelos com seus dados.",
    },
    {
      tipo: "li",
      texto:
        "**É sua decisão:** pedimos explicitamente na primeira vez que você abre o assistente. Se você não aceitar, o assistente fica desativado e **nada é enviado** — o resto do app funciona normalmente.",
    },
    {
      tipo: "li",
      texto: "**Você pode revogar quando quiser** em **Ajustes → Privacidade → Assistente de IA**. Ao desativar, paramos de enviar conteúdo imediatamente.",
    },

    { tipo: "h", texto: "Com quem compartilhamos, e o que cada um recebe" },
    {
      tipo: "p",
      texto: "Nenhum desses fornecedores usa seus dados para fins próprios: eles processam por nossa conta, para que o app faça o que promete. Esta lista é completa.",
    },
    {
      tipo: "li",
      texto: "**OpenAI** — o texto que você escreve para o assistente e os nomes das suas etiquetas, somente se você aceitou usá-lo. É o que explicamos acima.",
    },
    {
      tipo: "li",
      texto:
        "**O reconhecedor de voz do Google ou da Apple** — o áudio do ditado, e somente se você usar o ditado. Dependendo da configuração do seu dispositivo, o serviço do seu sistema operacional pode enviar esse áudio aos seus servidores para transcrevê-lo. É um serviço deles, não nosso, e nós nunca recebemos o áudio.",
    },
    {
      tipo: "li",
      texto:
        "**Expo e Firebase Cloud Messaging (Google)** — são o caminho pelo qual um aviso chega ao seu telefone, por isso recebem o identificador do seu dispositivo e **o texto do aviso, que pode incluir o nome do hábito** (por exemplo: “Falta Meditar”). Somente se você ativou as notificações.",
    },
    {
      tipo: "li",
      texto: "**Brevo** — seu e-mail e nome, unicamente para enviar os e-mails da sua conta: verificação, boas-vindas e recuperação de senha.",
    },
    {
      tipo: "li",
      texto:
        "**Sentry** — quando algo falha em nosso servidor, recebe o erro junto com seu identificador de usuário e o endereço que falhou, para que possamos corrigi-lo. Não recebe seu conteúdo nem os dados da sua sessão.",
    },
    {
      tipo: "li",
      texto:
        "**Backblaze** — guarda a cópia de segurança diária do nosso banco de dados, que inclui seu conteúdo. Existe para que uma falha no servidor não apague suas rotinas para sempre. Fica fora do nosso servidor de propósito: uma cópia que vive no mesmo disco que o original não protege de nada.",
    },
    {
      tipo: "li",
      texto: "**Cloudflare** — todo o tráfego entre seu dispositivo e nosso servidor passa pela rede deles, que o criptografa e protege contra ataques.",
    },
    {
      tipo: "li",
      texto:
        "**Google AdMob** — somente se você assistir a um anúncio recompensado no app: recebe identificadores do dispositivo, incluindo o identificador de publicidade, para exibir o anúncio e prevenir fraude. Não recebe seu conteúdo. Não roda na web.",
    },
    {
      tipo: "li",
      texto:
        "**Paddle, Google Play e App Store** — processam o pagamento da assinatura Pro, dependendo de onde você assina: **Paddle** na web (atua como merchant of record), e **Google Play ou App Store** no app.",
    },
    {
      tipo: "p",
      texto:
        "**Transferências internacionais:** vários desses fornecedores processam dados fora do seu país (por exemplo, nos Estados Unidos). Quando isso acontece, dependemos das garantias que esses fornecedores oferecem para proteger seus dados — como cláusulas contratuais padrão ou outros mecanismos reconhecidos pela legislação de proteção de dados aplicável — para que o nível de proteção não caia só porque cruzou uma fronteira.",
    },

    { tipo: "h", texto: "Pagamentos" },
    {
      tipo: "p",
      texto:
        "As assinaturas Pro são processadas pela **Paddle** (se você assinar na web) ou pela **Google Play / App Store** (se você assinar no app). **Nunca vemos nem guardamos os dados do seu cartão**: a cobrança é feita pelo processador de pagamentos, e recebemos apenas a confirmação de que sua assinatura está ativa.",
    },

    { tipo: "h", texto: "Anúncios" },
    {
      tipo: "p",
      texto:
        "O app pode oferecer **anúncios recompensados**: são opcionais, e você só os vê se escolher assistir para ganhar moedas do jogo. Não há anúncios no restante do app nem na web. São fornecidos pelo **Google AdMob**. Na primeira vez, pedimos seu **consentimento** com o formulário do Google (UMP) conforme sua região, e você pode mudá-lo quando quiser. O AdMob recebe identificadores do dispositivo, incluindo o **identificador de publicidade**, para exibir o anúncio e prevenir fraude; você pode redefinir ou limitar esse identificador nas configurações do seu telefone.",
    },

    { tipo: "h", texto: "Por quanto tempo guardamos seus dados" },
    {
      tipo: "p",
      texto:
        "Guardamos seu conteúdo enquanto sua conta estiver ativa. Se você a excluir, seu conteúdo é apagado do nosso servidor de forma imediata e permanente. As cópias de segurança (veja Backblaze, acima) existem só para podermos nos recuperar de uma falha no servidor: são mantidas por um período limitado e sobrescritas no ciclo normal de backups, não indefinidamente.",
    },

    { tipo: "h", texto: "Menores de idade" },
    {
      tipo: "p",
      texto: `A Recallyah não é direcionada especificamente a crianças. Para usá-la, você precisa ter capacidade legal para aceitar estes termos segundo as leis do seu país; se você é menor de idade, precisa da permissão de um pai, mãe ou responsável. Se você acredita que um menor sob sua responsabilidade nos deu dados sem essa permissão, escreva para **${CONTACTO}** e resolvemos.`,
    },

    { tipo: "h", texto: "Seus direitos sobre seus dados" },
    {
      tipo: "p",
      texto: `Você tem direito de **acessar** seus dados, pedir sua **retificação** se estiverem errados, pedir sua **exclusão**, pedir uma cópia em formato comum (**portabilidade**), **se opor** a um uso específico e **retirar seu consentimento** sempre que o tiver dado (como o do assistente de IA ou dos anúncios). Para exercer qualquer um desses direitos, escreva para **${CONTACTO}**, ou use os controles abaixo.`,
    },
    { tipo: "li", texto: "Você pode **sair da conta** a qualquer momento." },
    {
      tipo: "li",
      texto:
        "Você pode **excluir sua conta e todo o seu conteúdo** do servidor de forma permanente em **Ajustes → Conta → Excluir conta**. A exclusão é imediata e irreversível.",
    },
    {
      tipo: "li",
      texto: `Você também pode pedir **sem instalar o app**: acesse **recallyah.com/borrar-cuenta**, onde explicamos como, ou escreva para **${CONTACTO}** a partir do e-mail da sua conta e fazemos isso por você.`,
    },

    { tipo: "h", texto: "Se você está na União Europeia" },
    {
      tipo: "p",
      texto: `Se você mora na União Europeia e considera que não estamos tratando seus dados corretamente, você tem o direito de apresentar uma reclamação à autoridade de proteção de dados do seu país, além de poder escrever diretamente para **${CONTACTO}** para resolver.`,
    },

    { tipo: "h", texto: "Se a sua academia usa o Recallyah Board" },
    { tipo: "p", texto: "Se a sua academia usa o **Recallyah Board** (o painel de administração dela), a academia pode guardar e ver dados seus que ela mesma registra: nome, e-mail, telefone, documento, data de nascimento, contato de emergência, pagamentos da mensalidade, rotinas atribuídas e medidas (por exemplo, de InBody). Esses dados são carregados e geridos pela academia." },
    { tipo: "li", texto: "A academia **não vê as suas notas nem os hábitos que você cria por conta própria**: só o que ela atribui a você e o seu progresso nessas rotinas." },
    { tipo: "li", texto: "Só tem acesso a equipe autorizada da academia, cada pessoa com a própria conta e as próprias permissões." },
    { tipo: "li", texto: `A academia deve ter a sua permissão para registrar seus dados. Para corrigi-los ou excluí-los, peça à sua academia ou escreva para **${CONTACTO}**.` },

    { tipo: "h", texto: "Alterações" },
    { tipo: "p", texto: "Se atualizarmos esta política, mudaremos a data acima. Recomendamos revisá-la de vez em quando." },
    { tipo: "meta", texto: "Recallyah · app pessoal de organização · feita local-first." },
  ],
};

export const TERMINOS_PT: Documento = {
  titulo: "Termos e Condições",
  bloques: [
    { tipo: "meta", texto: "Última atualização: 19 de outubro de 2026" },
    {
      tipo: "p",
      texto: `Ao usar a **Recallyah** você aceita estes termos. Eles foram escritos para serem claros: é um app pessoal de organização para ajudar você com suas rotinas, hábitos e notas. Você pode escrever para nós quando quiser em **${CONTACTO}**.`,
    },

    { tipo: "h", texto: "Uso da Recallyah" },
    { tipo: "li", texto: "A Recallyah é para **uso pessoal e não comercial**." },
    { tipo: "li", texto: "Você é responsável por manter a segurança da sua conta e pela atividade realizada com ela." },
    { tipo: "li", texto: "Você não deve usar a Recallyah para fins ilegais nem para armazenar conteúdo que não seja seu ou que prejudique terceiros." },

    { tipo: "h", texto: "Quem pode usar a Recallyah" },
    {
      tipo: "p",
      texto:
        "Para usar a Recallyah você precisa ter capacidade legal para aceitar estes termos segundo as leis do seu país. Se você é menor de idade, precisa da permissão de um pai, mãe ou responsável.",
    },

    { tipo: "h", texto: "Seu conteúdo" },
    {
      tipo: "p",
      texto: "Tudo o que você cria na Recallyah é **seu**. Não reivindicamos propriedade sobre suas rotinas, hábitos ou notas. Só processamos esse conteúdo para prestar o serviço (guardá-lo e sincronizá-lo).",
    },

    { tipo: "h", texto: "Propriedade intelectual da Recallyah" },
    {
      tipo: "p",
      texto:
        "O app em si — seu código, design, marca e personagens (os geckos) — é propriedade de seus criadores. Estes termos não dão a você o direito de copiar, modificar, descompilar ou redistribuir o app; você pode usá-lo normalmente, como usuário, para sua organização pessoal.",
    },

    { tipo: "h", texto: "Plano Pro" },
    {
      tipo: "p",
      texto:
        "O plano gratuito permite até 10 itens ativos. O **Pro é uma assinatura** cobrada pela **Paddle** (se você assinar na web) ou pela **sua loja, Google Play ou App Store** (se você assinar no app). **Renova automaticamente ao fim de cada período**, a menos que você cancele antes da data de renovação. **Nunca vemos nem guardamos os dados do seu cartão.**",
    },
    { tipo: "li", texto: "Ao cancelar, você continua Pro **até o fim do período já pago**. Você nunca paga a mais." },
    {
      tipo: "li",
      texto:
        "Se você voltar ao plano gratuito com mais itens do que ele permite, **nada é apagado**: os que excedem ficam congelados (você continua vendo, com histórico, pontos e sequência preservados) e voltam sozinhos se você assinar o Pro de novo. Você escolhe quais ficam ativos.",
    },
    { tipo: "li", texto: "Os reembolsos dependem de onde você comprou: temos uma **Política de Reembolsos** separada que explica canal por canal." },

    { tipo: "h", texto: "Suspensão e encerramento de contas" },
    {
      tipo: "p",
      texto:
        "Podemos suspender ou encerrar uma conta que use a Recallyah de forma fraudulenta, abusiva ou para fins ilegais — por exemplo, para burlar os limites do plano gratuito com várias contas, ou para prejudicar outros usuários ou o serviço. Quando razoavelmente possível, avisamos antes.",
    },

    { tipo: "h", texto: "Disponibilidade e garantias" },
    {
      tipo: "p",
      texto:
        'A Recallyah é oferecida **"como está"**, sem garantias de nenhum tipo, **na medida em que a legislação aplicável permitir**. Fazemos o possível para mantê-la disponível e seus dados seguros, mas não podemos garantir que o serviço esteja livre de erros ou interrupções. Recomendamos não depender dela como único backup de informações críticas.',
    },

    { tipo: "h", texto: "Limitação de responsabilidade" },
    {
      tipo: "p",
      texto: "Na medida em que a lei permitir, a Recallyah não será responsável por perda de dados nem por danos decorrentes do uso ou da impossibilidade de uso da Recallyah.",
    },

    { tipo: "h", texto: "Se você é consumidor na União Europeia" },
    {
      tipo: "p",
      texto: "Nada nestes termos limita os direitos que a lei garante a você como consumidor no seu país de residência. Se alguma cláusula daqui entrar em conflito com esses direitos, prevalece a lei que protege você.",
    },

    { tipo: "h", texto: "Alterações e encerramento" },
    {
      tipo: "p",
      texto:
        "Podemos atualizar estes termos; refletiremos a data acima. Você pode parar de usar o app e **excluir sua conta e todo o seu conteúdo** quando quiser em **Ajustes → Conta → Excluir conta**; a exclusão é permanente e irreversível.",
    },

    { tipo: "h", texto: "Academias (Recallyah Board)" },
    { tipo: "p", texto: "Se uma academia usa o **Recallyah Board**, o painel para academias, estes termos se somam aos anteriores e se aplicam à academia e à sua equipe." },
    { tipo: "li", texto: "A academia é responsável pelos dados dos seus clientes que carrega no painel (contato, pagamentos, rotinas e medidas) e declara ter a permissão deles para registrá-los." },
    { tipo: "li", texto: "Cada pessoa da equipe entra com a própria conta e com as permissões que o dono lhe dá. **Confirmar um pagamento exige a senha do dono ou de um gerente**, e fica registrado quem o lançou." },
    { tipo: "li", texto: "**Um cliente adicionado não pode ser excluído até o mês seguinte.** Primeiro agenda-se a saída: ele continua ativo até o último dia do mês e, a partir do mês seguinte, pode ser excluído. A saída pode ser cancelada nesse meio-tempo." },
    { tipo: "li", texto: "O teste grátis dura **7 dias**. Depois, o preço depende da quantidade de clientes e de unidades, e é combinado com a equipe do Recallyah antes de qualquer cobrança." },
    { tipo: "li", texto: "Enquanto estiverem ativos na academia, os clientes recebem o Recallyah Pro incluído." },

    { tipo: "h", texto: "Contato" },
    { tipo: "p", texto: `Dúvidas sobre estes termos? Escreva para **${CONTACTO}**.` },
    { tipo: "meta", texto: "Recallyah · app pessoal de organização · feita local-first." },
  ],
};

export const REEMBOLSOS_PT: Documento = {
  titulo: "Política de Reembolso",
  bloques: [
    { tipo: "meta", texto: "Última atualização: 5 de agosto de 2026" },
    {
      tipo: "p",
      texto:
        "Na **Recallyah** queremos que você experimente o Pro sem preocupações. Como um reembolso é tratado depende de **onde você fez a compra** — web, App Store ou Google Play —, porque cada canal tem seu próprio processo. Esta política explica os três.",
    },

    { tipo: "h", texto: "Compras na web (Paddle)" },
    {
      tipo: "p",
      texto: "Se você comprar o Pro em **recallyah.com**, o pagamento é processado pela **Paddle**, que atua como merchant of record da transação.",
    },
    {
      tipo: "li",
      texto: "**Garantia de 7 dias:** se não for o que você esperava, peça o reembolso total dentro de 7 dias após a compra. Sem letras miúdas: devolvemos o valor integral.",
    },
    {
      tipo: "li",
      texto: `**Como pedir:** escreva para **${CONTACTO}** com o e-mail da sua conta e a data da compra. Processamos os pedidos que cumprem a garantia o mais rápido possível.`,
    },
    {
      tipo: "li",
      texto: "**Como é devolvido:** uma vez aprovado, a Paddle devolve o valor para o mesmo meio de pagamento usado. O prazo de crédito depende do seu banco ou emissor do cartão.",
    },
    {
      tipo: "li",
      texto:
        "**Cancelar:** você pode cancelar quando quiser; mantém o acesso Pro até o fim do período já pago e depois passa automaticamente para o plano gratuito, sem perder suas rotinas, hábitos ou notas.",
    },

    { tipo: "h", texto: "Compras na App Store (iPhone/iPad)" },
    {
      tipo: "p",
      texto:
        "Se você assinou pelo app no **iOS**, o pagamento é processado pela **Apple**, e é a **Apple quem trata os reembolsos** dessas compras — não temos acesso ao seu pagamento nem podemos autorizá-lo pela Recallyah.",
    },
    {
      tipo: "li",
      texto: "**Como pedir:** acesse **reportaproblem.apple.com**, ou no seu iPhone vá em **Ajustes → [seu nome] → Assinaturas**, escolha a Recallyah e siga as opções da Apple, ou fale com o suporte da Apple.",
    },
    { tipo: "li", texto: "**Cancelar:** é cancelado no mesmo lugar (**Ajustes → Assinaturas**), não dentro da Recallyah." },
    { tipo: "li", texto: "Não podemos prometer o resultado nem o prazo de um reembolso da Apple: quem decide é a Apple, segundo suas próprias políticas." },

    { tipo: "h", texto: "Compras no Google Play (Android)" },
    {
      tipo: "p",
      texto: "Se você assinou pelo app no **Android**, o pagamento é processado pelo **Google**, e é o **Google quem trata os reembolsos** dessas compras.",
    },
    {
      tipo: "li",
      texto:
        "**Como pedir:** abra o **Google Play → Perfil → Pagamentos e assinaturas → Histórico de pedidos**, encontre a cobrança da Recallyah e escolha “Denunciar um problema”, ou fale com o suporte do Google Play.",
    },
    { tipo: "li", texto: "**Cancelar:** é cancelado em **Google Play → Assinaturas**, não dentro da Recallyah." },
    { tipo: "li", texto: "Assim como com a Apple: não podemos prometer o resultado nem o prazo de um reembolso do Google — quem decide é o Google." },

    { tipo: "h", texto: "Não sabe onde comprou?" },
    {
      tipo: "p",
      texto: `Verifique o recibo que você recebeu: se foi por e-mail, a compra foi na web (Paddle); se aparece na sua conta Apple ou Google, foi no app. Se mesmo assim não conseguir identificar, escreva para **${CONTACTO}** a partir do e-mail da sua conta e nós ajudamos.`,
    },

    { tipo: "h", texto: "Alterações" },
    { tipo: "p", texto: "Se atualizarmos esta política, mudaremos a data acima. Recomendamos revisá-la de vez em quando." },
    { tipo: "meta", texto: "Recallyah · app pessoal de organização · feita local-first." },
  ],
};

// ============================================================================
// FRANÇAIS
// ============================================================================

export const PRIVACIDAD_FR: Documento = {
  titulo: "Politique de confidentialité",
  bloques: [
    { tipo: "meta", texto: "Dernière mise à jour : 19 octobre 2026" },
    {
      tipo: "p",
      texto:
        "Chez **Recallyah**, nous pensons que vos routines, habitudes et notes vous appartiennent. Cette politique explique simplement quelles données nous conservons, où, pourquoi, et quels droits vous avez sur elles.",
    },

    { tipo: "h", texto: "Qui traite vos données" },
    {
      tipo: "p",
      texto: `Recallyah est responsable des données décrites dans cette politique. Pour toute question, demande ou réclamation concernant vos données, écrivez-nous à **${CONTACTO}** — c'est notre seul canal de contact.`,
    },

    { tipo: "h", texto: "Quelles données nous conservons" },
    { tipo: "li", texto: "**Votre compte :** votre adresse e-mail et une version chiffrée de votre mot de passe, nécessaires pour vous connecter." },
    { tipo: "li", texto: "**Votre contenu :** les routines, habitudes, notes, étiquettes et préférences que vous créez dans Recallyah." },
    {
      tipo: "li",
      texto:
        "**Notifications :** si vous activez les alertes, nous conservons un identifiant d'appareil (jeton push) dans le seul but de vous envoyer les alertes demandées. Il est supprimé lorsque vous vous déconnectez.",
    },

    { tipo: "h", texto: "Où elles sont conservées" },
    {
      tipo: "p",
      texto: "Votre contenu est stocké dans votre compte sur notre serveur afin que vous puissiez y accéder depuis n'importe quel appareil. Recallyah a besoin d'une connexion internet pour fonctionner.",
    },

    { tipo: "h", texto: "À quoi elles servent" },
    {
      tipo: "p",
      texto:
        "Uniquement pour faire fonctionner Recallyah : vous authentifier, enregistrer et synchroniser vos informations. **Nous ne vendons pas vos données** et n'utilisons pas d'analyse tierce. L'**application** peut vous proposer des **publicités récompensées facultatives** — vous ne les voyez que si vous choisissez de les regarder pour gagner des pièces du jeu — via Google AdMob ; **il n'y a pas de publicité sur le web ni ailleurs dans l'application**, et nous n'utilisons pas vos données à des fins publicitaires personnalisées au-delà du consentement que nous demandons. Pour faire fonctionner l'application, nous travaillons avec quelques prestataires qui traitent des données pour notre compte — nous les listons tous ci-dessous, avec ce que chacun reçoit.",
    },

    { tipo: "h", texto: "Sur quelle base légale" },
    { tipo: "p", texto: "Selon l'usage que nous faisons de vos données, la base légale change :" },
    {
      tipo: "li",
      texto: "**Pour fournir le service** (enregistrer et synchroniser votre compte et votre contenu) : parce que c'est nécessaire pour exécuter le contrat que vous acceptez en créant votre compte.",
    },
    {
      tipo: "li",
      texto: "**Pour l'assistant IA et pour les publicités** : avec votre **consentement**, que nous demandons explicitement et que vous pouvez retirer à tout moment.",
    },
    {
      tipo: "li",
      texto:
        "**Pour maintenir Recallyah en fonctionnement de manière sécurisée** (par exemple, la journalisation des erreurs ou la protection contre les attaques) : au titre de notre **intérêt légitime** à garder le service opérationnel et protégé, sans utiliser votre contenu à d'autres fins.",
    },
    {
      tipo: "li",
      texto: "**Lorsque la loi nous y oblige** (par exemple, si une autorité le demande formellement) : au titre d'une **obligation légale**.",
    },

    { tipo: "h", texto: "Assistant d'intelligence artificielle" },
    {
      tipo: "p",
      texto:
        "L'assistant de Recallyah crée des habitudes et des routines à partir de ce que vous lui écrivez ou dictez. Pour cela, **ce texte est envoyé à OpenAI**, qui le traite pour notre compte et nous renvoie les habitudes détectées.",
    },
    {
      tipo: "li",
      texto:
        "**Ce qui est envoyé :** le texte que vous écrivez à l'assistant et, avec lui, **les noms des étiquettes que vous avez déjà créées** — pour que l'assistant réutilise les vôtres au lieu d'en inventer des doublons. Rien d'autre : ni votre e-mail, ni vos notes, ni votre historique d'habitudes accomplies.",
    },
    {
      tipo: "li",
      texto:
        "**Dictée vocale :** la dictée n'envoie pas d'audio à OpenAI. Quand vous dictez, l'audio est traité par le système de reconnaissance vocale de votre système d'exploitation (Google sur Android, Apple sur iPhone). Selon les réglages de votre appareil, ce service peut envoyer l'audio aux serveurs de Google ou d'Apple pour le transcrire, et dans ce cas il est régi par leurs propres politiques de confidentialité. L'audio ne passe jamais par les serveurs de Recallyah : nous ne recevons que le texte transcrit. La dictée est facultative ; vous pouvez saisir vos habitudes et notes manuellement.",
    },
    {
      tipo: "li",
      texto: "**Dans quel but :** exclusivement pour extraire les habitudes et routines que vous créez. Ce n'est pas utilisé à des fins publicitaires ni pour entraîner des modèles avec vos données.",
    },
    {
      tipo: "li",
      texto:
        "**C'est votre choix :** nous vous le demandons explicitement la première fois que vous ouvrez l'assistant. Si vous refusez, l'assistant reste désactivé et **rien n'est envoyé** — le reste de l'application fonctionne normalement.",
    },
    {
      tipo: "li",
      texto: "**Vous pouvez le révoquer à tout moment** depuis **Paramètres → Confidentialité → Assistant IA**. En le désactivant, nous arrêtons immédiatement d'envoyer du contenu.",
    },

    { tipo: "h", texto: "Avec qui nous partageons, et ce que chacun reçoit" },
    {
      tipo: "p",
      texto: "Aucun de ces prestataires n'utilise vos données à ses propres fins : ils les traitent pour notre compte, afin que l'application fasse ce qu'elle promet. Cette liste est complète.",
    },
    {
      tipo: "li",
      texto: "**OpenAI** — le texte que vous écrivez à l'assistant et les noms de vos étiquettes, uniquement si vous avez accepté de l'utiliser. C'est ce que nous expliquons ci-dessus.",
    },
    {
      tipo: "li",
      texto:
        "**Le système de reconnaissance vocale de Google ou d'Apple** — l'audio de la dictée, et uniquement si vous utilisez la dictée. Selon les réglages de votre appareil, le service de votre système d'exploitation peut envoyer cet audio à ses serveurs pour le transcrire. C'est un service qui leur appartient, pas à nous, et nous ne recevons jamais l'audio.",
    },
    {
      tipo: "li",
      texto:
        "**Expo et Firebase Cloud Messaging (Google)** — ce sont eux qui acheminent une notification jusqu'à votre téléphone ; ils reçoivent donc l'identifiant de votre appareil et **le texte de la notification, qui peut inclure le nom de l'habitude** (par exemple : « Il vous manque Méditer »). Uniquement si vous avez activé les notifications.",
    },
    {
      tipo: "li",
      texto: "**Brevo** — votre e-mail et votre nom, uniquement pour vous envoyer les e-mails de votre compte : vérification, bienvenue et récupération de mot de passe.",
    },
    {
      tipo: "li",
      texto:
        "**Sentry** — quand quelque chose échoue sur notre serveur, il reçoit l'erreur ainsi que votre identifiant utilisateur et l'adresse concernée, pour que nous puissions la corriger. Il ne reçoit ni votre contenu ni vos données de session.",
    },
    {
      tipo: "li",
      texto:
        "**Backblaze** — conserve la sauvegarde quotidienne de notre base de données, qui inclut votre contenu. Elle existe pour qu'une panne de serveur n'efface pas définitivement vos routines. Elle est volontairement hébergée hors de notre serveur : une copie qui vit sur le même disque que l'original ne protège de rien.",
    },
    {
      tipo: "li",
      texto: "**Cloudflare** — tout le trafic entre votre appareil et notre serveur passe par leur réseau, qui le chiffre et le protège des attaques.",
    },
    {
      tipo: "li",
      texto:
        "**Google AdMob** — uniquement si vous regardez une publicité récompensée dans l'application : il reçoit des identifiants d'appareil, y compris l'identifiant publicitaire, pour afficher la publicité et prévenir la fraude. Il ne reçoit pas votre contenu. Il ne fonctionne pas sur le web.",
    },
    {
      tipo: "li",
      texto:
        "**Paddle, Google Play et App Store** — traitent le paiement de l'abonnement Pro, selon l'endroit où vous vous abonnez : **Paddle** sur le web (agissant comme merchant of record), et **Google Play ou App Store** dans l'application.",
    },
    {
      tipo: "p",
      texto:
        "**Transferts internationaux :** plusieurs de ces prestataires traitent des données en dehors de votre pays (par exemple, aux États-Unis). Dans ce cas, nous nous appuyons sur les garanties que ces prestataires offrent pour protéger vos données — comme des clauses contractuelles types ou d'autres mécanismes reconnus par la réglementation applicable en matière de protection des données — afin que le niveau de protection ne baisse pas simplement parce qu'une frontière est franchie.",
    },

    { tipo: "h", texto: "Paiements" },
    {
      tipo: "p",
      texto:
        "Les abonnements Pro sont traités via **Paddle** (si vous vous abonnez sur le web) ou via **Google Play / App Store** (si vous vous abonnez dans l'application). **Nous ne voyons ni ne conservons jamais les données de votre carte** : le paiement est géré par le prestataire de paiement, et nous ne recevons que la confirmation que votre abonnement est actif.",
    },

    { tipo: "h", texto: "Publicités" },
    {
      tipo: "p",
      texto:
        "L'application peut vous proposer des **publicités récompensées** : elles sont facultatives, et vous ne les voyez que si vous choisissez de les regarder pour gagner des pièces du jeu. Il n'y a pas de publicité ailleurs dans l'application ni sur le web. Elles sont fournies par **Google AdMob**. La première fois, nous vous demandons votre **consentement** via le formulaire de Google (UMP) selon votre région, et vous pouvez le modifier à tout moment. AdMob reçoit des identifiants d'appareil, y compris l'**identifiant publicitaire**, pour afficher la publicité et prévenir la fraude ; vous pouvez réinitialiser ou limiter cet identifiant depuis les réglages de votre téléphone.",
    },

    { tipo: "h", texto: "Combien de temps nous conservons vos données" },
    {
      tipo: "p",
      texto:
        "Nous conservons votre contenu tant que votre compte est actif. Si vous le supprimez, votre contenu est effacé de notre serveur immédiatement et définitivement. Les sauvegardes (voir Backblaze, ci-dessus) existent uniquement pour nous permettre de récupérer après une panne de serveur : elles sont conservées pendant une durée limitée et écrasées selon le cycle normal de sauvegarde, pas indéfiniment.",
    },

    { tipo: "h", texto: "Mineurs" },
    {
      tipo: "p",
      texto: `Recallyah ne s'adresse pas spécifiquement aux enfants. Pour l'utiliser, vous devez avoir la capacité juridique d'accepter ces conditions selon les lois de votre pays ; si vous êtes mineur, vous avez besoin de l'autorisation d'un parent ou tuteur. Si vous pensez qu'un mineur dont vous avez la charge nous a communiqué des données sans cette autorisation, écrivez-nous à **${CONTACTO}** et nous réglerons la situation.`,
    },

    { tipo: "h", texto: "Vos droits sur vos données" },
    {
      tipo: "p",
      texto: `Vous avez le droit d'**accéder** à vos données, d'en demander la **rectification** si elles sont erronées, d'en demander l'**effacement**, de demander une copie dans un format courant (**portabilité**), de **vous opposer** à un usage précis et de **retirer votre consentement** chaque fois que vous l'avez donné (comme pour l'assistant IA ou les publicités). Pour exercer l'un de ces droits, écrivez-nous à **${CONTACTO}**, ou utilisez les contrôles ci-dessous.`,
    },
    { tipo: "li", texto: "Vous pouvez **vous déconnecter** à tout moment." },
    {
      tipo: "li",
      texto:
        "Vous pouvez **supprimer définitivement votre compte et tout son contenu** du serveur depuis **Paramètres → Compte → Supprimer le compte**. La suppression est immédiate et irréversible.",
    },
    {
      tipo: "li",
      texto: `Vous pouvez aussi le demander **sans installer l'application** : rendez-vous sur **recallyah.com/borrar-cuenta**, où nous expliquons comment faire, ou écrivez-nous à **${CONTACTO}** depuis l'adresse e-mail de votre compte, et nous le ferons pour vous.`,
    },

    { tipo: "h", texto: "Si vous résidez dans l'Union européenne" },
    {
      tipo: "p",
      texto: `Si vous résidez dans l'Union européenne et estimez que nous ne traitons pas vos données correctement, vous avez le droit d'introduire une réclamation auprès de l'autorité de protection des données de votre pays, en plus de pouvoir nous écrire directement à **${CONTACTO}** pour résoudre la situation.`,
    },

    { tipo: "h", texto: "Si votre salle utilise Recallyah Board" },
    { tipo: "p", texto: "Si votre salle de sport utilise **Recallyah Board** (son tableau de bord de gestion), elle peut conserver et consulter des données vous concernant qu’elle enregistre elle-même : nom, e-mail, téléphone, pièce d’identité, date de naissance, contact d’urgence, paiements de l’abonnement, routines attribuées et mesures (par exemple, InBody). Ces données sont saisies et gérées par la salle." },
    { tipo: "li", texto: "La salle **ne voit pas vos notes ni les habitudes que vous créez vous-même** : uniquement ce qu’elle vous attribue et votre progression dans ces routines." },
    { tipo: "li", texto: "Seul le personnel autorisé de la salle y accède, chacun avec son propre compte et ses droits." },
    { tipo: "li", texto: `La salle doit avoir votre autorisation pour enregistrer vos données. Pour les corriger ou les supprimer, adressez-vous à votre salle ou écrivez-nous à **${CONTACTO}**.` },

    { tipo: "h", texto: "Modifications" },
    { tipo: "p", texto: "Si nous mettons à jour cette politique, nous changerons la date ci-dessus. Nous vous recommandons de la consulter de temps en temps." },
    { tipo: "meta", texto: "Recallyah · application personnelle d'organisation · conçue local-first." },
  ],
};

export const TERMINOS_FR: Documento = {
  titulo: "Conditions générales d'utilisation",
  bloques: [
    { tipo: "meta", texto: "Dernière mise à jour : 19 octobre 2026" },
    {
      tipo: "p",
      texto: `En utilisant **Recallyah**, vous acceptez ces conditions. Elles sont rédigées pour être claires : il s'agit d'une application personnelle d'organisation pour vous aider avec vos routines, habitudes et notes. Vous pouvez nous écrire à tout moment à **${CONTACTO}**.`,
    },

    { tipo: "h", texto: "Utilisation de Recallyah" },
    { tipo: "li", texto: "Recallyah est destinée à un **usage personnel et non commercial**." },
    { tipo: "li", texto: "Vous êtes responsable de la sécurité de votre compte et de toute activité effectuée avec celui-ci." },
    { tipo: "li", texto: "Vous ne devez pas utiliser Recallyah à des fins illégales ni pour stocker du contenu qui ne vous appartient pas ou qui nuit à des tiers." },

    { tipo: "h", texto: "Qui peut utiliser Recallyah" },
    {
      tipo: "p",
      texto: "Pour utiliser Recallyah, vous devez avoir la capacité juridique d'accepter ces conditions selon les lois de votre pays. Si vous êtes mineur, vous avez besoin de l'autorisation d'un parent ou tuteur.",
    },

    { tipo: "h", texto: "Votre contenu" },
    {
      tipo: "p",
      texto: "Tout ce que vous créez dans Recallyah vous **appartient**. Nous ne revendiquons aucune propriété sur vos routines, habitudes ou notes. Nous traitons ce contenu uniquement pour vous fournir le service (le stocker et le synchroniser).",
    },

    { tipo: "h", texto: "Propriété intellectuelle de Recallyah" },
    {
      tipo: "p",
      texto:
        "L'application elle-même — son code, son design, sa marque et ses personnages (les geckos) — appartient à ses créateurs. Ces conditions ne vous donnent pas le droit de copier, modifier, décompiler ou redistribuer l'application ; vous pouvez l'utiliser normalement, en tant qu'utilisateur, pour votre organisation personnelle.",
    },

    { tipo: "h", texto: "Offre Pro" },
    {
      tipo: "p",
      texto:
        "L'offre gratuite permet jusqu'à 10 éléments actifs. **Pro est un abonnement** facturé via **Paddle** (si vous vous abonnez sur le web) ou via **votre store, Google Play ou App Store** (si vous vous abonnez dans l'application). **Il se renouvelle automatiquement à la fin de chaque période** sauf si vous annulez avant la date de renouvellement. **Nous ne voyons ni ne conservons jamais les données de votre carte.**",
    },
    { tipo: "li", texto: "En annulant, vous restez Pro **jusqu'à la fin de la période déjà payée**. Vous n'êtes jamais facturé en trop." },
    {
      tipo: "li",
      texto:
        "Si vous revenez à l'offre gratuite avec plus d'éléments que celle-ci n'en permet, **rien n'est supprimé** : les éléments en excédent sont gelés (vous continuez à les voir, avec leur historique, leurs points et leur série intacts) et redeviennent actifs automatiquement si vous repassez Pro. Vous choisissez lesquels restent actifs.",
    },
    { tipo: "li", texto: "Les remboursements dépendent d'où vous avez acheté : nous avons une **Politique de remboursement** séparée qui explique cela canal par canal." },

    { tipo: "h", texto: "Suspension et fermeture de comptes" },
    {
      tipo: "p",
      texto:
        "Nous pouvons suspendre ou fermer un compte qui utilise Recallyah de façon frauduleuse, abusive ou à des fins illégales — par exemple, pour contourner les limites de l'offre gratuite avec plusieurs comptes, ou pour nuire à d'autres utilisateurs ou au service. Lorsque cela est raisonnablement possible, nous vous prévenons au préalable.",
    },

    { tipo: "h", texto: "Disponibilité et garanties" },
    {
      tipo: "p",
      texto:
        "Recallyah est fournie **« en l'état »**, sans garantie d'aucune sorte, **dans la mesure permise par la législation applicable**. Nous faisons de notre mieux pour la maintenir disponible et vos données en sécurité, mais nous ne pouvons pas garantir que le service sera exempt d'erreurs ou d'interruptions. Nous vous recommandons de ne pas en faire votre seule sauvegarde pour des informations critiques.",
    },

    { tipo: "h", texto: "Limitation de responsabilité" },
    {
      tipo: "p",
      texto: "Dans la mesure permise par la loi, Recallyah ne pourra être tenue responsable des pertes de données ni des dommages résultant de l'utilisation ou de l'impossibilité d'utiliser Recallyah.",
    },

    { tipo: "h", texto: "Si vous êtes consommateur dans l'Union européenne" },
    {
      tipo: "p",
      texto: "Rien dans ces conditions ne limite les droits que la loi vous reconnaît en tant que consommateur dans votre pays de résidence. Si une clause ici entre en conflit avec ces droits, la loi qui vous protège prévaut.",
    },

    { tipo: "h", texto: "Modifications et fermeture de compte" },
    {
      tipo: "p",
      texto:
        "Nous pouvons mettre à jour ces conditions ; nous refléterons la date ci-dessus. Vous pouvez cesser d'utiliser l'application et **supprimer votre compte et tout son contenu** quand vous le souhaitez depuis **Paramètres → Compte → Supprimer le compte** ; la suppression est permanente et irréversible.",
    },

    { tipo: "h", texto: "Salles de sport (Recallyah Board)" },
    { tipo: "p", texto: "Si une salle de sport utilise **Recallyah Board**, le tableau de bord pour salles de sport, ces conditions s’ajoutent aux précédentes et s’appliquent à la salle et à son personnel." },
    { tipo: "li", texto: "La salle est responsable des données de ses clients qu’elle saisit dans le tableau de bord (coordonnées, paiements, routines et mesures) et déclare avoir leur autorisation pour les enregistrer." },
    { tipo: "li", texto: "Chaque membre de l’équipe se connecte avec son propre compte et les droits que le gérant lui donne. **Confirmer un paiement exige le mot de passe du propriétaire ou d’un responsable**, et le système enregistre qui l’a saisi." },
    { tipo: "li", texto: "**Un client ajouté ne peut pas être supprimé avant le mois suivant.** Son départ est d’abord programmé : il reste actif jusqu’au dernier jour du mois et peut être supprimé à partir du mois suivant. Le départ peut être annulé entre-temps." },
    { tipo: "li", texto: "L’essai gratuit dure **7 jours**. Ensuite, le prix dépend du nombre de clients et de sites, et il est convenu avec l’équipe Recallyah avant tout prélèvement." },
    { tipo: "li", texto: "Tant qu’ils sont actifs dans leur salle, ses clients bénéficient de Recallyah Pro inclus." },

    { tipo: "h", texto: "Contact" },
    { tipo: "p", texto: `Des questions sur ces conditions ? Écrivez-nous à **${CONTACTO}**.` },
    { tipo: "meta", texto: "Recallyah · application personnelle d'organisation · conçue local-first." },
  ],
};

export const REEMBOLSOS_FR: Documento = {
  titulo: "Politique de remboursement",
  bloques: [
    { tipo: "meta", texto: "Dernière mise à jour : 5 août 2026" },
    {
      tipo: "p",
      texto:
        "Chez **Recallyah**, nous voulons que vous testiez Pro sans souci. La façon dont un remboursement est traité dépend de **l'endroit où vous avez effectué l'achat** — web, App Store ou Google Play — car chaque canal a son propre processus. Cette politique explique les trois.",
    },

    { tipo: "h", texto: "Achats sur le web (Paddle)" },
    {
      tipo: "p",
      texto: "Si vous achetez Pro depuis **recallyah.com**, le paiement est traité par **Paddle**, qui agit en tant que merchant of record de la transaction.",
    },
    {
      tipo: "li",
      texto: "**Garantie de 7 jours :** si ce n'est pas ce que vous attendiez, demandez le remboursement intégral dans les 7 jours suivant l'achat. Sans mauvaise surprise : nous remboursons la totalité du montant.",
    },
    {
      tipo: "li",
      texto: `**Comment le demander :** écrivez-nous à **${CONTACTO}** avec l'e-mail de votre compte et la date d'achat. Nous traitons les demandes qui respectent la garantie dès que possible.`,
    },
    {
      tipo: "li",
      texto: "**Comment il est remboursé :** une fois approuvé, Paddle rembourse le montant sur le même moyen de paiement utilisé. Le délai de crédit dépend de votre banque ou de l'émetteur de votre carte.",
    },
    {
      tipo: "li",
      texto:
        "**Annuler :** vous pouvez annuler quand vous voulez ; vous conservez l'accès Pro jusqu'à la fin de la période déjà payée, puis vous repassez automatiquement à l'offre gratuite, sans perdre vos routines, habitudes ou notes.",
    },

    { tipo: "h", texto: "Achats sur l'App Store (iPhone/iPad)" },
    {
      tipo: "p",
      texto:
        "Si vous vous êtes abonné depuis l'application sur **iOS**, le paiement est traité par **Apple**, et c'est **Apple qui gère les remboursements** de ces achats — nous n'avons pas accès à votre paiement et ne pouvons pas l'autoriser depuis Recallyah.",
    },
    {
      tipo: "li",
      texto: "**Comment le demander :** rendez-vous sur **reportaproblem.apple.com**, ou sur votre iPhone allez dans **Réglages → [votre nom] → Abonnements**, choisissez Recallyah et suivez les options d'Apple, ou contactez le support Apple.",
    },
    { tipo: "li", texto: "**Annuler :** l'annulation se fait au même endroit (**Réglages → Abonnements**), pas dans Recallyah." },
    { tipo: "li", texto: "Nous ne pouvons garantir ni le résultat ni le délai d'un remboursement Apple : c'est Apple qui décide selon ses propres règles." },

    { tipo: "h", texto: "Achats sur Google Play (Android)" },
    {
      tipo: "p",
      texto: "Si vous vous êtes abonné depuis l'application sur **Android**, le paiement est traité par **Google**, et c'est **Google qui gère les remboursements** de ces achats.",
    },
    {
      tipo: "li",
      texto:
        "**Comment le demander :** ouvrez **Google Play → Profil → Paiements et abonnements → Historique des commandes**, trouvez le prélèvement Recallyah et choisissez « Signaler un problème », ou contactez le support Google Play.",
    },
    { tipo: "li", texto: "**Annuler :** l'annulation se fait depuis **Google Play → Abonnements**, pas dans Recallyah." },
    { tipo: "li", texto: "Comme pour Apple : nous ne pouvons garantir ni le résultat ni le délai d'un remboursement Google — c'est Google qui décide." },

    { tipo: "h", texto: "Vous ne savez pas où vous avez acheté ?" },
    {
      tipo: "p",
      texto: `Consultez le reçu que vous avez reçu : s'il est arrivé par e-mail, l'achat a eu lieu sur le web (Paddle) ; s'il apparaît dans votre compte Apple ou Google, c'était dans l'application. Si vous n'arrivez toujours pas à l'identifier, écrivez-nous à **${CONTACTO}** depuis l'e-mail de votre compte et nous vous aiderons.`,
    },

    { tipo: "h", texto: "Modifications" },
    { tipo: "p", texto: "Si nous mettons à jour cette politique, nous changerons la date ci-dessus. Nous vous recommandons de la consulter de temps en temps." },
    { tipo: "meta", texto: "Recallyah · application personnelle d'organisation · conçue local-first." },
  ],
};

// ============================================================================
// DEUTSCH
// ============================================================================

export const PRIVACIDAD_DE: Documento = {
  titulo: "Datenschutzerklärung",
  bloques: [
    { tipo: "meta", texto: "Letzte Aktualisierung: 19. Oktober 2026" },
    {
      tipo: "p",
      texto:
        "Bei **Recallyah** sind wir der Meinung, dass Ihre Routinen, Gewohnheiten und Notizen Ihnen gehören. Diese Erklärung erklärt einfach, welche Daten wir speichern, wo, wofür und welche Rechte Sie darüber haben.",
    },

    { tipo: "h", texto: "Wer Ihre Daten verarbeitet" },
    {
      tipo: "p",
      texto: `Recallyah ist verantwortlich für die in dieser Erklärung beschriebenen Daten. Bei Fragen, Anliegen oder Beschwerden zu Ihren Daten schreiben Sie uns an **${CONTACTO}** — das ist unser einziger Kontaktkanal.`,
    },

    { tipo: "h", texto: "Welche Daten wir speichern" },
    { tipo: "li", texto: "**Ihr Konto:** Ihre E-Mail-Adresse und eine verschlüsselte Version Ihres Passworts, die für die Anmeldung nötig sind." },
    { tipo: "li", texto: "**Ihre Inhalte:** die Routinen, Gewohnheiten, Notizen, Tags und Einstellungen, die Sie in Recallyah erstellen." },
    {
      tipo: "li",
      texto:
        "**Benachrichtigungen:** Wenn Sie Erinnerungen aktivieren, speichern wir eine Gerätekennung (Push-Token), einzig um Ihnen die angeforderten Erinnerungen zu senden. Sie wird beim Abmelden gelöscht.",
    },

    { tipo: "h", texto: "Wo sie gespeichert werden" },
    {
      tipo: "p",
      texto: "Ihre Inhalte werden in Ihrem Konto auf unserem Server gespeichert, damit Sie von jedem Gerät aus darauf zugreifen können. Recallyah benötigt eine Internetverbindung, um zu funktionieren.",
    },

    { tipo: "h", texto: "Wofür wir sie verwenden" },
    {
      tipo: "p",
      texto:
        "Ausschließlich, damit Recallyah funktioniert: um Sie zu authentifizieren sowie Ihre Daten zu speichern und zu synchronisieren. **Wir verkaufen Ihre Daten nicht** und verwenden keine Analyse-Tools von Drittanbietern. Die **App** kann Ihnen optionale **Belohnungsanzeigen** zeigen — Sie sehen sie nur, wenn Sie sich entscheiden, eine anzusehen, um Spielmünzen zu verdienen — über Google AdMob; **es gibt keine Werbung im Web oder im übrigen Teil der App**, und wir nutzen Ihre Daten nicht für personalisierte Werbung über die eingeholte Einwilligung hinaus. Damit die App funktioniert, arbeiten wir mit einigen Anbietern zusammen, die Daten in unserem Auftrag verarbeiten — wir listen sie alle unten auf, mit genauer Angabe, was jeder erhält.",
    },

    { tipo: "h", texto: "Auf welcher Rechtsgrundlage" },
    { tipo: "p", texto: "Je nachdem, wofür wir Ihre Daten verwenden, ändert sich die Rechtsgrundlage:" },
    {
      tipo: "li",
      texto: "**Zur Bereitstellung des Dienstes** (Speichern und Synchronisieren Ihres Kontos und Ihrer Inhalte): weil es zur Erfüllung des Vertrags erforderlich ist, den Sie mit der Kontoerstellung eingehen.",
    },
    {
      tipo: "li",
      texto: "**Für den KI-Assistenten und für Werbung**: mit Ihrer **Einwilligung**, die wir ausdrücklich einholen und die Sie jederzeit widerrufen können.",
    },
    {
      tipo: "li",
      texto:
        "**Um Recallyah sicher am Laufen zu halten** (zum Beispiel Fehlerprotokollierung oder Schutz vor Angriffen): aufgrund unseres **berechtigten Interesses** daran, den Dienst funktionsfähig und geschützt zu halten, ohne Ihre Inhalte für etwas anderes zu nutzen.",
    },
    {
      tipo: "li",
      texto: "**Wenn das Gesetz es verlangt** (zum Beispiel bei einer förmlichen behördlichen Anforderung): aufgrund einer **rechtlichen Verpflichtung**.",
    },

    { tipo: "h", texto: "KI-Assistent" },
    {
      tipo: "p",
      texto:
        "Der Assistent von Recallyah erstellt Gewohnheiten und Routinen aus dem, was Sie ihm schreiben oder diktieren. Dafür **wird dieser Text an OpenAI gesendet**, das ihn in unserem Auftrag verarbeitet und uns die erkannten Gewohnheiten zurückgibt.",
    },
    {
      tipo: "li",
      texto:
        "**Was gesendet wird:** der Text, den Sie in den Assistenten schreiben, zusammen mit **den Namen Ihrer bereits erstellten Tags** — damit der Assistent Ihre wiederverwendet, statt Duplikate zu erfinden. Sonst nichts: weder Ihre E-Mail noch Ihre Notizen noch Ihren Erledigungsverlauf.",
    },
    {
      tipo: "li",
      texto:
        "**Sprachdiktat:** Beim Diktieren wird kein Audio an OpenAI gesendet. Wenn Sie diktieren, verarbeitet die Spracherkennung Ihres Betriebssystems das Audio (Google bei Android, Apple beim iPhone). Je nach Geräteeinstellung kann dieser Dienst das Audio zur Transkription an die Server von Google oder Apple senden; in diesem Fall gelten deren eigene Datenschutzrichtlinien. Das Audio läuft nie über die Server von Recallyah: Wir erhalten ausschließlich den transkribierten Text. Das Diktieren ist optional; Sie können Ihre Gewohnheiten und Notizen auch von Hand eingeben.",
    },
    {
      tipo: "li",
      texto: "**Wofür:** ausschließlich, um die Gewohnheiten und Routinen zu extrahieren, die Sie erstellen. Es wird nicht für Werbung oder zum Trainieren von Modellen mit Ihren Daten verwendet.",
    },
    {
      tipo: "li",
      texto:
        "**Es ist Ihre Entscheidung:** Wir fragen Sie ausdrücklich beim ersten Öffnen des Assistenten. Wenn Sie nicht zustimmen, bleibt der Assistent deaktiviert und **es wird nichts gesendet** — der Rest der App funktioniert trotzdem normal.",
    },
    {
      tipo: "li",
      texto: "**Sie können jederzeit widerrufen** unter **Einstellungen → Datenschutz → KI-Assistent**. Beim Deaktivieren stoppen wir sofort das Senden von Inhalten.",
    },

    { tipo: "h", texto: "Mit wem wir Daten teilen, und was jeder erhält" },
    {
      tipo: "p",
      texto: "Keiner dieser Anbieter nutzt Ihre Daten für eigene Zwecke: Sie verarbeiten sie in unserem Auftrag, damit die App das tut, was sie verspricht. Diese Liste ist vollständig.",
    },
    {
      tipo: "li",
      texto: "**OpenAI** — der Text, den Sie dem Assistenten schreiben, und die Namen Ihrer Tags, nur wenn Sie der Nutzung zugestimmt haben. Das ist, was wir oben erklären.",
    },
    {
      tipo: "li",
      texto:
        "**Die Spracherkennung von Google oder Apple** — das Audio des Diktats, und nur wenn Sie diktieren. Je nach Geräteeinstellung kann der Dienst Ihres Betriebssystems dieses Audio zur Transkription an seine Server senden. Es ist deren Dienst, nicht unserer, und wir erhalten das Audio niemals.",
    },
    {
      tipo: "li",
      texto:
        "**Expo und Firebase Cloud Messaging (Google)** — sie sind der Weg, über den eine Benachrichtigung Ihr Telefon erreicht, und erhalten daher Ihre Gerätekennung sowie **den Text der Benachrichtigung, der den Namen der Gewohnheit enthalten kann** (zum Beispiel: „Meditieren fehlt noch“). Nur wenn Sie Benachrichtigungen aktiviert haben.",
    },
    {
      tipo: "li",
      texto: "**Brevo** — Ihre E-Mail-Adresse und Ihren Namen, ausschließlich um Ihnen die E-Mails zu Ihrem Konto zu senden: Bestätigung, Willkommen und Passwort-Wiederherstellung.",
    },
    {
      tipo: "li",
      texto:
        "**Sentry** — wenn auf unserem Server etwas fehlschlägt, erhält es den Fehler zusammen mit Ihrer Nutzerkennung und der betroffenen Adresse, damit wir ihn beheben können. Es erhält weder Ihre Inhalte noch Ihre Sitzungsdaten.",
    },
    {
      tipo: "li",
      texto:
        "**Backblaze** — speichert die tägliche Sicherungskopie unserer Datenbank, die Ihre Inhalte einschließt. Sie existiert, damit ein Serverausfall Ihre Routinen nicht für immer löscht. Sie liegt bewusst außerhalb unseres Servers: Eine Kopie auf derselben Festplatte wie das Original schützt vor nichts.",
    },
    {
      tipo: "li",
      texto: "**Cloudflare** — der gesamte Datenverkehr zwischen Ihrem Gerät und unserem Server läuft über deren Netzwerk, das ihn verschlüsselt und vor Angriffen schützt.",
    },
    {
      tipo: "li",
      texto:
        "**Google AdMob** — nur wenn Sie sich in der App eine Belohnungsanzeige ansehen: Es erhält Gerätekennungen, einschließlich der Werbekennung, um die Anzeige zu zeigen und Betrug zu verhindern. Es erhält nicht Ihre Inhalte. Es läuft nicht im Web.",
    },
    {
      tipo: "li",
      texto:
        "**Paddle, Google Play und App Store** — verarbeiten die Zahlung des Pro-Abonnements, je nachdem, wo Sie abonnieren: **Paddle** im Web (als merchant of record), und **Google Play oder App Store** in der App.",
    },
    {
      tipo: "p",
      texto:
        "**Internationale Datenübermittlungen:** Mehrere dieser Anbieter verarbeiten Daten außerhalb Ihres Landes (zum Beispiel in den USA). In diesem Fall verlassen wir uns auf die Garantien, die diese Anbieter zum Schutz Ihrer Daten bieten — etwa Standardvertragsklauseln oder andere von den geltenden Datenschutzvorschriften anerkannte Mechanismen —, damit das Schutzniveau nicht allein durch das Überschreiten einer Grenze sinkt.",
    },

    { tipo: "h", texto: "Zahlungen" },
    {
      tipo: "p",
      texto:
        "Pro-Abonnements werden über **Paddle** (bei Abschluss im Web) oder über **Google Play / App Store** (bei Abschluss in der App) abgewickelt. **Wir sehen oder speichern niemals Ihre Kartendaten**: Die Abbuchung übernimmt der Zahlungsdienstleister, und wir erhalten lediglich die Bestätigung, dass Ihr Abonnement aktiv ist.",
    },

    { tipo: "h", texto: "Werbung" },
    {
      tipo: "p",
      texto:
        "Die App kann Ihnen **Belohnungsanzeigen** anbieten: Sie sind optional, und Sie sehen sie nur, wenn Sie sich entscheiden, eine anzusehen, um Spielmünzen zu verdienen. Es gibt keine Werbung im übrigen Teil der App oder im Web. Sie werden von **Google AdMob** bereitgestellt. Beim ersten Mal bitten wir je nach Ihrer Region über das Einwilligungsformular von Google (UMP) um Ihre **Einwilligung**, die Sie jederzeit ändern können. AdMob erhält Gerätekennungen, einschließlich der **Werbekennung**, um die Anzeige zu zeigen und Betrug zu verhindern; Sie können diese Kennung in den Einstellungen Ihres Telefons zurücksetzen oder einschränken.",
    },

    { tipo: "h", texto: "Wie lange wir Ihre Daten speichern" },
    {
      tipo: "p",
      texto:
        "Wir speichern Ihre Inhalte, solange Ihr Konto aktiv ist. Wenn Sie es löschen, werden Ihre Inhalte sofort und dauerhaft von unserem Server entfernt. Sicherungskopien (siehe Backblaze, oben) existieren nur, damit wir uns von einem Serverausfall erholen können: Sie werden für einen begrenzten Zeitraum aufbewahrt und im normalen Backup-Zyklus überschrieben, nicht unbegrenzt.",
    },

    { tipo: "h", texto: "Minderjährige" },
    {
      tipo: "p",
      texto: `Recallyah richtet sich nicht speziell an Kinder. Um sie zu nutzen, benötigen Sie die rechtliche Fähigkeit, diese Bedingungen nach den Gesetzen Ihres Landes zu akzeptieren; sind Sie minderjährig, benötigen Sie die Erlaubnis eines Elternteils oder Erziehungsberechtigten. Wenn Sie glauben, dass ein von Ihnen betreuter Minderjähriger uns ohne diese Erlaubnis Daten übermittelt hat, schreiben Sie uns an **${CONTACTO}**, und wir klären das.`,
    },

    { tipo: "h", texto: "Ihre Rechte an Ihren Daten" },
    {
      tipo: "p",
      texto: `Sie haben das Recht auf **Auskunft** über Ihre Daten, auf **Berichtigung**, wenn sie falsch sind, auf **Löschung**, auf eine Kopie in einem gängigen Format (**Übertragbarkeit**), auf **Widerspruch** gegen eine bestimmte Nutzung und auf **Widerruf Ihrer Einwilligung**, wann immer Sie sie erteilt haben (etwa für den KI-Assistenten oder Werbung). Um eines dieser Rechte auszuüben, schreiben Sie uns an **${CONTACTO}** oder nutzen Sie die untenstehenden Kontrollmöglichkeiten.`,
    },
    { tipo: "li", texto: "Sie können sich jederzeit **abmelden**." },
    {
      tipo: "li",
      texto:
        "Sie können **Ihr Konto und alle Inhalte dauerhaft vom Server löschen** unter **Einstellungen → Konto → Konto löschen**. Die Löschung erfolgt sofort und ist unwiderruflich.",
    },
    {
      tipo: "li",
      texto: `Sie können dies auch **ohne Installation der App** beantragen: Besuchen Sie **recallyah.com/borrar-cuenta**, wo wir erklären, wie das geht, oder schreiben Sie uns von der E-Mail-Adresse Ihres Kontos an **${CONTACTO}**, und wir erledigen es für Sie.`,
    },

    { tipo: "h", texto: "Wenn Sie sich in der Europäischen Union befinden" },
    {
      tipo: "p",
      texto: `Wenn Sie in der Europäischen Union leben und der Meinung sind, dass wir Ihre Daten nicht korrekt verarbeiten, haben Sie das Recht, eine Beschwerde bei der Datenschutzbehörde Ihres Landes einzureichen, zusätzlich zur Möglichkeit, uns direkt unter **${CONTACTO}** zu schreiben, um die Angelegenheit zu klären.`,
    },

    { tipo: "h", texto: "Wenn Ihr Fitnessstudio Recallyah Board nutzt" },
    { tipo: "p", texto: "Wenn Ihr Fitnessstudio **Recallyah Board** (sein Verwaltungspanel) nutzt, kann das Studio Daten über Sie speichern und einsehen, die es selbst erfasst: Name, E-Mail, Telefon, Ausweisnummer, Geburtsdatum, Notfallkontakt, Mitgliedszahlungen, zugewiesene Routinen und Messwerte (zum Beispiel von InBody). Diese Daten erfasst und verwaltet das Studio." },
    { tipo: "li", texto: "Das Studio **sieht weder Ihre Notizen noch die Gewohnheiten, die Sie selbst anlegen**: nur das, was es Ihnen zuweist, und Ihren Fortschritt bei diesen Routinen." },
    { tipo: "li", texto: "Zugriff hat nur autorisiertes Studiopersonal, jede Person mit eigenem Konto und eigenen Rechten." },
    { tipo: "li", texto: `Das Studio muss Ihre Erlaubnis zur Erfassung Ihrer Daten haben. Um sie zu berichtigen oder zu löschen, wenden Sie sich an Ihr Studio oder schreiben Sie uns an **${CONTACTO}**.` },

    { tipo: "h", texto: "Änderungen" },
    { tipo: "p", texto: "Wenn wir diese Erklärung aktualisieren, ändern wir das Datum oben. Wir empfehlen, sie von Zeit zu Zeit zu überprüfen." },
    { tipo: "meta", texto: "Recallyah · persönliche Organisations-App · local-first entwickelt." },
  ],
};

export const TERMINOS_DE: Documento = {
  titulo: "Nutzungsbedingungen",
  bloques: [
    { tipo: "meta", texto: "Letzte Aktualisierung: 19. Oktober 2026" },
    {
      tipo: "p",
      texto: `Mit der Nutzung von **Recallyah** akzeptieren Sie diese Bedingungen. Sie sind bewusst klar formuliert: Recallyah ist eine persönliche Organisations-App, die Ihnen bei Routinen, Gewohnheiten und Notizen hilft. Sie können uns jederzeit unter **${CONTACTO}** schreiben.`,
    },

    { tipo: "h", texto: "Nutzung von Recallyah" },
    { tipo: "li", texto: "Recallyah ist für die **persönliche, nicht kommerzielle Nutzung** bestimmt." },
    { tipo: "li", texto: "Sie sind dafür verantwortlich, Ihr Konto sicher zu halten, sowie für alle Aktivitäten, die damit durchgeführt werden." },
    { tipo: "li", texto: "Sie dürfen Recallyah nicht für rechtswidrige Zwecke nutzen oder Inhalte speichern, die Ihnen nicht gehören oder Dritten schaden." },

    { tipo: "h", texto: "Wer Recallyah nutzen darf" },
    {
      tipo: "p",
      texto: "Um Recallyah zu nutzen, benötigen Sie die rechtliche Fähigkeit, diese Bedingungen nach den Gesetzen Ihres Landes zu akzeptieren. Sind Sie minderjährig, benötigen Sie die Erlaubnis eines Elternteils oder Erziehungsberechtigten.",
    },

    { tipo: "h", texto: "Ihre Inhalte" },
    {
      tipo: "p",
      texto: "Alles, was Sie in Recallyah erstellen, gehört **Ihnen**. Wir erheben keinen Anspruch auf Eigentum an Ihren Routinen, Gewohnheiten oder Notizen. Wir verarbeiten diese Inhalte nur, um Ihnen den Dienst bereitzustellen (Speicherung und Synchronisierung).",
    },

    { tipo: "h", texto: "Geistiges Eigentum von Recallyah" },
    {
      tipo: "p",
      texto:
        "Die App selbst — ihr Code, Design, ihre Marke und Figuren (die Geckos) — ist Eigentum ihrer Urheber. Diese Bedingungen geben Ihnen nicht das Recht, die App zu kopieren, zu verändern, zurückzuentwickeln oder weiterzuverbreiten; Sie können sie normal als Nutzer für Ihre persönliche Organisation verwenden.",
    },

    { tipo: "h", texto: "Pro-Plan" },
    {
      tipo: "p",
      texto:
        "Der kostenlose Plan erlaubt bis zu 10 aktive Elemente. **Pro ist ein Abonnement**, das über **Paddle** (bei Abschluss im Web) oder über **Ihren Store, Google Play oder App Store** (bei Abschluss in der App) abgerechnet wird. **Es verlängert sich automatisch am Ende jedes Zeitraums**, sofern Sie nicht vor dem Verlängerungsdatum kündigen. **Wir sehen oder speichern niemals Ihre Kartendaten.**",
    },
    { tipo: "li", texto: "Nach einer Kündigung bleiben Sie Pro **bis zum Ende des bereits bezahlten Zeitraums**. Es wird nie zu viel berechnet." },
    {
      tipo: "li",
      texto:
        "Wenn Sie mit mehr Elementen, als der kostenlose Plan erlaubt, zu diesem zurückkehren, **wird nichts gelöscht**: Die überzähligen werden eingefroren (Sie sehen sie weiterhin, mit erhaltenem Verlauf, Punkten und Serie) und kehren automatisch zurück, sobald Sie erneut Pro nutzen. Sie entscheiden, welche aktiv bleiben.",
    },
    { tipo: "li", texto: "Rückerstattungen hängen davon ab, wo Sie gekauft haben: Wir haben eine separate **Rückerstattungsrichtlinie**, die dies je nach Kanal erklärt." },

    { tipo: "h", texto: "Sperrung und Schließung von Konten" },
    {
      tipo: "p",
      texto:
        "Wir können ein Konto sperren oder schließen, das Recallyah betrügerisch, missbräuchlich oder für rechtswidrige Zwecke nutzt — zum Beispiel, um die Grenzen des kostenlosen Plans mit mehreren Konten zu umgehen, oder um anderen Nutzern oder dem Dienst zu schaden. Wenn es angemessen möglich ist, informieren wir Sie vorher.",
    },

    { tipo: "h", texto: "Verfügbarkeit und Gewährleistung" },
    {
      tipo: "p",
      texto:
        "Recallyah wird „wie besehen“ bereitgestellt, ohne Gewährleistung jeglicher Art, **soweit das anwendbare Recht dies zulässt**. Wir tun unser Bestes, um die Verfügbarkeit und die Sicherheit Ihrer Daten zu gewährleisten, können aber nicht garantieren, dass der Dienst frei von Fehlern oder Unterbrechungen ist. Wir empfehlen, sich nicht allein auf Recallyah als Sicherung kritischer Informationen zu verlassen.",
    },

    { tipo: "h", texto: "Haftungsbeschränkung" },
    {
      tipo: "p",
      texto: "Soweit gesetzlich zulässig, haftet Recallyah nicht für Datenverluste oder Schäden, die aus der Nutzung oder der Unmöglichkeit der Nutzung von Recallyah entstehen.",
    },

    { tipo: "h", texto: "Wenn Sie Verbraucher in der Europäischen Union sind" },
    {
      tipo: "p",
      texto: "Nichts in diesen Bedingungen schränkt die Rechte ein, die Ihnen das Gesetz als Verbraucher in Ihrem Wohnsitzland zuerkennt. Steht eine Klausel hier im Widerspruch zu diesen Rechten, geht das Sie schützende Recht vor.",
    },

    { tipo: "h", texto: "Änderungen und Kontoschließung" },
    {
      tipo: "p",
      texto:
        "Wir können diese Bedingungen aktualisieren; wir werden das Datum oben entsprechend anpassen. Sie können die Nutzung der App jederzeit beenden und **Ihr Konto sowie alle Inhalte löschen** unter **Einstellungen → Konto → Konto löschen**; die Löschung ist endgültig und unwiderruflich.",
    },

    { tipo: "h", texto: "Fitnessstudios (Recallyah Board)" },
    { tipo: "p", texto: "Wenn ein Fitnessstudio **Recallyah Board**, das Panel für Fitnessstudios, nutzt, gelten diese Bedingungen zusätzlich zu den obigen für das Studio und sein Personal." },
    { tipo: "li", texto: "Das Studio ist für die Kundendaten verantwortlich, die es im Panel erfasst (Kontaktdaten, Zahlungen, Routinen und Messwerte), und erklärt, dass es dafür die Erlaubnis der Kunden hat." },
    { tipo: "li", texto: "Jede Person im Team meldet sich mit einem eigenen Konto und den Rechten an, die der Inhaber vergibt. **Für die Bestätigung einer Zahlung ist das Passwort des Inhabers oder eines Managers nötig**, und es wird festgehalten, wer sie erfasst hat." },
    { tipo: "li", texto: "**Ein hinzugefügter Kunde kann erst im folgenden Monat gelöscht werden.** Zuerst wird der Austritt vorgemerkt: Der Kunde bleibt bis zum letzten Tag des Monats aktiv und kann ab dem folgenden Monat gelöscht werden. Der Austritt kann in der Zwischenzeit storniert werden." },
    { tipo: "li", texto: "Die kostenlose Testphase dauert **7 Tage**. Danach hängt der Preis von der Zahl der Kunden und Standorte ab und wird vor jeder Abrechnung mit dem Recallyah-Team vereinbart." },
    { tipo: "li", texto: "Solange sie in ihrem Studio aktiv sind, erhalten die Kunden Recallyah Pro inklusive." },

    { tipo: "h", texto: "Kontakt" },
    { tipo: "p", texto: `Fragen zu diesen Bedingungen? Schreiben Sie uns an **${CONTACTO}**.` },
    { tipo: "meta", texto: "Recallyah · persönliche Organisations-App · local-first entwickelt." },
  ],
};

export const REEMBOLSOS_DE: Documento = {
  titulo: "Rückerstattungsrichtlinie",
  bloques: [
    { tipo: "meta", texto: "Letzte Aktualisierung: 5. August 2026" },
    {
      tipo: "p",
      texto:
        "Bei **Recallyah** möchten wir, dass Sie Pro sorgenfrei ausprobieren können. Wie eine Rückerstattung abgewickelt wird, hängt davon ab, **wo Sie gekauft haben** — Web, App Store oder Google Play —, da jeder Kanal seinen eigenen Prozess hat. Diese Richtlinie erklärt alle drei.",
    },

    { tipo: "h", texto: "Käufe im Web (Paddle)" },
    {
      tipo: "p",
      texto: "Wenn Sie Pro über **recallyah.com** kaufen, wird die Zahlung von **Paddle** abgewickelt, das als merchant of record der Transaktion auftritt.",
    },
    {
      tipo: "li",
      texto: "**7-Tage-Garantie:** Wenn es nicht Ihren Erwartungen entspricht, fordern Sie innerhalb von 7 Tagen nach dem Kauf die vollständige Rückerstattung an. Ohne Kleingedrucktes: Wir erstatten den vollen Betrag.",
    },
    {
      tipo: "li",
      texto: `**So beantragen Sie sie:** Schreiben Sie uns an **${CONTACTO}** mit der E-Mail-Adresse Ihres Kontos und dem Kaufdatum. Wir bearbeiten Anfragen, die die Garantiebedingungen erfüllen, so schnell wie möglich.`,
    },
    {
      tipo: "li",
      texto: "**So wird erstattet:** Nach Genehmigung erstattet Paddle den Betrag auf dasselbe Zahlungsmittel, das Sie verwendet haben. Die Gutschriftsdauer hängt von Ihrer Bank oder Ihrem Kartenaussteller ab.",
    },
    {
      tipo: "li",
      texto:
        "**Kündigen:** Sie können jederzeit kündigen; Sie behalten den Pro-Zugang bis zum Ende des bereits bezahlten Zeitraums und wechseln danach automatisch zum kostenlosen Plan, ohne Ihre Routinen, Gewohnheiten oder Notizen zu verlieren.",
    },

    { tipo: "h", texto: "Käufe im App Store (iPhone/iPad)" },
    {
      tipo: "p",
      texto:
        "Wenn Sie über die App unter **iOS** abonniert haben, wird die Zahlung von **Apple** abgewickelt, und **Apple bearbeitet Rückerstattungen** für diese Käufe — wir haben keinen Zugriff auf Ihre Zahlung und können sie nicht über Recallyah autorisieren.",
    },
    {
      tipo: "li",
      texto: "**So beantragen Sie sie:** Gehen Sie zu **reportaproblem.apple.com**, oder wählen Sie auf Ihrem iPhone **Einstellungen → [Ihr Name] → Abonnements**, wählen Sie Recallyah und folgen Sie den Optionen von Apple, oder wenden Sie sich an den Apple Support.",
    },
    { tipo: "li", texto: "**Kündigen:** Die Kündigung erfolgt an derselben Stelle (**Einstellungen → Abonnements**), nicht in Recallyah." },
    { tipo: "li", texto: "Wir können weder das Ergebnis noch die Dauer einer Apple-Rückerstattung garantieren: Apple entscheidet nach seinen eigenen Richtlinien." },

    { tipo: "h", texto: "Käufe bei Google Play (Android)" },
    {
      tipo: "p",
      texto: "Wenn Sie über die App unter **Android** abonniert haben, wird die Zahlung von **Google** abgewickelt, und **Google bearbeitet Rückerstattungen** für diese Käufe.",
    },
    {
      tipo: "li",
      texto:
        "**So beantragen Sie sie:** Öffnen Sie **Google Play → Profil → Zahlungen und Abos → Bestellverlauf**, suchen Sie die Recallyah-Belastung und wählen Sie „Problem melden“, oder wenden Sie sich an den Google Play Support.",
    },
    { tipo: "li", texto: "**Kündigen:** Die Kündigung erfolgt über **Google Play → Abos**, nicht in Recallyah." },
    { tipo: "li", texto: "Wie bei Apple: Wir können weder das Ergebnis noch die Dauer einer Google-Rückerstattung garantieren — Google entscheidet." },

    { tipo: "h", texto: "Wissen Sie nicht, wo Sie gekauft haben?" },
    {
      tipo: "p",
      texto: `Prüfen Sie die erhaltene Quittung: Kam sie per E-Mail, erfolgte der Kauf im Web (Paddle); erscheint sie in Ihrem Apple- oder Google-Konto, war es in der App. Wenn Sie es trotzdem nicht feststellen können, schreiben Sie uns von der E-Mail-Adresse Ihres Kontos an **${CONTACTO}**, und wir helfen Ihnen.`,
    },

    { tipo: "h", texto: "Änderungen" },
    { tipo: "p", texto: "Wenn wir diese Richtlinie aktualisieren, ändern wir das Datum oben. Wir empfehlen, sie von Zeit zu Zeit zu überprüfen." },
    { tipo: "meta", texto: "Recallyah · persönliche Organisations-App · local-first entwickelt." },
  ],
};

export interface LegalDocSet {
  privacidad: Documento;
  terminos: Documento;
  reembolsos: Documento;
}

// Mapa de conveniencia: un idioma sin traducción todavía cae a español (nunca se
// rompe, en el peor caso se muestra en el idioma equivocado). Se completa acá mismo
// a medida que se agregan las variantes _EN/_PT/_FR/_DE de cada documento.
const LEGAL_DOCS: Partial<Record<Lang, LegalDocSet>> = {
  es: { privacidad: PRIVACIDAD, terminos: TERMINOS, reembolsos: REEMBOLSOS },
  en: { privacidad: PRIVACIDAD_EN, terminos: TERMINOS_EN, reembolsos: REEMBOLSOS_EN },
  pt: { privacidad: PRIVACIDAD_PT, terminos: TERMINOS_PT, reembolsos: REEMBOLSOS_PT },
  fr: { privacidad: PRIVACIDAD_FR, terminos: TERMINOS_FR, reembolsos: REEMBOLSOS_FR },
  de: { privacidad: PRIVACIDAD_DE, terminos: TERMINOS_DE, reembolsos: REEMBOLSOS_DE },
};

export function getLegalDocs(lang: Lang): LegalDocSet {
  return LEGAL_DOCS[lang] ?? LEGAL_DOCS.es!;
}
