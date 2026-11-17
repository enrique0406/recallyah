import type { GymContent } from './types';

// Contenido de /gimnasios en español, con el trato de usted del panel.
// Sin referencias a un país: el producto se ofrece en varios.
// Recallyah Board = rutinas para los clientes del gimnasio, con código QR y
// rachas. 1 mes gratuito, sin tarjeta y sin compromiso.

const es: GymContent = {
  meta: { title: 'Recallyah Board · Rutinas para los clientes de su gimnasio' },
  waQuick: 'Hola, tengo un gimnasio y me gustaría probar Recallyah Board 1 mes gratis.',
  waDemo: 'Hola, tengo un gimnasio y me gustaría agendar una demo de 15 minutos de Recallyah Board.',

  nav: {
    links: [
      { label: 'Beneficios', href: '#beneficios' },
      { label: 'Cómo funciona', href: '#empezar' },
      { label: 'Preguntas', href: '#preguntas' },
      { label: 'Contacto', href: '#contacto' },
    ],
    personas: 'Para personas',
    login: 'Iniciar sesión',
    cta: { label: 'Escribirnos por WhatsApp', short: 'WhatsApp', whatsapp: true },
  },

  hero: {
    trial: { big: '1 mes gratuito', small: 'sin compromiso' },
    title: 'Rutinas para sus clientes.',
    accent: 'Para que se queden.',
    sub: 'Cree las rutinas, imprima un código QR y sus clientes entrenan en la app, con rachas que los hacen volver.',
    primary: { label: 'Probar 1 mes gratis', whatsapp: true },
    login: { hint: '¿Ya tiene su gimnasio con nosotros?', label: 'Iniciar sesión' },
    shot: 'rutina',
    appShot: 'rutina',
    shotAlt: 'La rutina Pecho y tríceps en la app de Recallyah, con sus ejercicios, series y descansos',
  },

  benefits: {
    title: 'Clientes que',
    accent: 'siguen viniendo.',
    items: [
      {
        illustration: 'phone',
        title: 'Su rutina, en el celular.',
        text: 'Sin hojas que se pierden: cada cliente la tiene siempre a mano.',
      },
      {
        illustration: 'calendar',
        title: 'Rachas que los hacen volver.',
        text: 'Quien ve crecer su racha no quiere cortarla.',
      },
      {
        illustration: 'card',
        title: 'Sin compromiso.',
        text: '1 mes gratuito, sin tarjeta. Si no le sirve, se va sin problema.',
      },
    ],
  },

  steps: {
    title: 'Así de simple.',
    accent: 'Tres pasos.',
    items: [
      { title: 'Cree las rutinas', text: 'Las arma en el panel, por carpetas y días.' },
      { title: 'Imprima el código QR', text: 'Lo pega en recepción o en el gimnasio.' },
      { title: 'Sus clientes escanean y entrenan', text: 'Ven su rutina en la app y suman su racha.' },
    ],
  },

  login: {
    title: '¿Ya tiene su gimnasio',
    accent: 'en Recallyah?',
    body: 'Entre a su panel con el correo y la contraseña que le dimos. La primera vez le pedirá elegir una contraseña propia.',
    cta: 'Iniciar sesión',
    points: ['Cree y asigne rutinas', 'Agregue foto o video a cada ejercicio', 'Saque el código QR de su gimnasio'],
    help: '¿No recuerda su contraseña o aún no tiene acceso?',
    helpCta: 'Escríbanos y se la generamos',
    helpWa: 'Hola, necesito ayuda para entrar a Recallyah Board.',
  },

  faq: {
    title: 'Preguntas',
    accent: 'frecuentes',
    side: '¿Tiene otra consulta?',
    sideCta: { label: 'Escríbanos por WhatsApp', whatsapp: true },
    items: [
      { q: '¿Qué pasa después del mes gratuito?', a: 'Antes de que termine le escribimos para contarle cómo seguir. No pedimos tarjeta, así que nada se cobra solo: usted decide.' },
      { q: '¿Y si no me sirve?', a: 'Se va sin problema. Sin contratos y sin compromiso.' },
      { q: '¿Es difícil de usar?', a: 'No. Lo dejamos configurado y le explicamos todo por WhatsApp. Sus clientes solo escanean el código QR.' },
    ],
  },

  contact: {
    title: 'Pruébelo 1 mes,',
    accent: 'sin compromiso.',
    body: 'Escríbanos por WhatsApp y lo dejamos funcionando en su gimnasio.',
    team: 'Le atiende directamente el equipo de Recallyah.',
    channels: {
      whatsapp: 'WhatsApp',
      email: 'Correo',
      instagram: 'Instagram',
      tiktok: 'TikTok',
    },
    form: {
      title: 'Activar mi mes gratuito',
      sub: '1 mes sin costo y sin tarjeta. Le atiende el equipo de Recallyah.',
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
        `Hola, mi nombre es ${name || '…'}, de ${gym}${country ? ` (${country})` : ''}. Tenemos ${members ? members.toLowerCase() : 'varios'} clientes y nos gustaría probar Recallyah Board 1 mes gratis.`,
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
