// Catálogo de copys del push del gecko, por idioma.
//
// Hasta acá esto se generaba desde `frontend/src/features/notifications/catalog.ts`
// (ver `frontend/scripts/generate-push-copy.ts` y el test de sync en ese repo). Esa
// fuente sigue existiendo y sigue sirviendo al feed in-app del WEB (que es
// solo-español por ahora), pero el catálogo que manda el PUSH real (Web Push +
// Expo) pasa a vivir y mantenerse acá, a mano, porque necesita algo que el
// generador del frontend no tenía: un catálogo POR IDIOMA (`User.locale`), no uno
// solo. El test de sync del frontend va a quedar desactualizado a propósito — no
// hay drift real que arreglar, es la fuente la que dejó de aplicar a este archivo.
//
// ES_CATALOG (todas las voces: default + blue/purple/green/pink/yellow) es
// exactamente el que ya había — sin cambios de contenido. Los 4 idiomas nuevos
// traducen SOLO la voz `default`: `resolvePushCopy` ya cae a `default` cuando la
// voz asignada al usuario no tiene esa categoría (ver `lookup`), así que cualquier
// combinación categoría/variante/voz queda cubierta en los 5 idiomas sin tener que
// traducir el tono de cada una de las 5 voces 4 veces.
import {
  normalizeLocale,
  type CharacterId,
  type NotificationCategory,
  type SupportedLocale,
} from './notification.types';

interface CopyEntry {
  title: string;
  body: string;
}
type CharacterCatalog = Record<string, Record<string, Record<string, CopyEntry>>>;

