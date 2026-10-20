import type { GymContent } from './types';

// Contenido de /gimnasios en español, con el trato de usted del panel.
// Sin referencias a un país: el producto se ofrece en varios.

const es: GymContent = {
  meta: { title: 'Recallyah Board · Sistema para gimnasios' },
  waQuick: 'Hola, tengo un gimnasio y me gustaría probar Recallyah Board 14 días gratis.',
  waDemo: 'Hola, tengo un gimnasio y me gustaría agendar una demo de 15 minutos de Recallyah Board.',

  nav: {
    links: [
      { label: 'Funciones', href: '#funciones' },
      { label: 'El panel', href: '#panel' },
      { label: 'Cómo funciona', href: '#empezar' },
      { label: 'Preguntas', href: '#preguntas' },
      { label: 'Contacto', href: '#contacto' },
    ],
    personas: 'Para personas',
    cta: { label: 'Escribirnos por WhatsApp', short: 'WhatsApp', whatsapp: true },
  },

  hero: {
    trial: { big: '14 días gratis', small: 'para probarlo en su gimnasio' },
    kicker: 'Prueba piloto gratis',
    title: 'Sepa quién debe la mensualidad',
    accent: 'sin andar apuntando.',
    sub: 'Un panel sencillo para ver quién está al día y quién está por vencer, en todas sus sedes.',
    primary: { label: 'Escribirnos por WhatsApp', whatsapp: true },
    secondary: { label: 'o agende una demo de 15 minutos', whatsapp: true },
    availability: 'Operando en Costa Rica y México',
    shot: 'inicio',
    shotAlt: 'Recallyah Board: inicio con clientes activos, pendientes por pagar y próximas clases',
  },

  band: {
    title: 'Todo lo que su gimnasio usa cada día, en un solo lugar',
    items: [
      { icon: 'star', label: 'Pro incluido mientras estén en su gimnasio' },
      { icon: 'monitor', label: 'Sin instalación' },
      { icon: 'chat', label: 'Le atiende el equipo de Recallyah' },
      { icon: 'card', label: 'Mensualidades al día' },
      { icon: 'qr', label: 'Un QR por sede' },
      { icon: 'shield', label: 'Permisos para su equipo' },
      { icon: 'flame', label: 'Rachas y recompensas' },
      { icon: 'zap', label: 'Prueba piloto gratis, 14 días' },
    ],
  },

  replace: {
    title: 'Un solo lugar en vez de',
    accent: 'cuatro.',
    sub: 'Recallyah Board reemplaza todo lo que hoy usa para cobrar y entrenar a sus clientes.',
    old: [
      { icon: 'mail', label: 'El correo' },
      { icon: 'clipboard', label: 'La pizarra' },
      { icon: 'file', label: 'El papel' },
      { icon: 'chat', label: 'El WhatsApp' },
    ],
    oldCaption: 'Lo que deja de necesitar',
    newTitle: 'Recallyah Board',
    newText: 'Mensualidades, rutinas y clases en un solo panel, y la app para sus clientes.',
    adapt: {
      title: 'Nos adaptamos a su gimnasio',
      text: 'Cada gimnasio trabaja distinto. Configuramos el panel con sus sedes, sus planes, sus horarios y su forma de cobrar.',
      points: ['Sus planes y precios', 'Sus clases y horarios', 'Sus rutinas y su equipo'],
    },
  },

  trial: {
    big: '14',
    unit: 'días gratis',
    title: '¿Lo quiere ver en su gimnasio?',
    text: 'Escríbanos y lo probamos con sus datos reales, con nuestro acompañamiento.',
    cta: { label: 'Escribirnos por WhatsApp', whatsapp: true },
    note: 'Prueba piloto gratis',
  },

  overview: {
    title: 'Su gimnasio es mucho más que cobrar la mensualidad.',
    accent: 'Su sistema también debería serlo.',
    link: { label: 'Vea cómo funciona el panel', href: '#panel' },
    shot: 'rutina',
    shotAlt: 'Editor de rutinas por carpetas y días en el panel',
    appShot: 'rutina',
    appAlt: 'La rutina Pecho y tríceps en la app de Recallyah, con sus ejercicios, series y descansos',
    floats: [{ icon: 'dumbbell', tone: 'plum', title: 'Rutina asignada', detail: 'Le llega al cliente en la app' }],
    stats: [
      { value: '1', label: 'panel para todas sus sedes, con un selector para ver una o todas' },
      { value: '0', label: 'cuadernos u hojas de cálculo para saber quién pagó' },
      { value: '1', label: 'código QR en recepción para que sus clientes se unan' },
    ],
    modulesTitle: '¿Qué desea administrar con Recallyah?',
    modules: [
      { icon: 'users', label: 'Clientes' },
      { icon: 'card', label: 'Mensualidades' },
      { icon: 'dumbbell', label: 'Rutinas por carpetas y días' },
      { icon: 'list', label: 'Biblioteca de ejercicios (importe la suya)' },
      { icon: 'store', label: 'Varias sedes, cada una con su plan' },
      { icon: 'heart', label: 'Seguimiento InBody' },
      { icon: 'file', label: 'Importar y exportar a Excel' },
      { icon: 'calendar', label: 'Calendario de clases con cupo' },
      { icon: 'qr', label: 'QR para que se unan' },
      { icon: 'inbox', label: 'Solicitudes de ingreso' },
      { icon: 'shield', label: 'Permisos por persona: jefe, gerente y entrenador' },
      { icon: 'star', label: 'Recallyah Pro para sus clientes' },
    ],
    cta: { label: 'Probar 14 días gratis', href: '#contacto' },
  },

  pain: {
    title: 'El gimnasio está lleno, pero',
    accent: 'no sabe quién pagó.',
    quotes: [
      '«Tengo que revisar el cuaderno para saber quién debe la mensualidad.»',
      '«Envío la rutina por WhatsApp y a la semana nadie la sigue.»',
      '«La clase de las 6 se llena y no sé cuántos van a llegar.»',
      '«Mis entrenadores pierden tiempo anotando en vez de atender.»',
    ],
    closing: 'Con Recallyah Board esas respuestas están a la vista,',
    closingAccent: 'sin hojas de cálculo.',
    notes: [
      { icon: 'card', tone: 'plum', title: 'Carlos Jiménez pagó', detail: 'Mensualidad al día · hasta el 15 de noviembre' },
      { icon: 'calendar', tone: 'gold', title: 'CrossFit 17:30', detail: '12 de 18 cupos reservados' },
      { icon: 'check', tone: 'green', title: 'Valeria completó su rutina', detail: 'Día 1 · Pierna' },
    ],
    pill: 'Cobros, rutinas y clases en un solo lugar',
    cta: { label: 'Probar 14 días gratis', href: '#contacto' },
  },

  benefits: {
    title: 'Lo que cambia',
    accent: 'en su gimnasio.',
    items: [
      {
        illustration: 'card',
        title: 'Cada mensualidad, bajo control.',
        text: 'Vea de un vistazo quién está al día, quién vence esta semana y quién se atrasó, en una sede o en todas.',
      },
      {
        illustration: 'calendar',
        title: 'Su personal atiende, no anota.',
        text: 'Los pagos y las rutinas quedan en el panel. Su equipo deja el papel y dedica el tiempo a las personas.',
      },
      {
        illustration: 'phone',
        title: 'Sus clientes vuelven más.',
        text: 'Cada cliente ve su rutina en la app, marca lo que hace y suma su racha. Quien ve su avance, sigue viniendo.',
      },
    ],
  },

  tour: {
    title: 'Conozca',
    accent: 'Recallyah Board, el panel que le sigue el ritmo a su gimnasio',
    sampleTag: 'Datos de ejemplo',
    items: [
      {
        id: 'inicio',
        icon: 'home',
        title: 'Su día de un vistazo.',
        text: 'Al abrir el panel verá sus clientes, quién pagó este mes, los pendientes por pagar con su monto y las próximas clases. Elija «Ver sede» para mirar una sede o todas.',
        shot: 'inicio',
        alt: 'Inicio del panel con pendientes por pagar y próximas clases',
      },
      {
        id: 'miembros',
        icon: 'users',
        title: 'Cada cliente, con su estado.',
        text: 'Pestañas para al día, vencidos, solicitudes y ex clientes. Importe su lista desde Excel: lo que venga incompleto queda «Por revisar», sin perder a nadie. Si usa InBody, vea a quién le toca medirse y cómo va mejorando.',
        shot: 'miembros',
        alt: 'Lista de clientes con el estado de su mensualidad y su rutina',
      },
      {
        id: 'pago',
        icon: 'card',
        title: 'Registrar un pago es un paso.',
        text: 'Marque la mensualidad como pagada, anote el monto y la fecha de vencimiento se corre sola un mes. Para confirmar pide la contraseña del jefe o de un gerente, y queda anotado quién lo registró.',
        shot: 'pago',
        alt: 'Ventana para registrar el pago de una mensualidad con el monto cobrado',
      },
      {
        id: 'rutinas',
        icon: 'dumbbell',
        title: 'Rutinas por carpetas, en minutos.',
        text: 'Cree carpetas con su nombre y sus días, agregue ejercicios de la biblioteca (o importe los suyos desde Excel) y ajuste series, repeticiones y descansos viendo cómo se verá en la app. Asigne la rutina a varios clientes a la vez: cada uno recibe su propia copia.',
        shot: 'rutina',
        alt: 'Editor de rutinas por carpetas con vista previa de la app',
      },
      {
        id: 'clases',
        icon: 'calendar',
        title: 'Clases sin sobrecupo.',
        text: 'Su mes en un calendario: spinning, funcional, pilates, zumba… con instructor y cupos. Puede ligar una rutina a la clase y avisar a la app al publicarla.',
        shot: 'clases',
        alt: 'Calendario de clases con instructores y cupos',
      },
      {
        id: 'migym',
        icon: 'store',
        title: 'Sus sedes y su equipo.',
        text: 'Cada sede tiene su ficha, su plan, su QR para imprimir y su equipo. Sume personal con una contraseña fácil ya generada y elija qué puede hacer cada persona.',
        shot: 'migym',
        alt: 'Sedes del gimnasio con su plan, su código QR y su equipo',
      },
    ],
  },

  segments: {
    title: 'Hecho para su tipo de gimnasio.',
    accent: 'Sea del tamaño que sea.',
    items: [
      { icon: 'store', photo: 'barrio', photoAlt: 'Entrenador acompañando a dos clientes en las bicicletas del gimnasio', title: 'Gimnasios de barrio', text: 'Mensualidades al día y rutinas para todos, sin cuadernos. Si crece, puede sumar otra sede en el mismo panel.' },
      { icon: 'zap', photo: 'crossfit', photoAlt: 'Atleta entrenando con un balón medicinal', title: 'CrossFit y funcional', text: 'Clases con cupo y la rutina del día en el celular de cada atleta.' },
      { icon: 'heart', photo: 'pilates', photoAlt: 'Mujer en postura de yoga sobre un mat', title: 'Pilates, yoga y estudios', text: 'Horarios, instructores y reservas en una sola vista.' },
      { icon: 'user', photo: 'entrenador', photoAlt: 'Entrenador personal revisando el plan de una clienta', title: 'Entrenadores personales', text: 'Sus clientes reciben su plan y usted ve si lo cumplen, con seguimiento InBody.' },
    ],
  },

  steps: {
    title: 'Así de simple.',
    accent: 'Lo dejamos listo por usted.',
    items: [
      { title: 'Lo configuramos', text: 'Usted nos cuenta cómo trabaja su gimnasio. Nosotros cargamos sus clientes, sus planes y sus rutinas.' },
      { title: 'Lo prueba 14 días gratis', text: 'Lo usa con sus datos reales, sin pagar nada y con nuestro acompañamiento.' },
      { title: 'Usted decide', text: 'Si le sirve, seguimos. Si no, no pasa nada.' },
    ],
  },

  faq: {
    title: 'Preguntas',
    accent: 'frecuentes',
    side: '¿Tiene otra consulta?',
    sideCta: { label: 'Escríbanos por WhatsApp', whatsapp: true },
    items: [
      { q: '¿Es difícil de usar?', a: 'No. Está hecho para dueños ocupados: pocas pantallas, letras claras y botones grandes. Además lo dejamos configurado y le explicamos todo por WhatsApp.' },
      { q: '¿Y si mis clientes son mayores?', a: 'No tienen que hacer nada complicado: reciben su rutina en la app y la marcan con un toque. Si alguno prefiere no usarla, usted igual lleva sus pagos desde el panel.' },
      { q: '¿Cuánto cuesta?', a: 'Depende del tamaño de su gimnasio. Los 14 días de prueba no tienen costo y, antes de cobrarle algo, le decimos el precio exacto.' },
      { q: '¿Y si no me sirve?', a: 'No continúa y no paga nada. Sin contratos y sin dar explicaciones.' },
    ],
  },

  contact: {
    title: 'Pruébelo 14 días,',
    accent: 'sin pagar nada.',
    body: 'Escríbanos por WhatsApp y lo dejamos funcionando en su gimnasio.',
    team: 'Le atiende directamente el equipo de Recallyah.',
    channels: {
      whatsapp: 'WhatsApp',
      email: 'Correo',
      instagram: 'Instagram',
      tiktok: 'TikTok',
    },
    form: {
      title: 'Activar mi prueba gratis',
      sub: '14 días sin costo. Le atiende el equipo de Recallyah.',
      gym: 'Nombre del gimnasio',
      gymPh: 'Ej.: Gimnasio Central',
      name: 'Su nombre',
      namePh: 'Ej.: Laura Mora',
      country: 'País',
      countries: ['Costa Rica', 'México'],
      members: 'Cantidad de clientes',
      memberOptions: ['Menos de 50', '50 a 150', '150 a 300', 'Más de 300'],
      submit: 'Enviar por WhatsApp',
      note: 'Se abre WhatsApp con el mensaje listo para enviar.',
      message: ({ name, gym, country, members }) =>
        `Hola, mi nombre es ${name || '…'}, de ${gym}${country ? ` (${country})` : ''}. Tenemos ${members ? members.toLowerCase() : 'varios'} clientes y nos gustaría probar Recallyah Board 14 días gratis.`,
    },
  },

  footer: {
    links: [
      { label: 'Recallyah para personas', to: '/' },
      { label: 'Términos', to: '/board/terminos' },
      { label: 'Privacidad', to: '/board/privacidad' },
      { label: 'Soporte', to: '/soporte' },
    ],
    follow: 'Síganos',
    copyright: '© 2026 Recallyah. Todos los derechos reservados.',
  },
};

export default es;
