import type { LandingCopy } from './types';
import { gymDe } from './gym';

const de: LandingCopy = {
  nav: {
    ariaSecciones: 'Bereiche',
    recompensa: 'Die Belohnung',
    comoFunciona: "So funktioniert's",
    porQueFunciona: 'Warum es funktioniert',
    preguntas: 'Fragen',
    iniciarSesion: 'Anmelden',
    crearCuenta: 'Konto erstellen',
  },
  hero: {
    eyebrow: 'Routinen · Gewohnheiten · Notizen · Kalender',
    titleLine1: 'Zieh durch, was dir wichtig ist,',
    titleLine2: 'einen Tag nach dem anderen.',
    sub: 'Recallyah bringt deinen ganzen Tag an einen Ort —und fügt eine Belohnung hinzu, die dich morgen wiederkommen lässt.',
    ctaPrimary: 'Kostenloses Konto erstellen',
    ctaSecondary: "So funktioniert's",
    micro: 'Kostenlos starten · iOS, Android und Web',
    verMasAria: 'Mehr sehen',
  },
  mascota: {
    ariaLabel: 'Die Belohnung',
    eyebrow: 'Die Belohnung',
    title: 'Überraschung: Du bekommst ein **Haustier**.',
    body: 'Jedes Mal, wenn du durchziehst, wächst ein Gecko mit dir. Er schlüpft aus einem Ei, entwickelt sich weiter und sammelt Gcoins und Geckcoins. Er ist deine Beständigkeit, verwandelt in einen Charakter.',
    cta: 'Ich will meinen',
    bubble: 'Jede Gewohnheit, die ich schaffe, lässt mich wachsen. 1600 Punkte und ich bin in Phase 3!',
    geckoAlt: 'Der Gecko von Recallyah, lächelnd, mit einer Goldmedaille um den Hals',
  },
  racha: {
    ariaLabel: 'Deine Serie lässt den Gecko wachsen',
    eyebrow: 'Deine Serie',
    title: 'Reiß die Kette nicht ab.',
    body: 'Jede Gewohnheit oder Routine, die du schaffst, bringt **Punkte**: bei 800 kommt dein Gecko in Phase 2, bei 1600 in Phase 3, und bei 2700 ist er vollständig. Die Serie hält dich im Rhythmus.',
    diasDeRacha: 'Tage in Folge',
    fasesDeEvolucion: 'Entwicklungsphasen',
    cta: 'Meine Serie starten',
    diasBadge: 'Tage',
    fase: (n) => `Phase ${n}`,
    faseAria: (n) => `Phase ${n}`,
    faseTabsAria: 'Gecko-Phase',
    geckoAlt: (fase) => `Dein Gecko in Phase ${fase}`,
  },
  pillars: {
    title: 'Alles Wichtige an einem Ort.',
    sub: 'Keine zehn offenen Apps. Recallyah ist dein ganzer Tag, mit so wenig Reibung wie möglich.',
    ariaLabel: 'Was Recallyah ist',
    items: {
      rutinas: {
        title: 'Routinen',
        copy: 'Plane deinen Tag in Blöcken —morgens, mittags, abends— und behalte im Blick, was wirklich zählt.',
      },
      habitos: {
        title: 'Gewohnheiten',
        copy: 'Häkchen setzen, Serien aufbauen und deinen echten Fortschritt sehen. Ohne schlechtes Gewissen, mit Beständigkeit.',
      },
      notas: {
        title: 'Notizen',
        copy: 'Halte Ideen spontan fest mit einem übersichtlichen Editor und Tags, um sie später wiederzufinden.',
      },
      calendario: {
        title: 'Kalender',
        copy: 'Routinen, Gewohnheiten und Termine in einer Ansicht. Nichts entgeht dir.',
      },
    },
  },
  hashtags: {
    navLabel: 'Hashtags',
    ariaLabel: 'Mit Hashtags organisieren',
    eyebrow: 'Auf deine Art',
    title: 'Ein Hashtag und alles ist an seinem Platz.',
    body: 'Nutze Hashtags in Routinen, Gewohnheiten und Notizen, um Wichtiges zu gruppieren. Erstelle sie beim Schreiben und finde alles in Sekunden — ohne Ordner oder Einrichtung.',
    placeholder: 'Neues Tag eingeben',
    hint: 'Der erste Hashtag gibt jedem Ereignis seine Farbe.',
    examples: ['studium', 'gesundheit', 'projekt', 'ideen', 'training', 'persönlich'],
  },
  stores: {
    ariaLabel: 'Recallyah herunterladen',
    appStore: 'App Store',
    googlePlay: 'Google Play',
  },
  why: {
    ariaLabel: 'Warum es funktioniert',
    title: 'Gemacht, damit du nicht scheiterst.',
    sub: 'Es geht nicht um Willenskraft. Es ist ein System, das es leichter macht, jeden Tag zurückzukommen.',
    items: {
      friccion: {
        title: 'Weniger Reibung',
        copy: 'Alles mit einem Tipp. Du hakst den Tag ab und machst weiter mit deinem Leben. Nichts einzurichten.',
      },
      constancia: {
        title: 'Beständigkeit statt Perfektion',
        copy: 'Serien belohnen das Zurückkommen, nicht die Perfektion. Ein schlechter Tag löscht deinen Fortschritt nicht.',
      },
      compania: {
        title: 'Du machst das nicht allein',
        copy: 'Dein Fortschritt nimmt Gestalt an und begleitet dich. Durchziehen wird zu einem weiteren Grund, zurückzukommen.',
      },
    },
  },
  steps: {
    ariaLabel: 'So funktioniert Recallyah',
    title: 'So läuft das ab',
    items: {
      '1': {
        title: 'Trag deine Routine ein',
        copy: 'Erfasse Gewohnheiten, Routinen und Notizen in Sekunden.',
        alt: 'Blauer Gecko schreibt in ein Notizbuch',
      },
      '2': {
        title: 'Zieh sie durch',
        copy: 'Hak den Tag ab. Jede Serie zählt.',
        alt: 'Lila Gecko zeigt seine Muskeln',
      },
      '3': {
        title: 'Verdiene deine Belohnung',
        copy: 'Steig in der Phase auf, sammle Gcoins und Geckcoins, und er begleitet dich.',
        alt: 'Grüner Gecko feiert zwischen Sternen',
      },
    },
  },
  tags: {
    ariaLabel: 'Organisiere alles mit deinen eigenen Hashtags',
    eyebrow: 'Deine eigene Ordnung',
    title: 'Du schreibst **#hashtags**. Wir sortieren.',
    sub: 'Schreib sie in jede Routine, jede Gewohnheit oder Notiz — Recallyah erkennt sie von selbst und gibt jedem seine eigene Farbe, damit du alles nach Thema wiederfindest.',
    examples: [
      'morgenroutine',
      'gesundheit',
      'arbeit',
      'lesen',
      'wasser',
      'familie',
      'finanzen',
      'fitness',
      'reisen',
      'lernen',
    ],
  },
  mobile: {
    ariaLabel: 'Recallyah auf deinem Handy',
    titlePre: 'Alles lebt ',
    titleHighlight: 'auf deinem Handy',
    micro: 'iOS, Android und Web · immer synchron',
    body: 'Öffne die App, hak den Tag ab und mach weiter mit deinem Leben. Dein Fortschritt wartet auf jedem Gerät.',
    phoneAlt: 'Recallyah auf einem iPhone: Gewohnheiten-Bildschirm mit einer 4-Tage-Serie und dem Fortschritt des Tages',
  },
  faq: {
    ariaLabel: 'Häufige Fragen',
    title: 'Häufige Fragen',
    items: [
      {
        q: 'Ist Recallyah kostenlos?',
        a: 'Ja. Du startest kostenlos mit Routinen, Gewohnheiten, Notizen und Kalender. Später wird es einen Pro-Plan mit Extras geben, aber das Wesentliche bleibt kostenlos.',
      },
      {
        q: 'Wie wächst das Haustier?',
        a: 'Jede Routine oder Gewohnheit, die du schaffst, bringt Punkte. Bei 800 kommt dein Gecko in Phase 2, bei 1600 in Phase 3, und bei 2700 ist er vollständig. Es geht nicht um einzelne Tage: Er wächst mit dem, was du wirklich schaffst.',
      },
      {
        q: 'Was passiert, wenn ich meine Serie abbreche?',
        a: 'Du verlierst deinen Fortschritt nicht: Die Punkte bleiben erhalten. Die Serie (aufeinanderfolgende Tage) setzt sich zurück, aber du kannst sie jederzeit wieder aufnehmen. Sie soll dich motivieren, nicht bestrafen.',
      },
      {
        q: 'Auf welchen Geräten funktioniert es?',
        a: 'Auf iOS, Android und Web, immer synchron. Du fängst auf dem Handy an und machst am Computer weiter, ohne etwas zu verlieren.',
      },
      {
        q: 'Kann ich meinen Gecko auswählen?',
        a: 'Es gibt drei Charaktere —Zauberer, Ninja und Prinzessin—, die du mit der Zeit freischaltest. Jeder durchläuft seine eigenen drei Phasen.',
      },
      {
        q: 'Sind meine Daten sicher?',
        a: 'Ja. Deine Daten werden verschlüsselt übertragen und wir verkaufen sie nie. Damit die App funktioniert, arbeiten wir mit Anbietern zusammen, die Daten für uns verarbeiten —wie den KI-Assistenten, die Benachrichtigungen und die E-Mails—, und wir listen sie alle in unserer Datenschutzerklärung auf. Der KI-Assistent wird nur aktiviert, wenn du zustimmst, und du kannst ihn jederzeit wieder ausschalten.',
      },
    ],
  },
  closer: {
    ariaLabel: 'Starte mit Recallyah',
    title: 'Welche Gewohnheit fängst du an?',
    cta: 'Kostenloses Konto erstellen',
    microPre: 'Kostenlos starten · Kein Spam · ',
    microLink: 'lieber warten? Trag dich in die Liste ein',
    peekAlt: 'Gelber Gecko lugt hervor, träumt von Gewichten, Sport und gesundem Essen',
  },
  gym: gymDe,
  footer: {
    iniciarSesion: 'Anmelden',
    crearCuenta: 'Konto erstellen',
    listaDeEspera: 'Warteliste',
    terminos: 'AGB',
    privacidad: 'Datenschutz',
    reembolsos: 'Rückerstattungen',
    soporte: 'Support',
    borrarCuenta: 'Konto löschen',
    ariaEnlaces: 'Links',
    copyright: '© 2026 Recallyah. Alle Rechte vorbehalten.',
  },
};

export default de;
