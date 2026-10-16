import type { LandingCopy } from './types';
import { gymEs } from './gym';

const es: LandingCopy = {
  nav: {
    ariaSecciones: 'Secciones',
    recompensa: 'La recompensa',
    comoFunciona: 'Cómo funciona',
    porQueFunciona: 'Por qué funciona',
    preguntas: 'Preguntas',
    iniciarSesion: 'Iniciar sesión',
    crearCuenta: 'Crear cuenta',
  },
  hero: {
    eyebrow: 'Rutinas · Hábitos · Notas · Calendario',
    titleLine1: 'Cumplí lo que te importa,',
    titleLine2: 'un día a la vez.',
    sub: 'Recallyah junta tu día entero en un solo lugar —y le suma una recompensa que te va a dar ganas de volver mañana.',
    ctaPrimary: 'Crear cuenta gratis',
    ctaSecondary: 'Cómo funciona',
    micro: 'Gratis para empezar · iOS, Android y web',
    verMasAria: 'Ver más',
  },
  mascota: {
    ariaLabel: 'La recompensa',
    eyebrow: 'La recompensa',
    title: 'Sorpresa: te llevás una **mascota**.',
    body: 'Cada vez que cumplís, un gecko crece con vos. Nace de un huevo, evoluciona y gana gcoins y geckcoins. Es tu constancia, hecha personaje.',
    cta: 'Quiero la mía',
    bubble: 'Cada hábito cumplido me hace crecer. ¡1600 puntos y llegué a fase 3!',
    geckoAlt: 'El gecko de Recallyah, sonriente y con una medalla de oro al cuello',
  },
  racha: {
    ariaLabel: 'Tu racha hace crecer al gecko',
    eyebrow: 'Tu racha',
    title: 'No rompas la cadena.',
    body: 'Cada hábito o rutina que cumplís suma **puntos**: a los 800 tu gecko pasa a fase 2, a los 1600 a fase 3, y a 2700 lo completás. La racha te mantiene el ritmo.',
    diasDeRacha: 'días de racha',
    fasesDeEvolucion: 'fases de evolución',
    cta: 'Empezar mi racha',
    diasBadge: 'días',
    fase: (n) => `Fase ${n}`,
    faseAria: (n) => `Fase ${n}`,
    faseTabsAria: 'Fase del gecko',
    geckoAlt: (fase) => `Tu gecko en fase ${fase}`,
  },
  pillars: {
    title: 'Todo lo tuyo, en un solo lugar.',
    sub: 'Sin diez apps abiertas. Recallyah es tu día completo, con la menor fricción posible.',
    ariaLabel: 'Qué es Recallyah',
    items: {
      rutinas: {
        title: 'Rutinas',
        copy: 'Armá tu día por franjas —mañana, tarde, noche— y seguí lo que de verdad importa.',
      },
      habitos: {
        title: 'Hábitos',
        copy: 'Marcá, sumá rachas y mirá tu progreso real. Sin culpa, con constancia.',
      },
      notas: {
        title: 'Notas',
        copy: 'Anotá ideas al vuelo con un editor limpio y etiquetas para encontrarlas después.',
      },
      calendario: {
        title: 'Calendario',
        copy: 'Rutinas, hábitos y eventos en una sola vista. Nada se te escapa.',
      },
    },
  },
  hashtags: {
    navLabel: 'Hashtags',
    ariaLabel: 'Organización con hashtags',
    eyebrow: 'A tu manera',
    title: 'Un hashtag y todo queda en su lugar.',
    body: 'Usá hashtags en tus rutinas, hábitos y notas para agrupar lo que importa. Crealos al escribir y encontrá todo en segundos, sin carpetas ni configuraciones.',
    placeholder: 'Escribí una nueva etiqueta',
    hint: 'El primer hashtag le da su color a cada evento.',
    examples: ['universidad', 'salud', 'proyecto', 'ideas', 'entrenamiento', 'personal'],
  },
  stores: {
    ariaLabel: 'Descargar Recallyah',
    appStore: 'App Store',
    googlePlay: 'Google Play',
  },
  why: {
    ariaLabel: 'Por qué funciona',
    title: 'Hecho para que no falles.',
    sub: 'No es fuerza de voluntad. Es un sistema que hace más fácil volver cada día.',
    items: {
      friccion: {
        title: 'Menos fricción',
        copy: 'Todo a un toque. Marcás el día y seguís con tu vida. Nada que configurar.',
      },
      constancia: {
        title: 'Constancia, no perfección',
        copy: 'Las rachas premian volver, no ser perfecto. Un mal día no borra tu progreso.',
      },
      compania: {
        title: 'No lo hacés solo',
        copy: 'Tu progreso toma forma y te acompaña. Cumplir se vuelve un motivo más para volver.',
      },
    },
  },
  steps: {
    ariaLabel: 'Cómo funciona Recallyah',
    title: 'Así funciona',
    items: {
      '1': {
        title: 'Anotá tu rutina',
        copy: 'Cargá hábitos, rutinas y notas en segundos.',
        alt: 'Gecko azul anotando en una libreta',
      },
      '2': {
        title: 'Cumplila',
        copy: 'Marcá el día. Cada racha cuenta.',
        alt: 'Gecko morado sacando músculos',
      },
      '3': {
        title: 'Ganá tu recompensa',
        copy: 'Sube de fase, gana gcoins y geckcoins, y te acompaña.',
        alt: 'Gecko verde celebrando entre estrellas',
      },
    },
  },
  tags: {
    ariaLabel: 'Organizá todo con tus propios hashtags',
    eyebrow: 'Tu propio orden',
    title: 'Ponés **#hashtags**. Nosotros ordenamos.',
    sub: 'Escribilos en cualquier rutina, hábito o nota: Recallyah los agarra solos y les da su propio color, para que encuentres todo por tema.',
    examples: [
      'rutina-mañana',
      'salud',
      'trabajo',
      'lectura',
      'agua',
      'familia',
      'finanzas',
      'gym',
      'viaje',
      'estudio',
    ],
  },
  mobile: {
    ariaLabel: 'Recallyah en tu teléfono',
    titlePre: 'Todo vive ',
    titleHighlight: 'en tu teléfono',
    micro: 'iOS, Android y web · siempre sincronizado',
    body: 'Abrí la app, marcá el día y seguí con tu vida. Tu progreso te espera en cualquier dispositivo.',
    phoneAlt: 'Recallyah en un iPhone: pantalla de hábitos con racha de 4 días y progreso del día',
  },
  faq: {
    ariaLabel: 'Preguntas frecuentes',
    title: 'Preguntas frecuentes',
    items: [
      {
        q: '¿Recallyah es gratis?',
        a: 'Sí. Empezás gratis con rutinas, hábitos, notas y calendario. Más adelante habrá un plan Pro con extras, pero lo esencial no cuesta nada.',
      },
      {
        q: '¿Cómo crece la mascota?',
        a: 'Cada rutina o hábito que cumplís suma puntos. A los 800 tu gecko pasa a fase 2, a los 1600 a fase 3, y a los 2700 lo completás. No es por días sueltos: crece con lo que cumplís.',
      },
      {
        q: '¿Qué pasa si rompo la racha?',
        a: 'No perdés tu progreso: los puntos quedan. La racha (días seguidos) se reinicia, pero la retomás cuando quieras. Está para motivarte, no para castigarte.',
      },
      {
        q: '¿En qué dispositivos funciona?',
        a: 'En iOS, Android y web, siempre sincronizado. Empezás en el teléfono y seguís en la compu sin perder nada.',
      },
      {
        q: '¿Puedo elegir mi gecko?',
        a: 'Hay tres personajes —Mago, Ninja y Princesa— que vas descubriendo a medida que avanzás. Cada uno evoluciona por sus tres fases.',
      },
      {
        q: '¿Mis datos están seguros?',
        a: 'Sí. Tus datos viajan cifrados y nunca los vendemos. Para que la app funcione trabajamos con proveedores que procesan datos por nosotros —como el asistente de IA, las notificaciones y el correo—, y los listamos todos en nuestra Política de Privacidad. El asistente de IA solo se activa si vos lo aceptás, y podés desactivarlo cuando querás.',
      },
    ],
  },
  closer: {
    ariaLabel: 'Empezá con Recallyah',
    title: '¿Qué hábito vas a empezar?',
    cta: 'Crear cuenta gratis',
    microPre: 'Gratis al empezar · Cero spam · ',
    microLink: '¿preferís esperar? sumate a la lista',
    peekAlt: 'Gecko amarillo asomándose, soñando con pesas, deporte y comida saludable',
  },
  gym: gymEs,
  footer: {
    iniciarSesion: 'Iniciar sesión',
    crearCuenta: 'Crear cuenta',
    listaDeEspera: 'Lista de espera',
    terminos: 'Términos',
    privacidad: 'Privacidad',
    reembolsos: 'Reembolsos',
    soporte: 'Soporte',
    borrarCuenta: 'Borrar cuenta',
    ariaEnlaces: 'Enlaces',
    copyright: '© 2026 Recallyah. Todos los derechos reservados.',
  },
};

export default es;