const ES_CATALOG: CharacterCatalog = {
  default: {
    morning: {
      v1: { title: 'Ya calenté 🦎', body: 'Hoy toca avanzar. Yo hago las sentadillas mentales, tú haces el resto.' },
      v2: { title: 'Buenos días, equipo', body: 'Misión del día. Empecemos por la fácil: abrir la app.' },
      v3: { title: 'Día nuevo, racha viva', body: 'Llevamos una buena racha. Hoy no es el día de romperla.' },
      v4: { title: 'Tengo energía de sobra', body: '¿Por cuál empezamos hoy? Yo voto por {habit}.' },
      v5: { title: 'Plan del día listo', body: 'Nos separa un buen ratito de un día perfecto. Paso a paso.' },
    },
    streak_saver: {
      v1: { title: 'Nuestra racha está en juego 👀', body: 'Nos falta {habit}. Cinco minutos y la salvamos.' },
      v2: { title: 'Falta poquito', body: 'Ya casi cerramos el día. Uno más y ganamos la medalla.' },
      v3: { title: 'No te lo digo por presión...', body: '...pero sería una pena perder la racha por {habit}.' },
      v4: { title: 'Aún estamos a tiempo', body: 'El día no termina hasta que tú digas. Falta {habit}.' },
      v5: { title: 'Modo rescate activado 🚨', body: 'Yo guardo la racha hasta medianoche. Tú trae {habit}.' },
    },
    milestone: {
      d3: { title: '¡3 días! 🔥', body: 'Oficialmente esto ya no es casualidad. Es costumbre.' },
      d7: { title: 'Una semana entera 🏅', body: '7 de 7. Me siento más brillante. Literalmente, mira mis escamas.' },
      d14: { title: '14 días seguidos', body: 'Dos semanas. Los científicos dicen que esto ya casi es un hábito. Yo digo que somos imparables.' },
      d30: { title: 'UN MES 🎉', body: '30 días. Cuando te conocí eras una promesa. Ahora somos una racha.' },
      d60: { title: '60 días 💎', body: 'Dos meses. Ya ni recuerdo cómo era la vida sin esto.' },
      d100: { title: 'Club de los 100', body: 'Cien días. Esto merece una medalla. Espera... ¡ya la tenemos!' },
      d365: { title: 'UN AÑO 🏆', body: '365 días contigo. De huevo a leyenda. Gracias por no soltarme.' },
    },
    weekly: {
      high: { title: 'Semana ganada 🏅', body: '{done} de {total} esta semana. Si seguimos así voy a necesitar una vitrina.' },
      mid: { title: 'Resumen del equipo', body: 'Ganamos {done} de {total}. Hubo días más difíciles que otros, como siempre. ¿Vamos por la revancha?' },
      low: { title: 'Semana tranquila', body: 'Esta semana descansamos más de la cuenta. Está bien: mañana es lunes, mi día favorito para empezar.' },
    },
    evolution: {
      v1: { title: 'Me siento raro... 👀', body: 'Me {points:falta|faltan} {points} {points:pt|pts} para evolucionar. Creo que va a pasar algo grande.' },
      v2: { title: 'Casi fase {phase}', body: '{points} {points:punto|puntos}. Eso es como un día bueno. ¿Lo hacemos hoy?' },
      v3: { title: 'Tiembla el cascarón', body: 'Estoy a {points} {points:pt|pts} de mi siguiente forma. No me dejes así, por favor.' },
    },
    winback: {
      d1: { title: '¿Día ocupado ayer?', body: 'Sin problema, yo aproveché para dormir. Hoy retomamos donde quedamos.' },
      d3: { title: 'Bostezo nivel 3 🥱', body: 'Llevo tres días tomando sol. Está rico, pero te extraño. Un hábito y despierto.' },
      d7: { title: 'Me eché una siesta larga', body: 'Una semana de siesta. Nuevo récord personal. ¿Me despiertas?' },
      d14: { title: 'Última y no te molesto', body: 'Voy a estar aquí cuando vuelvas, fase {phase} y todo. Sin rencores. 🦎' },
    },
    skin_teaser: {
      v1: { title: 'Se acerca compañía 👀', body: 'A {points} {points:punto|puntos} de que aparezca {gecko}. Ya le estoy preparando el nido.' },
      v2: { title: '{points} {points:punto|puntos} para {gecko}', body: 'No es por presionar, pero me muero por conocerlo.' },
    },
    skin_unlock: {
      v1: { title: '¡{gecko} se unió al equipo! 🎉', body: 'Ya está en la colección. Tus puntos lo trajeron. Ven a verlo.' },
    },
    habit_counter: {
      v1: { title: 'Nos falta poco', body: 'Te {remaining:falta|faltan} {remaining} de {target} en {habit}. Vamos {done}/{target}.' },
      v2: { title: '{done} de {target} 💪', body: '{habit}: {remaining} {remaining:vez|veces} más y lo cerramos.' },
      v3: { title: 'Yo llevo la cuenta', body: '{remaining:Queda|Quedan} {remaining} {remaining:vez|veces} de {habit}. No me hagas contar solo.' },
    },
    day_end: {
      v1: { title: 'Se nos va el día', body: 'Quedan {hours} {hours:hora|horas}. Todavía se puede cerrar bien el día.' },
      v2: { title: 'Última llamada 🌙', body: 'Todavía queda algo por cerrar hoy. Cinco minutos y terminamos bien.' },
      v3: { title: 'Antes de dormir', body: 'Te queda algo pendiente y {hours} {hours:hora|horas} de día. Yo espero despierto.' },
    },
  },
  blue: {
    habit_counter: {
      v1: { title: 'Registro parcial 📊', body: 'Van {done}/{target} en {habit}. {remaining:Falta|Faltan} {remaining}. Lo anoto igual.' },
    },
    day_end: {
      v1: { title: 'Informe nocturno', body: 'Quedan {hours} {hours:hora|horas}. Los números todavía dan.' },
    },
    morning: {
      v1: { title: 'Informe de las 0800', body: 'Según mis registros, hoy toca avanzar. Ya afilé el lápiz.' },
    },
    streak_saver: {
      v1: { title: 'Dato curioso 📊', body: 'Llevamos una buena racha sin fallar. Sería una pena arruinar la estadística por {habit}.' },
      v3: { title: 'Consultando mis notas...', body: 'Los datos dicen que a esta hora ya solemos haber hecho {habit}. Los datos están preocupados.' },
    },
    milestone: {
      d7: { title: 'Semana 1: completa', body: '7 de 7. Lo subrayé dos veces en la libreta. Yo nunca subrayo dos veces.' },
      d30: { title: 'Registro histórico 📓', body: 'Día 30. Tuve que empezar libreta nueva. Mejor problema imposible.' },
    },
    evolution: {
      v1: { title: 'Anomalía detectada 👀', body: 'Mis escamas brillan distinto. {points:Falta|Faltan} {points} {points:pt|pts}. Lo estoy documentando todo.' },
    },
    winback: {
      d3: { title: 'Tres días sin entradas', body: 'Mi libreta tiene tres páginas en blanco. Se ven raras. ¿Las llenamos?' },
    },
    weekly: {
      high: { title: 'Resumen: impecable', body: '{done} de {total}. Revisé los números dos veces. Son reales.' },
    },
  },
  purple: {
    habit_counter: {
      v1: { title: '{remaining} {remaining:repetición|repeticiones} más', body: '{habit}: {done}/{target}. La última serie es la que cuenta.' },
    },
    day_end: {
      v1: { title: 'NO AFLOJES', body: 'Quedan {hours} {hours:hora|horas}. Vamos.' },
    },
    morning: {
      v1: { title: 'ARRIBA, EQUIPO', body: 'Hoy toca dar todo. Yo ya hice mi calentamiento. Dos veces.' },
    },
    streak_saver: {
      v1: { title: 'UNA MÁS 🔥', body: 'Falta {habit}. Siempre hay una más en el tanque. Siempre.' },
      v3: { title: '¿Y nos rendimos HOY?', body: 'No en mi guardia. {habit}. Cinco minutos. Vamos.' },
    },
    milestone: {
      d7: { title: '7 DÍAS 💪', body: 'Una semana de puro músculo mental. Estoy orgulloso. NO se lo digas a nadie.' },
      d30: { title: '30 DÍAS. TREINTA.', body: 'Esto ya no es motivación. Es disciplina. Y la disciplina no se negocia.' },
    },
    evolution: {
      v1: { title: 'SIENTO EL PODER 👀', body: '{points} {points:pt|pts} y evoluciono. Es como la última repetición: la que cuenta.' },
    },
    winback: {
      d3: { title: 'Descanso activo, ¿verdad?', body: 'Tres días de descanso es recuperación. Cuatro ya es vagancia. Tú decides.' },
    },
    weekly: {
      high: { title: 'SEMANA DOMINADA', body: '{done} de {total}. Así se entrena. Mañana: más.' },
    },
  },
  green: {
    habit_counter: {
      v1: { title: '¡{done} DE {target}! ✨', body: '¡Solo {remaining} más de {habit}! ¡Cuento en voz alta para animarte!' },
    },
    day_end: {
      v1: { title: '¡AÚN HAY DÍA! 🌙', body: '¡Quedan {hours} {hours:hora|horas}! ¡SÍ SE PUEDE!' },
    },
    morning: {
      v1: { title: '¡¡BUENOS DÍAS!! ✨', body: '¡Hoy va a ser el MEJOR día! Bueno, empatado con ayer. ¡Y con mañana!' },
    },
    streak_saver: {
      v1: { title: '¡La racha! ¡LA RACHA! ⭐', body: '¡Solo falta {habit}! ¡Ya casi puedo ver el confeti!' },
      v3: { title: 'Pssst... ✨', body: 'Tengo las estrellas listas para celebrar. Solo necesito que hagas {habit}. ¡Las estrellas esperan!' },
    },
    milestone: {
      d7: { title: '¡¡UNA SEMANA!! 🎉', body: '¡7 DÍAS! ¡Gasté la mitad de mis estrellas celebrando! ¡VALIÓ LA PENA!' },
      d30: { title: '¡UN MES! ¡¡UN MES!! 🎊', body: '¡30 días! ¡Necesito más brazos para aplaudir! ¡¿Se pueden desbloquear brazos?!' },
    },
    evolution: {
      v1: { title: '¡¡ALGO PASA!! ✨👀', body: '¡Brillo más de lo normal! ¡Y eso que brillo MUCHO! ¡{points} {points:pt|pts} y BOOM!' },
    },
    winback: {
      d3: { title: 'Las estrellas preguntan por ti ⭐', body: 'Tres días sin celebrar nada. Las estrellas están aburridas. YO estoy aburrido. ¡Vuelve!' },
    },
    weekly: {
      high: { title: '¡¡SEMANÓN!! 🎉', body: '¡{done} de {total}! ¡Hice un baile por cada uno! ¡Mis piernas están MUERTAS!' },
    },
  },
  pink: {
    habit_counter: {
      v1: { title: 'Marcador: {done}-{target}', body: 'Faltan {remaining} de {habit}. Los campeones no dejan el partido a medias.' },
    },
    day_end: {
      v1: { title: 'Último cuarto 🏅', body: 'Quedan {hours} {hours:hora|horas}. Se gana al final.' },
    },
    morning: {
      v1: { title: 'Día de competencia', body: 'Calendario listo para hoy. El rival de hoy: el tú de ayer. Está fuerte, pero nosotros más.' },
    },
    streak_saver: {
      v1: { title: 'El podio nos espera 🏅', body: 'Nuestra racha está en juego y falta {habit}. Los campeones cierran el día, no lo dejan en empate.' },
      v3: { title: 'Dato de campeonato', body: 'Nadie recuerda al que abandonó la racha. Todos recuerdan al que siguió.' },
    },
    milestone: {
      d7: { title: 'Primera medalla de la semana 🏅', body: '7 de 7. La pongo junto a la mía. Va a necesitar compañía.' },
      d30: { title: 'RÉCORD: 30 días 🏆', body: 'Un mes invicto. Ya pregunté si hacen vitrinas tamaño gecko.' },
    },
    evolution: {
      v1: { title: 'Mejora de categoría 👀', body: '{points} {points:pt|pts} y subo de nivel. Los rivales que tiemblen.' },
    },
    winback: {
      d3: { title: 'El rival aprovecha 👀', body: 'Tres días fuera de la cancha. El tú de la semana pasada va ganando. ¿Lo vamos a permitir?' },
    },
    weekly: {
      high: { title: 'Semana de oro 🥇', body: '{done} de {total}. Si esto fuera liga, ya estaríamos clasificados.' },
    },
  },
  yellow: {
    habit_counter: {
      v1: { title: 'Sin prisa', body: 'Van {done} de {target} en {habit}. {remaining:Queda|Quedan} {remaining}. Una a la vez.' },
    },
    day_end: {
      v1: { title: 'Aún queda noche', body: 'Hay {hours} {hours:hora|horas} por delante. Tranquilo.' },
    },
    morning: {
      v1: { title: 'Buen día', body: 'Hoy hay cosas por hacer. Sin prisa. Uno a la vez.' },
    },
    streak_saver: {
      v1: { title: 'Aún hay luz', body: 'Falta {habit}. El día todavía alcanza.' },
      v3: { title: 'Sin presión', body: 'La racha llegó paso a paso. Hoy es solo un paso más.' },
    },
    milestone: {
      d7: { title: 'Siete días 🍃', body: 'Una semana. Llegó tranquila, como llegan las cosas buenas.' },
      d30: { title: 'Un mes', body: '30 días. No los perseguimos. Solo aparecimos cada día. Eso fue todo.' },
    },
    evolution: {
      v1: { title: 'Algo cambia 👀', body: '{points:Falta|Faltan} {points} {points:pt|pts}. No hay que apurarlo. Pero está cerca.' },
    },
    winback: {
      d3: { title: 'Aquí sigo', body: 'Tres días de pausa. Está bien. Cuando quieras, retomamos.' },
    },
    weekly: {
      high: { title: 'Buena semana', body: '{done} de {total}. Sin escándalo. Solo constancia.' },
    },
  },
};

