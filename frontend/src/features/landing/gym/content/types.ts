import type { IconName } from '../ui/Icon';
import type { IllustrationName } from '../ui/illustrations';
import type { ShotKey } from '../ui/shots';
import type { PhotoKey } from '../ui/photos';
import type { AppShotKey } from '../../shared/appShots';

// Forma del contenido de /gimnasios. Todo el texto vive en content/<idioma>.ts
// y las secciones solo lo pintan: sumar una función, una pregunta, un tipo de
// gimnasio o un idioma es editar datos, no componentes.

export interface Cta {
  label: string;
  /** Texto corto para pantallas angostas (opcional). */
  short?: string;
  /** Ancla interna (#contacto) o ruta. Los de WhatsApp usan `whatsapp: true`. */
  href?: string;
  whatsapp?: boolean;
}

/** Título en dos tonos: `title` normal + `accent` resaltado. */
export interface Title {
  title: string;
  accent?: string;
}

/** Tono de los íconos de las tarjetitas flotantes. */
export type Tone = 'plum' | 'gold' | 'green' | 'navy';

export interface Note {
  icon: IconName;
  tone: Tone;
  title: string;
  detail: string;
}

export interface GymContent {
  meta: { title: string };
  waQuick: string;
  /** Mensaje de WhatsApp para pedir la demo de 15 minutos. */
  waDemo: string;
  nav: { links: { label: string; href: string }[]; personas: string; cta: Cta };

  hero: Title & {
    /** Sello grande de la prueba gratis. */
    trial: { big: string; small: string };
    kicker: string;
    sub: string;
    primary: Cta;
    secondary: Cta;
    /** Dónde opera hoy (línea bajo los botones). */
    availability: string;
    shot: ShotKey;
    shotAlt: string;
    /** Video de 1 minuto: si hay `src` reemplaza la captura. */
    video?: { src: string; poster?: string };
  };

  band: { title: string; items: { icon: IconName; label: string }[] };

  /** Lo que reemplaza + "nos adaptamos a su gimnasio". */
  replace: Title & {
    sub: string;
    old: { icon: IconName; label: string }[];
    oldCaption: string;
    newTitle: string;
    newText: string;
    adapt: { title: string; text: string; points: string[] };
  };

  /** Franja grande de la prueba gratis. */
  trial: { big: string; unit: string; title: string; text: string; cta: Cta; note: string };

  overview: Title & {
    link: { label: string; href: string };
    shot: ShotKey;
    shotAlt: string;
    /** Captura de la app: lo que el miembro recibe. */
    appShot: AppShotKey;
    appAlt: string;
    floats: Note[];
    stats: { value: string; label: string }[];
    modulesTitle: string;
    modules: { icon: IconName; label: string }[];
    cta: Cta;
  };

  pain: Title & {
    quotes: string[];
    closing: string;
    closingAccent: string;
    notes: Note[];
    pill: string;
    cta: Cta;
  };

  benefits: Title & {
    items: { illustration: IllustrationName; title: string; text: string }[];
  };

  tour: Title & {
    sampleTag: string;
    items: { id: string; icon: IconName; title: string; text: string; shot: ShotKey; alt: string }[];
  };

  segments: Title & {
    items: { icon: IconName; photo: PhotoKey; photoAlt: string; title: string; text: string }[];
  };

  steps: Title & { items: { title: string; text: string }[] };

  faq: Title & {
    side: string;
    sideCta: Cta;
    items: { q: string; a: string }[];
  };

  contact: Title & {
    body: string;
    team: string;
    channels: { whatsapp: string; email: string; instagram: string; tiktok: string };
    form: {
      title: string;
      sub: string;
      gym: string;
      gymPh: string;
      name: string;
      namePh: string;
      country: string;
      countries: string[];
      members: string;
      memberOptions: string[];
      submit: string;
      note: string;
      message: (d: { name: string; gym: string; country: string; members: string }) => string;
    };
  };

  footer: { links: { label: string; to: string }[]; follow: string; copyright: string };
}
