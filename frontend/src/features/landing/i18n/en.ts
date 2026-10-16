import type { LandingCopy } from './types';
import { gymEn } from './gym';

const en: LandingCopy = {
  nav: {
    ariaSecciones: 'Sections',
    recompensa: 'The reward',
    comoFunciona: 'How it works',
    porQueFunciona: 'Why it works',
    preguntas: 'FAQ',
    iniciarSesion: 'Log in',
    crearCuenta: 'Create account',
  },
  hero: {
    eyebrow: 'Routines · Habits · Notes · Calendar',
    titleLine1: 'Follow through on what matters,',
    titleLine2: 'one day at a time.',
    sub: 'Recallyah brings your whole day together in one place —and adds a reward that makes you want to come back tomorrow.',
    ctaPrimary: 'Create free account',
    ctaSecondary: 'How it works',
    micro: 'Free to start · iOS, Android and web',
    verMasAria: 'See more',
  },
  mascota: {
    ariaLabel: 'The reward',
    eyebrow: 'The reward',
    title: 'Surprise: you get a **pet**.',
    body: "Every time you follow through, a gecko grows with you. It hatches from an egg, evolves, and earns gcoins and geckcoins. It's your consistency, turned into a character.",
    cta: 'I want mine',
    bubble: "Every habit I complete makes me grow. 1600 points and I'm at phase 3!",
    geckoAlt: "Recallyah's gecko, smiling with a gold medal around its neck",
  },
  racha: {
    ariaLabel: 'Your streak grows the gecko',
    eyebrow: 'Your streak',
    title: "Don't break the chain.",
    body: "Every habit or routine you complete adds **points**: at 800 your gecko moves to phase 2, at 1600 to phase 3, and at 2700 it's complete. The streak keeps you in rhythm.",
    diasDeRacha: 'streak days',
    fasesDeEvolucion: 'evolution phases',
    cta: 'Start my streak',
    diasBadge: 'days',
    fase: (n) => `Phase ${n}`,
    faseAria: (n) => `Phase ${n}`,
    faseTabsAria: 'Gecko phase',
    geckoAlt: (fase) => `Your gecko in phase ${fase}`,
  },
  pillars: {
    title: 'Everything you need, in one place.',
    sub: 'No ten apps open. Recallyah is your whole day, with as little friction as possible.',
    ariaLabel: 'What Recallyah is',
    items: {
      rutinas: {
        title: 'Routines',
        copy: 'Build your day by blocks —morning, afternoon, night— and stay on top of what really matters.',
      },
      habitos: {
        title: 'Habits',
        copy: 'Check off, build streaks, and see your real progress. No guilt, just consistency.',
      },
      notas: {
        title: 'Notes',
        copy: 'Jot down ideas on the fly with a clean editor and tags to find them later.',
      },
      calendario: {
        title: 'Calendar',
        copy: 'Routines, habits, and events in a single view. Nothing slips through.',
      },
    },
  },
  hashtags: {
    navLabel: 'Hashtags',
    ariaLabel: 'Organize with hashtags',
    eyebrow: 'Your way',
    title: 'One hashtag puts everything in its place.',
    body: 'Use hashtags across routines, habits, and notes to group what matters. Create them as you type and find everything in seconds, with no folders or setup.',
    placeholder: 'Type a new tag',
    hint: 'The first hashtag gives each event its color.',
    examples: ['college', 'health', 'project', 'ideas', 'workout', 'personal'],
  },
  stores: {
    ariaLabel: 'Download Recallyah',
    appStore: 'App Store',
    googlePlay: 'Google Play',
  },
  why: {
    ariaLabel: 'Why it works',
    title: "Built so you don't fail.",
    sub: "It's not willpower. It's a system that makes it easier to come back every day.",
    items: {
      friccion: {
        title: 'Less friction',
        copy: 'Everything in one tap. Check off the day and get on with your life. Nothing to set up.',
      },
      constancia: {
        title: 'Consistency, not perfection',
        copy: "Streaks reward coming back, not being perfect. One bad day doesn't erase your progress.",
      },
      compania: {
        title: "You're not doing it alone",
        copy: 'Your progress takes shape and keeps you company. Following through becomes one more reason to come back.',
      },
    },
  },
  steps: {
    ariaLabel: 'How Recallyah works',
    title: "Here's how it works",
    items: {
      '1': {
        title: 'Write down your routine',
        copy: 'Add habits, routines, and notes in seconds.',
        alt: 'Blue gecko writing in a notebook',
      },
      '2': {
        title: 'Follow through',
        copy: 'Check off the day. Every streak counts.',
        alt: 'Purple gecko flexing its muscles',
      },
      '3': {
        title: 'Earn your reward',
        copy: 'Level up, earn gcoins and geckcoins, and it stays with you.',
        alt: 'Green gecko celebrating among stars',
      },
    },
  },
  tags: {
    ariaLabel: 'Organize everything with your own hashtags',
    eyebrow: 'Your own order',
    title: 'You type **#hashtags**. We organize.',
    sub: "Write them in any routine, habit, or note — Recallyah picks them up on its own and gives each one its own color, so you can find everything by topic.",
    examples: [
      'morning-routine',
      'health',
      'work',
      'reading',
      'water',
      'family',
      'finance',
      'gym',
      'travel',
      'study',
    ],
  },
  mobile: {
    ariaLabel: 'Recallyah on your phone',
    titlePre: 'Everything lives ',
    titleHighlight: 'on your phone',
    micro: 'iOS, Android and web · always in sync',
    body: 'Open the app, check off the day, and get on with your life. Your progress is waiting on any device.',
    phoneAlt: 'Recallyah on an iPhone: habits screen with a 4-day streak and progress for the day',
  },
  faq: {
    ariaLabel: 'Frequently asked questions',
    title: 'Frequently asked questions',
    items: [
      {
        q: 'Is Recallyah free?',
        a: "Yes. You start for free with routines, habits, notes, and calendar. Later on there'll be a Pro plan with extras, but the essentials will always be free.",
      },
      {
        q: 'How does the pet grow?',
        a: "Every routine or habit you complete adds points. At 800 your gecko moves to phase 2, at 1600 to phase 3, and at 2700 it's complete. It's not about individual days: it grows with what you actually accomplish.",
      },
      {
        q: 'What happens if I break my streak?',
        a: "You don't lose your progress: the points stay. The streak (consecutive days) resets, but you can pick it back up whenever you want. It's there to motivate you, not to punish you.",
      },
      {
        q: 'What devices does it work on?',
        a: 'On iOS, Android, and web, always in sync. Start on your phone and pick up on your computer without losing anything.',
      },
      {
        q: 'Can I choose my gecko?',
        a: 'There are three characters —Wizard, Ninja, and Princess— that you unlock as you go. Each one evolves through its own three phases.',
      },
      {
        q: 'Is my data safe?',
        a: "Yes. Your data travels encrypted and we never sell it. To make the app work, we rely on providers who process data on our behalf —like the AI assistant, notifications, and email— and we list all of them in our Privacy Policy. The AI assistant only turns on if you opt in, and you can turn it off whenever you want.",
      },
    ],
  },
  closer: {
    ariaLabel: 'Get started with Recallyah',
    title: 'What habit are you going to start?',
    cta: 'Create free account',
    microPre: 'Free to start · Zero spam · ',
    microLink: 'prefer to wait? join the list',
    peekAlt: 'Yellow gecko peeking out, dreaming of weights, sports, and healthy food',
  },
  gym: gymEn,
  footer: {
    iniciarSesion: 'Log in',
    crearCuenta: 'Create account',
    listaDeEspera: 'Waitlist',
    terminos: 'Terms',
    privacidad: 'Privacy',
    reembolsos: 'Refunds',
    soporte: 'Support',
    borrarCuenta: 'Delete account',
    ariaEnlaces: 'Links',
    copyright: '© 2026 Recallyah. All rights reserved.',
  },
};

export default en;