// Solo voz `default` — el fallback de `lookup()` cubre cualquier voz de skin.
const EN_CATALOG: CharacterCatalog = {
  default: {
    morning: {
      v1: { title: 'Warmed up already 🦎', body: "Time to get moving today. I'll do the mental squats, you do the rest." },
      v2: { title: 'Morning, team', body: "Today's mission. Let's start with the easy one: opening the app." },
      v3: { title: "New day, streak's alive", body: "We're on a good streak. Today's not the day to break it." },
      v4: { title: "I've got energy to spare", body: 'Which one should we start with today? I vote {habit}.' },
      v5: { title: "Today's plan is ready", body: "We're just a little stretch from a perfect day. One step at a time." },
    },
    streak_saver: {
      v1: { title: "Our streak's on the line 👀", body: "We're still missing {habit}. Five minutes and we save it." },
      v2: { title: 'Just a little more', body: "We're almost done for the day. One more and we win the medal." },
      v3: { title: 'Not to pressure you...', body: "...but it'd be a shame to lose the streak over {habit}." },
      v4: { title: "There's still time", body: "The day isn't over till you say so. {habit}'s still pending." },
      v5: { title: 'Rescue mode activated 🚨', body: "I'll hold the streak until midnight. You bring {habit}." },
    },
    milestone: {
      d3: { title: '3 days! 🔥', body: "Officially not a coincidence anymore. It's a habit." },
      d7: { title: 'A full week 🏅', body: '7 for 7. I feel shinier. Literally, look at my scales.' },
      d14: { title: '14 days straight', body: "Two weeks. Scientists say this is basically a habit by now. I say we're unstoppable." },
      d30: { title: 'A WHOLE MONTH 🎉', body: '30 days. When we met you were a promise. Now we’re a streak.' },
      d60: { title: '60 days 💎', body: "Two months. I don't even remember life before this." },
      d100: { title: 'The 100 Club', body: 'One hundred days. This deserves a medal. Wait... we already have one!' },
      d365: { title: 'A WHOLE YEAR 🏆', body: '365 days with you. From egg to legend. Thanks for not letting go.' },
    },
    weekly: {
      high: { title: 'Week won 🏅', body: "{done} of {total} this week. Keep this up and I'll need a display case." },
      mid: { title: 'Team recap', body: 'We got {done} of {total}. Some days were tougher than others, like always. Rematch?' },
      low: { title: 'Quiet week', body: "We rested more than usual this week. That's fine: tomorrow's Monday, my favorite day to start." },
    },
    evolution: {
      v1: { title: 'Feeling weird... 👀', body: 'I need {points} more {points:point|points} to evolve. I think something big is coming.' },
      v2: { title: 'Almost phase {phase}', body: "{points} {points:point|points}. That's like one good day. Should we do it today?" },
      v3: { title: 'The shell is shaking', body: "I'm {points} {points:point|points} away from my next form. Please don't leave me hanging." },
    },
    winback: {
      d1: { title: 'Busy day yesterday?', body: "No worries, I used it to nap. Let's pick up where we left off today." },
      d3: { title: 'Yawn level 3 🥱', body: 'Three days catching sun now. Nice, but I miss you. One habit and I wake up.' },
      d7: { title: 'Took a long nap', body: 'A week-long nap. New personal record. Wake me up?' },
      d14: { title: "Last one, I promise", body: "I'll be here when you get back, phase {phase} and all. No hard feelings. 🦎" },
    },
    skin_teaser: {
      v1: { title: "Company's coming 👀", body: '{points} {points:point|points} until {gecko} shows up. Already getting the nest ready.' },
      v2: { title: '{points} {points:point|points} for {gecko}', body: "Not to pressure you, but I can't wait to meet them." },
    },
    skin_unlock: {
      v1: { title: '{gecko} joined the team! 🎉', body: 'Already in the collection. Your points brought them here. Come take a look.' },
    },
    habit_counter: {
      v1: { title: 'Almost there', body: 'You have {remaining} {remaining:time|times} left of {target} in {habit}. We’re at {done}/{target}.' },
      v2: { title: '{done} of {target} 💪', body: '{habit}: {remaining} more {remaining:time|times} and we close it out.' },
      v3: { title: "I'm keeping count", body: "{remaining} {remaining:time|times} left of {habit}. Don't make me count alone." },
    },
    day_end: {
      v1: { title: "Day's slipping away", body: "{hours} {hours:hour|hours} left. We can still close today out right." },
      v2: { title: 'Last call 🌙', body: "There's still something to wrap up today. Five minutes and we're done." },
      v3: { title: 'Before bed', body: "You've got something pending and {hours} {hours:hour|hours} of daylight left. I'll wait up." },
    },
  },
};

