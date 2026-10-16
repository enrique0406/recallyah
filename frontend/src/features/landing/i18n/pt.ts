import type { LandingCopy } from './types';
import { gymPt } from './gym';

const pt: LandingCopy = {
  nav: {
    ariaSecciones: 'Seções',
    recompensa: 'A recompensa',
    comoFunciona: 'Como funciona',
    porQueFunciona: 'Por que funciona',
    preguntas: 'Perguntas',
    iniciarSesion: 'Entrar',
    crearCuenta: 'Criar conta',
  },
  hero: {
    eyebrow: 'Rotinas · Hábitos · Notas · Calendário',
    titleLine1: 'Cumpra o que importa pra você,',
    titleLine2: 'um dia de cada vez.',
    sub: 'O Recallyah junta o seu dia inteiro em um só lugar —e adiciona uma recompensa que vai te dar vontade de voltar amanhã.',
    ctaPrimary: 'Criar conta grátis',
    ctaSecondary: 'Como funciona',
    micro: 'Grátis para começar · iOS, Android e web',
    verMasAria: 'Ver mais',
  },
  mascota: {
    ariaLabel: 'A recompensa',
    eyebrow: 'A recompensa',
    title: 'Surpresa: você ganha uma **mascote**.',
    body: 'Toda vez que você cumpre, um gecko cresce com você. Nasce de um ovo, evolui e ganha gcoins e geckcoins. É a sua constância, em forma de personagem.',
    cta: 'Quero a minha',
    bubble: 'Cada hábito que eu cumpro me faz crescer. 1600 pontos e cheguei à fase 3!',
    geckoAlt: 'O gecko do Recallyah, sorridente e com uma medalha de ouro no pescoço',
  },
  racha: {
    ariaLabel: 'Sua sequência faz o gecko crescer',
    eyebrow: 'Sua sequência',
    title: 'Não quebre a corrente.',
    body: 'Cada hábito ou rotina que você cumpre soma **pontos**: aos 800 seu gecko passa para a fase 2, aos 1600 para a fase 3, e aos 2700 você completa. A sequência mantém o seu ritmo.',
    diasDeRacha: 'dias de sequência',
    fasesDeEvolucion: 'fases de evolução',
    cta: 'Começar minha sequência',
    diasBadge: 'dias',
    fase: (n) => `Fase ${n}`,
    faseAria: (n) => `Fase ${n}`,
    faseTabsAria: 'Fase do gecko',
    geckoAlt: (fase) => `Seu gecko na fase ${fase}`,
  },
  pillars: {
    title: 'Tudo o que é seu, em um só lugar.',
    sub: 'Sem dez apps abertos. O Recallyah é o seu dia completo, com o mínimo de fricção possível.',
    ariaLabel: 'O que é o Recallyah',
    items: {
      rutinas: {
        title: 'Rotinas',
        copy: 'Organize o seu dia por períodos —manhã, tarde, noite— e acompanhe o que realmente importa.',
      },
      habitos: {
        title: 'Hábitos',
        copy: 'Marque, construa sequências e veja o seu progresso real. Sem culpa, com constância.',
      },
      notas: {
        title: 'Notas',
        copy: 'Anote ideias na hora com um editor limpo e etiquetas para encontrá-las depois.',
      },
      calendario: {
        title: 'Calendário',
        copy: 'Rotinas, hábitos e eventos em uma só visão. Nada escapa.',
      },
    },
  },
  hashtags: {
    navLabel: 'Hashtags',
    ariaLabel: 'Organização com hashtags',
    eyebrow: 'Do seu jeito',
    title: 'Uma hashtag e tudo fica no lugar.',
    body: 'Use hashtags em rotinas, hábitos e notas para agrupar o que importa. Crie enquanto escreve e encontre tudo em segundos, sem pastas nem configurações.',
    placeholder: 'Digite uma nova etiqueta',
    hint: 'A primeira hashtag dá cor a cada evento.',
    examples: ['faculdade', 'saúde', 'projeto', 'ideias', 'treino', 'pessoal'],
  },
  stores: {
    ariaLabel: 'Baixar o Recallyah',
    appStore: 'App Store',
    googlePlay: 'Google Play',
  },
  why: {
    ariaLabel: 'Por que funciona',
    title: 'Feito para você não falhar.',
    sub: 'Não é força de vontade. É um sistema que torna mais fácil voltar todo dia.',
    items: {
      friccion: {
        title: 'Menos fricção',
        copy: 'Tudo em um toque. Marque o dia e siga com a sua vida. Nada para configurar.',
      },
      constancia: {
        title: 'Constância, não perfeição',
        copy: 'As sequências premiam quem volta, não quem é perfeito. Um dia ruim não apaga o seu progresso.',
      },
      compania: {
        title: 'Você não faz isso sozinho',
        copy: 'Seu progresso ganha forma e caminha com você. Cumprir vira mais um motivo para voltar.',
      },
    },
  },
  steps: {
    ariaLabel: 'Como funciona o Recallyah',
    title: 'É assim que funciona',
    items: {
      '1': {
        title: 'Anote sua rotina',
        copy: 'Cadastre hábitos, rotinas e notas em segundos.',
        alt: 'Gecko azul anotando em um caderno',
      },
      '2': {
        title: 'Cumpra',
        copy: 'Marque o dia. Cada sequência conta.',
        alt: 'Gecko roxo mostrando os músculos',
      },
      '3': {
        title: 'Ganhe sua recompensa',
        copy: 'Suba de fase, ganhe gcoins e geckcoins e ele fica com você.',
        alt: 'Gecko verde comemorando entre estrelas',
      },
    },
  },
  tags: {
    ariaLabel: 'Organize tudo com suas próprias hashtags',
    eyebrow: 'Sua própria ordem',
    title: 'Você põe **#hashtags**. Nós organizamos.',
    sub: 'Escreva-as em qualquer rotina, hábito ou nota: o Recallyah identifica sozinho e dá a cada uma sua própria cor, para você encontrar tudo por tema.',
    examples: [
      'rotina-manha',
      'saude',
      'trabalho',
      'leitura',
      'agua',
      'familia',
      'financas',
      'academia',
      'viagem',
      'estudo',
    ],
  },
  mobile: {
    ariaLabel: 'Recallyah no seu celular',
    titlePre: 'Tudo vive ',
    titleHighlight: 'no seu celular',
    micro: 'iOS, Android e web · sempre sincronizado',
    body: 'Abra o app, marque o dia e siga com a sua vida. Seu progresso te espera em qualquer dispositivo.',
    phoneAlt: 'Recallyah em um iPhone: tela de hábitos com sequência de 4 dias e progresso do dia',
  },
  faq: {
    ariaLabel: 'Perguntas frequentes',
    title: 'Perguntas frequentes',
    items: [
      {
        q: 'O Recallyah é grátis?',
        a: 'Sim. Você começa grátis com rotinas, hábitos, notas e calendário. Mais adiante vai ter um plano Pro com extras, mas o essencial não custa nada.',
      },
      {
        q: 'Como a mascote cresce?',
        a: 'Cada rotina ou hábito que você cumpre soma pontos. Aos 800 seu gecko passa para a fase 2, aos 1600 para a fase 3, e aos 2700 você completa. Não é por dias soltos: ele cresce com o que você realmente cumpre.',
      },
      {
        q: 'O que acontece se eu quebrar a sequência?',
        a: 'Você não perde o seu progresso: os pontos ficam. A sequência (dias seguidos) reinicia, mas você retoma quando quiser. Ela está aí para te motivar, não para te punir.',
      },
      {
        q: 'Em quais dispositivos funciona?',
        a: 'No iOS, Android e web, sempre sincronizado. Você começa no celular e continua no computador sem perder nada.',
      },
      {
        q: 'Posso escolher meu gecko?',
        a: 'Tem três personagens —Mago, Ninja e Princesa— que você vai descobrindo conforme avança. Cada um evolui pelas suas três fases.',
      },
      {
        q: 'Meus dados estão seguros?',
        a: 'Sim. Seus dados trafegam criptografados e nunca os vendemos. Para o app funcionar, trabalhamos com fornecedores que processam dados por nós —como o assistente de IA, as notificações e o e-mail—, e listamos todos eles na nossa Política de Privacidade. O assistente de IA só é ativado se você aceitar, e você pode desativá-lo quando quiser.',
      },
    ],
  },
  closer: {
    ariaLabel: 'Comece com o Recallyah',
    title: 'Qual hábito você vai começar?',
    cta: 'Criar conta grátis',
    microPre: 'Grátis para começar · Zero spam · ',
    microLink: 'prefere esperar? entre na lista',
    peekAlt: 'Gecko amarelo espiando, sonhando com pesos, esporte e comida saudável',
  },
  gym: gymPt,
  footer: {
    iniciarSesion: 'Entrar',
    crearCuenta: 'Criar conta',
    listaDeEspera: 'Lista de espera',
    terminos: 'Termos',
    privacidad: 'Privacidade',
    reembolsos: 'Reembolsos',
    soporte: 'Suporte',
    borrarCuenta: 'Excluir conta',
    ariaEnlaces: 'Links',
    copyright: '© 2026 Recallyah. Todos os direitos reservados.',
  },
};

export default pt;
