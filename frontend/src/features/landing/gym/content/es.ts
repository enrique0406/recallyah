import type { GymContent } from './types';

// Contenido de /gimnasios en español, con el trato de usted del panel.
// Sin referencias a un país: el producto se ofrece en varios.

const es: GymContent = {
  meta: { title: 'Recallyah Board · Sistema para gimnasios' },
  waQuick: 'Hola, tengo un gimnasio y me gustaría probar Recallyah Board 7 días gratis.',

  nav: {
    links: [
      { label: 'Funciones', href: '#funciones' },
      { label: 'El panel', href: '#panel' },
      { label: 'Cómo empezar', href: '#empezar' },
      { label: 'Preguntas', href: '#preguntas' },
      { label: 'Contacto', href: '#contacto' },
    ],
    personas: 'Para personas',
    cta: { label: 'Probar 7 días gratis', short: 'Probar gratis', href: '#contacto' },
  },

  hero: {
    trial: { big: '7 días gratis', small: 'para probarlo en su gimnasio' },
    kicker: 'Sistema para gimnasios',
    title: 'Ordene su gimnasio.',
    accent: 'Haga que vuelvan.',
    sub: 'El sistema de mensualidades que se adapta a su gimnasio. Rutinas y clases en un solo lugar; sus clientes las reciben en la app y vuelven por su racha.',
    primary: { label: 'Probar 7 días gratis', href: '#contacto' },
    secondary: { label: 'o escríbanos por WhatsApp', whatsapp: true },
    availability: 'Operando en Costa Rica y México',
    shot: 'inicio',
    shotAlt: 'Recallyah Board: inicio con clientes activos, pendientes por pagar y próximas clases',
  },

  band: {
    title: 'Todo lo que su gimnasio usa cada día, en un solo lugar',
    items: [
      { icon: 'star', label: 'Pro incluido para sus clientes' },
      { icon: 'monitor', label: 'Sin instalación' },
      { icon: 'chat', label: 'Le atiende el equipo de Recallyah' },
      { icon: 'card', label: 'Mensualidades al día' },
      { icon: 'qr', label: 'Un QR por sede' },
      { icon: 'shield', label: 'Permisos para su equipo' },
      { icon: 'flame', label: 'Rachas y recompensas' },
      { icon: 'globe', label: 'Costa Rica y México' },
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
    big: '7',
    unit: 'días gratis',
    title: 'Pruébelo en su gimnasio antes de decidir.',
    text: 'Usamos sus datos reales durante una semana y le acompañamos en cada paso.',
    cta: { label: 'Probar 7 días gratis', href: '#contacto' },
    note: 'Sin costo y sin compromiso',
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
    cta: { label: 'Probar 7 días gratis', href: '#contacto' },
  },

  pain: {
    title: 'El gimnasio está lleno, pero',
    accent: 'no sabe quién pagó.',
    quotes: [
      '«Tengo que revisar el cuaderno para saber quién debe la mensualidad.»',
      '«Envío la rutina por WhatsApp y a la semana nadie la sigue.»',
      '«La clase de las 6 se llena y no sé cuántos van a llegar.»',
    ],
    closing: 'Con Recallyah Board esas respuestas están a la vista,',
    closingAccent: 'sin hojas de cálculo.',
    notes: [
      { icon: 'card', tone: 'plum', title: 'Carlos Jiménez pagó', detail: 'Mensualidad al día · hasta el 15 de noviembre' },
      { icon: 'calendar', tone: 'gold', title: 'CrossFit 17:30', detail: '12 de 18 cupos reservados' },
      { icon: 'check', tone: 'green', title: 'Valeria completó su rutina', detail: 'Día 1 · Pierna' },
    ],
    pill: 'Cobros, rutinas y clases en un solo lugar',
    cta: { label: 'Probar 7 días gratis', href: '#contacto' },
  },

  benefits: {
    title: 'Menos tiempo en el cuaderno.',
    accent: 'Más tiempo en el piso.',
    items: [
      {
        illustration: 'phone',
        title: 'La rutina llega al celular, no a un papel.',
        text: 'Usted arma la rutina por carpetas (Pecho, Pierna, Brazo…) con sus días, series y descansos, y la asigna a uno o a varios clientes. La ven en la app, marcan lo que hacen y suman su racha.',
      },
      {
        illustration: 'card',
        title: 'Ninguna mensualidad se le pasa.',
        text: 'Vea quién está al día, quién vence esta semana y quién se atrasó. Registre el pago con su monto; solo el jefe o un gerente puede confirmarlo.',
      },
      {
        illustration: 'calendar',
        title: 'Ninguna clase se sobrevende.',
        text: 'Configure horarios, instructores y cupos en un calendario, y avise a la app con un toque. Vea quién se apunta y quién no va.',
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
    title: 'Empezar es sencillo.',
    accent: 'Le acompañamos en cada paso.',
    items: [
      { title: 'Escríbanos', text: 'Por WhatsApp activamos su prueba de 7 días, sin costo.' },
      { title: 'Cargamos su gimnasio', text: 'Importamos su lista de clientes desde Excel y le ayudamos con sus sedes, rutinas y clases.' },
      { title: 'Sus clientes se unen', text: 'Escanean el QR de su sede, reciben su rutina y empiezan a sumar racha.' },
    ],
  },

  faq: {
    title: 'Preguntas',
    accent: 'frecuentes',
    side: '¿Tiene otra consulta?',
    sideCta: { label: 'Escríbanos por WhatsApp', whatsapp: true },
    items: [
      { q: '¿Puedo pasar mi lista de clientes actual?', a: 'Sí. Importe su archivo de Excel; si a alguien le falta un dato, queda en «Por revisar» para que lo complete después. No se pierde ninguno.' },
      { q: '¿Y si tengo más de una sede?', a: 'Cada sede tiene su ficha, su plan, su QR y su equipo, todo en el mismo panel. Con «Ver sede» elige mirar una o todas.' },
      { q: '¿Cómo funciona la prueba gratis?', a: 'Tiene 7 días para usar el panel completo con su gimnasio, sin costo y sin compromiso. El equipo de Recallyah le ayuda a configurarlo.' },
      { q: '¿Sus clientes pagan la app?', a: 'No. Mientras estén activos en su gimnasio reciben Recallyah Pro incluido.' },
      { q: '¿Cuánto cuesta?', a: 'Depende de la cantidad de clientes y de sedes. Le enviamos una propuesta en colones o en pesos mexicanos.' },
      { q: '¿En qué países funciona?', a: 'Hoy operamos en Costa Rica y México.' },
    ],
  },

  contact: {
    title: 'Pruebe Recallyah Board',
    accent: '7 días gratis.',
    body: 'Sin compromiso. Le activamos la prueba por WhatsApp.',
    team: 'Le atiende directamente el equipo de Recallyah.',
    channels: {
      whatsapp: 'WhatsApp',
      email: 'Correo',
      instagram: 'Instagram',
      tiktok: 'TikTok',
    },
    form: {
      title: 'Activar mi prueba gratis',
      sub: '7 días sin costo. Le atiende el equipo de Recallyah.',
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
        `Hola, mi nombre es ${name || '…'}, de ${gym}${country ? ` (${country})` : ''}. Tenemos ${members ? members.toLowerCase() : 'varios'} clientes y nos gustaría probar Recallyah Board 7 días gratis.`,
    },
  },

  footer: {
    links: [
      { label: 'Recallyah para personas', to: '/' },
      { label: 'Términos', to: '/legal/terminos' },
      { label: 'Privacidad', to: '/legal/privacidad' },
      { label: 'Soporte', to: '/soporte' },
    ],
    follow: 'Síganos',
    copyright: '© 2026 Recallyah. Todos los derechos reservados.',
  },
};

export default es;