const FR_CATALOG: CharacterCatalog = {
  default: {
    morning: {
      v1: { title: 'Déjà échauffé 🦎', body: "Aujourd'hui on avance. Je fais les squats mentaux, toi tu fais le reste." },
      v2: { title: "Bonjour, l'équipe", body: "Mission du jour. On commence par la plus facile : ouvrir l'appli." },
      v3: { title: 'Nouveau jour, série vivante', body: "On tient une belle série. Aujourd'hui n'est pas le jour pour la casser." },
      v4: { title: "J'ai de l'énergie à revendre", body: 'Par lequel on commence aujourd’hui ? Je vote pour {habit}.' },
      v5: { title: 'Le plan du jour est prêt', body: "Il ne nous reste qu'un petit effort avant une journée parfaite. Étape par étape." },
    },
    streak_saver: {
      v1: { title: 'Notre série est en jeu 👀', body: 'Il nous manque encore {habit}. Cinq minutes et on la sauve.' },
      v2: { title: 'Il ne manque presque rien', body: "On a presque fini la journée. Encore un et on gagne la médaille." },
      v3: { title: 'Je ne dis pas ça pour te mettre la pression...', body: '...mais ce serait dommage de perdre la série à cause de {habit}.' },
      v4: { title: 'On a encore le temps', body: "La journée n'est pas finie tant que tu ne le dis pas. Il manque {habit}." },
      v5: { title: 'Mode sauvetage activé 🚨', body: "Je garde la série jusqu'à minuit. Toi, apporte {habit}." },
    },
    milestone: {
      d3: { title: '3 jours ! 🔥', body: "Officiellement, ce n'est plus un hasard. C'est une habitude." },
      d7: { title: 'Une semaine complète 🏅', body: 'Sept sur sept. Je me sens plus brillant. Littéralement, regarde mes écailles.' },
      d14: { title: "14 jours d'affilée", body: "Deux semaines. Les scientifiques disent que c'est presque une habitude. Moi je dis qu'on est imbattables." },
      d30: { title: 'UN MOIS 🎉', body: "30 jours. Quand on s'est rencontrés, tu étais une promesse. Maintenant on est une série." },
      d60: { title: '60 jours 💎', body: 'Deux mois. Je ne me souviens même plus de la vie avant ça.' },
      d100: { title: 'Le club des 100', body: "Cent jours. Ça mérite une médaille. Attends... on l'a déjà !" },
      d365: { title: 'UNE ANNÉE 🏆', body: "365 jours avec toi. De l'œuf à la légende. Merci de ne pas avoir lâché." },
    },
    weekly: {
      high: { title: 'Semaine gagnée 🏅', body: "{done} sur {total} cette semaine. Si on continue comme ça, il va me falloir une vitrine." },
      mid: { title: "Bilan de l'équipe", body: "On a gagné {done} sur {total}. Certains jours étaient plus durs que d'autres, comme toujours. Revanche ?" },
      low: { title: 'Semaine tranquille', body: "Cette semaine on s'est reposés plus que prévu. Pas grave : demain c'est lundi, mon jour préféré pour recommencer." },
    },
    evolution: {
      v1: { title: 'Je me sens bizarre... 👀', body: 'Il me manque {points} {points:pt|pts} pour évoluer. Je crois qu’il va se passer quelque chose de grand.' },
      v2: { title: 'Presque phase {phase}', body: "{points} {points:point|points}. C'est comme une bonne journée. On le fait aujourd'hui ?" },
      v3: { title: 'La coquille tremble', body: 'Il me manque {points} {points:pt|pts} pour ma prochaine forme. Ne me laisse pas comme ça, s’il te plaît.' },
    },
    winback: {
      d1: { title: 'Journée chargée hier ?', body: "Pas de souci, j'en ai profité pour dormir. Aujourd'hui on reprend où on s'est arrêtés." },
      d3: { title: 'Bâillement niveau 3 🥱', body: 'Ça fait trois jours que je prends le soleil. C’est agréable, mais tu me manques. Une habitude et je me réveille.' },
      d7: { title: "J'ai fait une longue sieste", body: 'Une semaine de sieste. Nouveau record personnel. Tu me réveilles ?' },
      d14: { title: 'La dernière, promis', body: "Je serai là à ton retour, phase {phase} et tout. Sans rancune. 🦎" },
    },
    skin_teaser: {
      v1: { title: 'De la compagnie approche 👀', body: "Encore {points} {points:point|points} avant que {gecko} arrive. Je lui prépare déjà le nid." },
      v2: { title: '{points} {points:point|points} pour {gecko}', body: "Ce n'est pas pour te mettre la pression, mais j'ai hâte de le rencontrer." },
    },
    skin_unlock: {
      v1: { title: "{gecko} a rejoint l'équipe ! 🎉", body: "Déjà dans la collection. Tes points l'ont amené. Viens le voir." },
    },
    habit_counter: {
      v1: { title: 'Il en manque peu', body: 'Il te {remaining:manque|manquent} {remaining} fois sur {target} pour {habit}. On en est à {done}/{target}.' },
      v2: { title: '{done} sur {target} 💪', body: '{habit} : encore {remaining} {remaining:fois|fois} et c’est bouclé.' },
      v3: { title: 'Je tiens les comptes', body: 'Il {remaining:reste|restent} {remaining} {remaining:fois|fois} pour {habit}. Ne me fais pas compter seul.' },
    },
    day_end: {
      v1: { title: 'La journée file', body: 'Il {hours:reste|restent} {hours} {hours:heure|heures}. On peut encore bien finir la journée.' },
      v2: { title: 'Dernier appel 🌙', body: "Il reste encore quelque chose à boucler aujourd'hui. Cinq minutes et c'est réglé." },
      v3: { title: 'Avant de dormir', body: 'Il te reste quelque chose en attente et {hours} {hours:heure|heures} de jour. Je t’attends éveillé.' },
    },
  },
};

