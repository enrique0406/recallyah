// Forma del texto traducible del landing. Los datos NO textuales (colores, íconos,
// imágenes, keys, números de paso) se quedan en LandingPage.tsx: acá solo vive lo
// que cambia de un idioma a otro. Cada archivo de idioma (es.ts, en.ts, pt.ts,
// fr.ts, de.ts) tiene que implementar exactamente esta forma — si falta una key,
// TypeScript lo marca al compilar.

export interface LandingCopy {
  nav: {
    ariaSecciones: string;
    recompensa: string;
    comoFunciona: string;
    porQueFunciona: string;
    preguntas: string;
    iniciarSesion: string;
    crearCuenta: string;
  };
  hero: {
    eyebrow: string;
    titleLine1: string;
    titleLine2: string;
    sub: string;
    ctaPrimary: string;
    ctaSecondary: string;
    micro: string;
    verMasAria: string;
  };
  mascota: {
    ariaLabel: string;
    eyebrow: string;
    title: string;
    body: string;
    cta: string;
    bubble: string;
    geckoAlt: string;
  };
  racha: {
    ariaLabel: string;
    eyebrow: string;
    title: string;
    body: string;
    diasDeRacha: string;
    fasesDeEvolucion: string;
    cta: string;
    diasBadge: string;
    fase: (n: number) => string;
    faseAria: (n: number) => string;
    faseTabsAria: string;
    geckoAlt: (fase: number) => string;
  };
  pillars: {
    title: string;
    sub: string;
    ariaLabel: string;
    items: Record<'rutinas' | 'habitos' | 'notas' | 'calendario', { title: string; copy: string }>;
  };
  hashtags: {
    navLabel: string;
    ariaLabel: string;
    eyebrow: string;
    title: string;
    body: string;
    placeholder: string;
    hint: string;
    examples: string[];
  };
  stores: {
    ariaLabel: string;
    appStore: string;
    googlePlay: string;
  };
  why: {
    ariaLabel: string;
    title: string;
    sub: string;
    items: Record<'friccion' | 'constancia' | 'compania', { title: string; copy: string }>;
  };
  steps: {
    ariaLabel: string;
    title: string;
    items: Record<'1' | '2' | '3', { title: string; copy: string; alt: string }>;
  };
  tags: {
    ariaLabel: string;
    eyebrow: string;
    title: string;
    sub: string;
    /** Ejemplos que aparecen como chips sueltos en la nube de hashtags. */
    examples: string[];
  };
  mobile: {
    ariaLabel: string;
    titlePre: string;
    titleHighlight: string;
    micro: string;
    body: string;
    phoneAlt: string;
  };
  faq: {
    ariaLabel: string;
    title: string;
    items: { q: string; a: string }[];
  };
  closer: {
    ariaLabel: string;
    title: string;
    cta: string;
    microPre: string;
    microLink: string;
    peekAlt: string;
  };
  /** Bloque B2B para gimnasios (Recallyah Board). */
  gym: GymCopy;
  footer: {
    iniciarSesion: string;
    crearCuenta: string;
    listaDeEspera: string;
    terminos: string;
    privacidad: string;
    reembolsos: string;
    soporte: string;
    borrarCuenta: string;
    ariaEnlaces: string;
    copyright: string;
  };
}

export interface GymCopy {
  navLabel: string;
  heroBanner: string;
  heroBannerCta: string;
  teaser: {
    ariaLabel: string;
    eyebrow: string;
    title: string;
    titleAccent: string;
    body: string;
    cta: string;
    ctaWa: string;
    points: string[];
    shotAlt: string;
  };
  waQuickMessage: string;
  floatAria: string;
}
