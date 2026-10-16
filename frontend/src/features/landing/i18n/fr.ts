import type { LandingCopy } from './types';
import { gymFr } from './gym';

const fr: LandingCopy = {
  nav: {
    ariaSecciones: 'Sections',
    recompensa: 'La récompense',
    comoFunciona: 'Comment ça marche',
    porQueFunciona: 'Pourquoi ça marche',
    preguntas: 'Questions',
    iniciarSesion: 'Se connecter',
    crearCuenta: 'Créer un compte',
  },
  hero: {
    eyebrow: 'Routines · Habitudes · Notes · Calendrier',
    titleLine1: 'Tiens tes engagements,',
    titleLine2: 'un jour à la fois.',
    sub: 'Recallyah rassemble toute ta journée en un seul endroit —et y ajoute une récompense qui te donne envie de revenir demain.',
    ctaPrimary: 'Créer un compte gratuit',
    ctaSecondary: 'Comment ça marche',
    micro: 'Gratuit pour commencer · iOS, Android et web',
    verMasAria: 'Voir plus',
  },
  mascota: {
    ariaLabel: 'La récompense',
    eyebrow: 'La récompense',
    title: 'Surprise : tu repars avec une **mascotte**.',
    body: "Chaque fois que tu tiens ton engagement, un gecko grandit avec toi. Il naît d'un œuf, évolue et gagne des gcoins et des geckcoins. C'est ta constance, devenue un personnage.",
    cta: 'Je veux la mienne',
    bubble: 'Chaque habitude que je tiens me fait grandir. 1600 points et je suis en phase 3 !',
    geckoAlt: "Le gecko de Recallyah, souriant, avec une médaille d'or autour du cou",
  },
  racha: {
    ariaLabel: 'Ta série fait grandir le gecko',
    eyebrow: 'Ta série',
    title: 'Ne romps pas la chaîne.',
    body: 'Chaque habitude ou routine que tu tiens ajoute des **points** : à 800 ton gecko passe en phase 2, à 1600 en phase 3, et à 2700 tu le complètes. La série te garde dans le rythme.',
    diasDeRacha: 'jours de série',
    fasesDeEvolucion: "phases d'évolution",
    cta: 'Commencer ma série',
    diasBadge: 'jours',
    fase: (n) => `Phase ${n}`,
    faseAria: (n) => `Phase ${n}`,
    faseTabsAria: 'Phase du gecko',
    geckoAlt: (fase) => `Ton gecko en phase ${fase}`,
  },
  pillars: {
    title: 'Tout ce qui compte pour toi, au même endroit.',
    sub: "Pas besoin de dix applis ouvertes. Recallyah, c'est ta journée entière, avec le moins de friction possible.",
    ariaLabel: "Ce qu'est Recallyah",
    items: {
      rutinas: {
        title: 'Routines',
        copy: 'Organise ta journée par créneaux —matin, après-midi, soir— et suis ce qui compte vraiment.',
      },
      habitos: {
        title: 'Habitudes',
        copy: 'Coche, enchaîne les séries et suis ta vraie progression. Sans culpabilité, avec constance.',
      },
      notas: {
        title: 'Notes',
        copy: 'Note tes idées à la volée avec un éditeur épuré et des étiquettes pour les retrouver facilement.',
      },
      calendario: {
        title: 'Calendrier',
        copy: "Routines, habitudes et événements en une seule vue. Rien ne t'échappe.",
      },
    },
  },
  hashtags: {
    navLabel: 'Hashtags',
    ariaLabel: 'Organisation avec des hashtags',
    eyebrow: 'À ta façon',
    title: 'Un hashtag et tout trouve sa place.',
    body: 'Utilise des hashtags dans tes routines, habitudes et notes pour regrouper ce qui compte. Crée-les en écrivant et retrouve tout en quelques secondes, sans dossiers ni réglages.',
    placeholder: 'Écris une nouvelle étiquette',
    hint: 'Le premier hashtag donne sa couleur à chaque événement.',
    examples: ['études', 'santé', 'projet', 'idées', 'sport', 'personnel'],
  },
  stores: {
    ariaLabel: 'Télécharger Recallyah',
    appStore: 'App Store',
    googlePlay: 'Google Play',
  },
  why: {
    ariaLabel: 'Pourquoi ça marche',
    title: 'Conçu pour que tu ne lâches pas.',
    sub: "Ce n'est pas une question de volonté. C'est un système qui facilite le retour, chaque jour.",
    items: {
      friccion: {
        title: 'Moins de friction',
        copy: 'Tout en un geste. Tu coches ta journée et tu continues ta vie. Rien à configurer.',
      },
      constancia: {
        title: 'Constance, pas perfection',
        copy: "Les séries récompensent le fait de revenir, pas d'être parfait. Une mauvaise journée n'efface pas ta progression.",
      },
      compania: {
        title: "Tu n'es pas seul",
        copy: 'Ta progression prend forme et t\'accompagne. Tenir tes engagements devient une raison de plus de revenir.',
      },
    },
  },
  steps: {
    ariaLabel: 'Comment fonctionne Recallyah',
    title: 'Voici comment ça marche',
    items: {
      '1': {
        title: 'Note ta routine',
        copy: 'Ajoute habitudes, routines et notes en quelques secondes.',
        alt: "Gecko bleu en train d'écrire dans un carnet",
      },
      '2': {
        title: 'Tiens-la',
        copy: 'Coche ta journée. Chaque série compte.',
        alt: 'Gecko violet qui bombe les muscles',
      },
      '3': {
        title: 'Gagne ta récompense',
        copy: "Monte en phase, gagne des gcoins et des geckcoins, il t'accompagne.",
        alt: "Gecko vert qui célèbre entouré d'étoiles",
      },
    },
  },
  tags: {
    ariaLabel: 'Organise tout avec tes propres hashtags',
    eyebrow: 'Ton propre classement',
    title: 'Tu mets des **#hashtags**. On range.',
    sub: "Écris-les dans n'importe quelle routine, habitude ou note : Recallyah les repère tout seul et donne à chacun sa propre couleur, pour tout retrouver par thème.",
    examples: [
      'routine-matin',
      'sante',
      'travail',
      'lecture',
      'eau',
      'famille',
      'finances',
      'sport',
      'voyage',
      'etudes',
    ],
  },
  mobile: {
    ariaLabel: 'Recallyah sur ton téléphone',
    titlePre: 'Tout vit ',
    titleHighlight: 'sur ton téléphone',
    micro: 'iOS, Android et web · toujours synchronisé',
    body: "Ouvre l'appli, coche ta journée et continue ta vie. Ta progression t'attend sur n'importe quel appareil.",
    phoneAlt: "Recallyah sur un iPhone : écran des habitudes avec une série de 4 jours et la progression du jour",
  },
  faq: {
    ariaLabel: 'Questions fréquentes',
    title: 'Questions fréquentes',
    items: [
      {
        q: 'Recallyah est-il gratuit ?',
        a: "Oui. Tu commences gratuitement avec les routines, les habitudes, les notes et le calendrier. Plus tard, il y aura un forfait Pro avec des extras, mais l'essentiel restera gratuit.",
      },
      {
        q: 'Comment la mascotte grandit-elle ?',
        a: "Chaque routine ou habitude que tu tiens ajoute des points. À 800 ton gecko passe en phase 2, à 1600 en phase 3, et à 2700 tu le complètes. Ce n'est pas une question de jours isolés : il grandit avec ce que tu accomplis vraiment.",
      },
      {
        q: 'Que se passe-t-il si je romps ma série ?',
        a: "Tu ne perds pas ta progression : les points restent acquis. La série (jours consécutifs) redémarre à zéro, mais tu peux la reprendre quand tu veux. Elle est là pour te motiver, pas pour te punir.",
      },
      {
        q: 'Sur quels appareils ça marche ?',
        a: 'Sur iOS, Android et le web, toujours synchronisé. Tu commences sur ton téléphone et tu continues sur ton ordinateur sans rien perdre.',
      },
      {
        q: 'Puis-je choisir mon gecko ?',
        a: 'Il y a trois personnages —Magicien, Ninja et Princesse— que tu débloques au fil de ta progression. Chacun évolue à travers ses trois phases.',
      },
      {
        q: 'Mes données sont-elles en sécurité ?',
        a: "Oui. Tes données circulent chiffrées et on ne les vend jamais. Pour faire fonctionner l'appli, on travaille avec des prestataires qui traitent des données pour nous —comme l'assistant IA, les notifications et l'e-mail—, et on les liste tous dans notre politique de confidentialité. L'assistant IA ne s'active que si tu l'acceptes, et tu peux le désactiver quand tu veux.",
      },
    ],
  },
  closer: {
    ariaLabel: 'Commence avec Recallyah',
    title: 'Quelle habitude vas-tu commencer ?',
    cta: 'Créer un compte gratuit',
    microPre: 'Gratuit pour commencer · Zéro spam · ',
    microLink: 'tu préfères attendre ? rejoins la liste',
    peekAlt: "Gecko jaune qui pointe le bout de son nez, rêvant d'haltères, de sport et de nourriture saine",
  },
  gym: gymFr,
  footer: {
    iniciarSesion: 'Se connecter',
    crearCuenta: 'Créer un compte',
    listaDeEspera: "Liste d'attente",
    terminos: 'Conditions',
    privacidad: 'Confidentialité',
    reembolsos: 'Remboursements',
    soporte: 'Support',
    borrarCuenta: 'Supprimer le compte',
    ariaEnlaces: 'Liens',
    copyright: '© 2026 Recallyah. Tous droits réservés.',
  },
};

export default fr;