const DE_CATALOG: CharacterCatalog = {
  default: {
    morning: {
      v1: { title: 'Schon aufgewärmt 🦎', body: "Heute geht's voran. Ich mach die mentalen Kniebeugen, du machst den Rest." },
      v2: { title: 'Guten Morgen, Team', body: "Mission des Tages. Fangen wir mit der einfachen an: die App öffnen." },
      v3: { title: 'Neuer Tag, Serie lebt', body: 'Wir haben eine gute Serie am Laufen. Heute ist nicht der Tag, sie zu brechen.' },
      v4: { title: 'Ich hab Energie übrig', body: 'Womit fangen wir heute an? Ich stimme für {habit}.' },
      v5: { title: 'Plan für heute steht', body: 'Uns trennt nur noch ein kleines Stück von einem perfekten Tag. Schritt für Schritt.' },
    },
    streak_saver: {
      v1: { title: 'Unsere Serie steht auf dem Spiel 👀', body: 'Uns fehlt noch {habit}. Fünf Minuten und wir retten sie.' },
      v2: { title: 'Fast geschafft', body: 'Der Tag ist fast vorbei. Noch eins und wir holen die Medaille.' },
      v3: { title: 'Ich will keinen Druck machen...', body: '...aber es wäre schade, die Serie wegen {habit} zu verlieren.' },
      v4: { title: 'Es ist noch Zeit', body: 'Der Tag ist erst vorbei, wenn du es sagst. Es fehlt noch {habit}.' },
      v5: { title: 'Rettungsmodus aktiviert 🚨', body: 'Ich halte die Serie bis Mitternacht. Du bringst {habit} mit.' },
    },
    milestone: {
      d3: { title: '3 Tage! 🔥', body: 'Offiziell ist das kein Zufall mehr. Das ist Gewohnheit.' },
      d7: { title: 'Eine ganze Woche 🏅', body: '7 von 7. Ich fühle mich glänzender. Wortwörtlich, schau dir meine Schuppen an.' },
      d14: { title: '14 Tage am Stück', body: 'Zwei Wochen. Wissenschaftler sagen, das ist fast schon eine Gewohnheit. Ich sage, wir sind unaufhaltsam.' },
      d30: { title: 'EIN MONAT 🎉', body: '30 Tage. Als wir uns kennenlernten, warst du ein Versprechen. Jetzt sind wir eine Serie.' },
      d60: { title: '60 Tage 💎', body: 'Zwei Monate. Ich erinnere mich kaum noch an das Leben davor.' },
      d100: { title: 'Der 100er-Club', body: 'Hundert Tage. Das verdient eine Medaille. Moment... die haben wir schon!' },
      d365: { title: 'EIN JAHR 🏆', body: '365 Tage mit dir. Vom Ei zur Legende. Danke, dass du nicht losgelassen hast.' },
    },
    weekly: {
      high: { title: 'Woche gewonnen 🏅', body: '{done} von {total} diese Woche. Wenn das so weitergeht, brauche ich eine Vitrine.' },
      mid: { title: 'Team-Rückblick', body: 'Wir haben {done} von {total} geschafft. Manche Tage waren schwerer als andere, wie immer. Revanche?' },
      low: { title: 'Ruhige Woche', body: 'Diese Woche haben wir uns mehr Pause gegönnt als sonst. Kein Problem: morgen ist Montag, mein liebster Tag zum Neustarten.' },
    },
    evolution: {
      v1: { title: 'Mir ist komisch zumute... 👀', body: 'Mir {points:fehlt|fehlen} noch {points} {points:Punkt|Punkte} zum Entwickeln. Ich glaube, es passiert bald etwas Großes.' },
      v2: { title: 'Fast Phase {phase}', body: "{points} {points:Punkt|Punkte}. Das ist wie ein guter Tag. Machen wir's heute?" },
      v3: { title: 'Die Schale zittert', body: 'Mir fehlen noch {points} {points:Punkt|Punkte} bis zur nächsten Form. Lass mich bitte nicht so hängen.' },
    },
    winback: {
      d1: { title: 'Gestern viel zu tun gehabt?', body: "Kein Problem, ich hab die Zeit zum Schlafen genutzt. Heute machen wir da weiter, wo wir aufgehört haben." },
      d3: { title: 'Gähnen, Level 3 🥱', body: "Ich sonne mich jetzt seit drei Tagen. Schön, aber du fehlst mir. Eine Gewohnheit und ich bin wach." },
      d7: { title: 'Ich hab ein langes Nickerchen gemacht', body: 'Eine Woche Nickerchen. Neuer persönlicher Rekord. Weckst du mich?' },
      d14: { title: 'Letztes Mal, versprochen', body: 'Ich bin hier, wenn du zurückkommst, Phase {phase} und alles. Ohne Groll. 🦎' },
    },
    skin_teaser: {
      v1: { title: 'Besuch kommt 👀', body: 'Noch {points} {points:Punkt|Punkte}, bis {gecko} auftaucht. Ich mache schon das Nest fertig.' },
      v2: { title: '{points} {points:Punkt|Punkte} bis {gecko}', body: "Nicht um Druck zu machen, aber ich kann's kaum erwarten, es kennenzulernen." },
    },
    skin_unlock: {
      v1: { title: '{gecko} ist zum Team gestoßen! 🎉', body: 'Schon in der Sammlung. Deine Punkte haben es hergebracht. Schau’s dir an.' },
    },
    habit_counter: {
      v1: { title: 'Fast geschafft', body: 'Dir {remaining:fehlt|fehlen} noch {remaining} von {target} bei {habit}. Wir stehen bei {done}/{target}.' },
      v2: { title: '{done} von {target} 💪', body: '{habit}: noch {remaining} {remaining:Mal|Mal} und wir schließen es ab.' },
      v3: { title: 'Ich behalte den Überblick', body: 'Es {remaining:fehlt|fehlen} noch {remaining} {remaining:Mal|Mal} bei {habit}. Lass mich nicht allein zählen.' },
    },
    day_end: {
      v1: { title: 'Der Tag geht dahin', body: 'Noch {hours} {hours:Stunde|Stunden} übrig. Der Tag lässt sich noch gut abschließen.' },
      v2: { title: 'Letzter Aufruf 🌙', body: "Heute gibt's noch etwas abzuschließen. Fünf Minuten und wir machen es richtig." },
      v3: { title: 'Vor dem Schlafengehen', body: 'Dir steht noch etwas aus, und es sind noch {hours} {hours:Stunde|Stunden} Tageslicht. Ich warte wach.' },
    },
  },
};

const PT_BR_CATALOG: CharacterCatalog = {
  default: {
    morning: {
      v1: { title: 'Já esquentei 🦎', body: 'Hoje é dia de avançar. Eu faço os agachamentos mentais, você faz o resto.' },
      v2: { title: 'Bom dia, equipe', body: 'Missão do dia. Vamos começar pela fácil: abrir o app.' },
      v3: { title: 'Dia novo, sequência viva', body: 'Estamos numa boa sequência. Hoje não é o dia de quebrar.' },
      v4: { title: 'Tô com energia de sobra', body: 'Por qual a gente começa hoje? Eu voto em {habit}.' },
      v5: { title: 'Plano do dia pronto', body: 'Falta só um pouquinho para um dia perfeito. Passo a passo.' },
    },
    streak_saver: {
      v1: { title: 'Nossa sequência está em jogo 👀', body: 'Ainda falta {habit}. Cinco minutinhos e a gente salva.' },
      v2: { title: 'Falta pouquinho', body: 'Já estamos quase fechando o dia. Mais um e ganhamos a medalha.' },
      v3: { title: 'Não tô falando isso pra pressionar...', body: '...mas seria uma pena perder a sequência por causa de {habit}.' },
      v4: { title: 'Ainda dá tempo', body: 'O dia não acaba até você dizer que acabou. Falta {habit}.' },
      v5: { title: 'Modo resgate ativado 🚨', body: 'Eu seguro a sequência até meia-noite. Você traz {habit}.' },
    },
    milestone: {
      d3: { title: '3 dias! 🔥', body: 'Oficialmente isso já não é coincidência. É hábito.' },
      d7: { title: 'Uma semana inteira 🏅', body: 'Sete de sete. Tô me sentindo mais brilhante. Literalmente, olha minhas escamas.' },
      d14: { title: '14 dias seguidos', body: 'Duas semanas. Os cientistas dizem que isso já é quase um hábito. Eu digo que somos imparáveis.' },
      d30: { title: 'UM MÊS 🎉', body: 'Trinta dias. Quando te conheci, você era uma promessa. Agora somos uma sequência.' },
      d60: { title: '60 dias 💎', body: 'Dois meses. Já nem lembro como era a vida sem isso.' },
      d100: { title: 'Clube dos 100', body: 'Cem dias. Isso merece uma medalha. Espera... já temos uma!' },
      d365: { title: 'UM ANO 🏆', body: 'Trezentos e sessenta e cinco dias com você. Do ovo à lenda. Obrigado por não ter soltado.' },
    },
    weekly: {
      high: { title: 'Semana vencida 🏅', body: '{done} de {total} essa semana. Se continuarmos assim vou precisar de uma vitrine.' },
      mid: { title: 'Resumo da equipe', body: 'Fechamos {done} de {total}. Teve dias mais difíceis que outros, como sempre. Vamos pela revanche?' },
      low: { title: 'Semana tranquila', body: 'Essa semana descansamos mais que o normal. Tudo bem: amanhã é segunda, meu dia favorito pra recomeçar.' },
    },
    evolution: {
      v1: { title: 'Tô me sentindo estranho... 👀', body: 'Me {points:falta|faltam} {points} {points:pt|pts} para evoluir. Acho que algo grande vai acontecer.' },
      v2: { title: 'Quase fase {phase}', body: '{points} {points:ponto|pontos}. Isso é tipo um dia bom. Bora fazer hoje?' },
      v3: { title: 'A casca tá tremendo', body: 'Faltam {points} {points:pt|pts} para minha próxima forma. Não me deixa assim, por favor.' },
    },
    winback: {
      d1: { title: 'Dia corrido ontem?', body: 'Sem problema, eu aproveitei pra dormir. Hoje a gente retoma de onde parou.' },
      d3: { title: 'Bocejo nível 3 🥱', body: 'Já são três dias tomando sol. É gostoso, mas sinto sua falta. Um hábito e eu acordo.' },
      d7: { title: 'Tirei uma soneca longa', body: 'Uma semana de soneca. Novo recorde pessoal. Me acorda?' },
      d14: { title: 'Última e não incomodo mais', body: 'Vou estar aqui quando você voltar, fase {phase} e tudo. Sem ressentimentos. 🦎' },
    },
    skin_teaser: {
      v1: { title: 'Vem companhia por aí 👀', body: 'Faltam {points} {points:ponto|pontos} para {gecko} aparecer. Já tô preparando o ninho.' },
      v2: { title: '{points} {points:ponto|pontos} para {gecko}', body: 'Não é pra pressionar, mas eu tô doido pra conhecer.' },
    },
    skin_unlock: {
      v1: { title: '{gecko} entrou pro time! 🎉', body: 'Já tá na coleção. Seus pontos trouxeram. Vem ver.' },
    },
    habit_counter: {
      v1: { title: 'Falta pouco', body: 'Te {remaining:falta|faltam} {remaining} de {target} em {habit}. Estamos {done}/{target}.' },
      v2: { title: '{done} de {target} 💪', body: '{habit}: mais {remaining} {remaining:vez|vezes} e fechamos.' },
      v3: { title: 'Eu tô contando', body: '{remaining:Falta|Faltam} {remaining} {remaining:vez|vezes} de {habit}. Não me faz contar sozinho.' },
    },
    day_end: {
      v1: { title: 'O dia tá acabando', body: 'Faltam {hours} {hours:hora|horas}. Ainda dá pra fechar bem o dia.' },
      v2: { title: 'Última chamada 🌙', body: 'Ainda tem algo pra fechar hoje. Cinco minutos e terminamos bem.' },
      v3: { title: 'Antes de dormir', body: 'Ainda falta algo pendente e {hours} {hours:hora|horas} de dia. Eu espero acordado.' },
    },
  },
};

const CATALOGS: Record<SupportedLocale, CharacterCatalog> = {
  es: ES_CATALOG,
  en: EN_CATALOG,
  fr: FR_CATALOG,
  de: DE_CATALOG,
  'pt-BR': PT_BR_CATALOG,
};

// Interpola {clave} y elige la forma correcta con {clave:singular|plural}
// (singular cuando el valor numérico es 1). Igual que el frontend.
function interpolate(text: string, params: Record<string, string | number>): string {
  return text.replace(
    /\{(\w+)(?::([^|{}]*)\|([^{}]*))?\}/g,
    (_, k: string, one: string | undefined, many: string | undefined) => {
      const v = params[k];
      if (one !== undefined) return Number(v) === 1 ? one : (many ?? '');
      return v === undefined || v === null ? '' : String(v);
    },
  );
}

// Resuelve {title, body} para el idioma del usuario, con fallback por personaje
// (voz → 'default') y, si el idioma no tiene esa categoría/variante (no debería
// pasar: todas cubren las mismas 36 combinaciones de `default`), un último
// fallback a español antes de un texto genérico.
export function resolvePushCopy(
  category: NotificationCategory,
  i18nKey: string,
  params: Record<string, string | number>,
  characterId: CharacterId,
  locale: string | null | undefined = 'es',
): CopyEntry {
  const variant = i18nKey.split('.').pop() ?? '';
  const catalog = CATALOGS[normalizeLocale(locale)];
  const entry =
    catalog[characterId]?.[category]?.[variant] ??
    catalog.default?.[category]?.[variant] ??
    ES_CATALOG[characterId]?.[category]?.[variant] ??
    ES_CATALOG.default?.[category]?.[variant] ??
    Object.values(ES_CATALOG.default?.[category] ?? {})[0] ??
    { title: 'Recallyah', body: '' };
  return {
    title: interpolate(entry.title, params),
    body: interpolate(entry.body, params),
  };
}
