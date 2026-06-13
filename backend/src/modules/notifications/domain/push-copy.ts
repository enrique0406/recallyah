// Catálogo de copys para el PUSH (espejo del catálogo del frontend). El backend
// necesita el texto resuelto (title/body) para mandarlo en el payload del Web
// Push. Mantener en sync con frontend/src/features/notifications/catalog.ts.
import type { CharacterId, NotificationCategory } from './notification.types';

interface CopyEntry {
  title: string;
  body: string;
}
type CharacterCatalog = Record<string, Record<string, Record<string, CopyEntry>>>;

const ES_CATALOG: CharacterCatalog = {
  default: {
    morning: {
      v1: { title: 'Ya calenté 🦎', body: 'Hoy tenemos {total} hábitos. Yo hago las sentadillas mentales, tú haces el resto.' },
      v2: { title: 'Buenos días, equipo', body: '{total} misiones hoy. Empecemos por la fácil: abrir la app.' },
      v3: { title: 'Día nuevo, racha viva', body: 'Llevamos {streak} días. Hoy no es el día de romperla.' },
      v4: { title: 'Tengo energía de sobra', body: '¿Por cuál empezamos hoy? Yo voto por {habit}.' },
      v5: { title: 'Plan del día listo', body: '{total} hábitos nos separan de un día perfecto. Paso a paso.' },
    },
    streak_saver: {
      v1: { title: 'Nuestra racha de {streak} días 👀', body: 'Nos falta {habit}. Cinco minutos y la salvamos.' },
      v2: { title: 'Falta poquito', body: '{done}/{total} hoy. Uno más y cerramos el día con medalla.' },
      v3: { title: 'No te lo digo por presión...', body: '...pero {streak} días son muchos para perderlos por {habit}.' },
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
      mid: { title: 'Resumen del equipo', body: 'Ganamos {done} de {total}. El martes nos costó, como siempre. ¿Revancha mañana?' },
      low: { title: 'Semana tranquila', body: 'Esta semana descansamos más de la cuenta. Está bien: mañana es lunes, mi día favorito para empezar.' },
    },
    evolution: {
      v1: { title: 'Me siento raro... 👀', body: 'Me faltan {points} pts para evolucionar. Creo que va a pasar algo grande.' },
      v2: { title: 'Casi fase {phase}', body: '{points} puntos. Eso es como un día bueno. ¿Lo hacemos hoy?' },
      v3: { title: 'Tiembla el cascarón', body: 'Estoy a {points} pts de mi siguiente forma. No me dejes así, por favor.' },
    },
    winback: {
      d1: { title: '¿Día ocupado ayer?', body: 'Sin problema, yo aproveché para dormir. Hoy retomamos donde quedamos.' },
      d3: { title: 'Bostezo nivel 3 🥱', body: 'Llevo tres días tomando sol. Está rico, pero te extraño. Un hábito y despierto.' },
      d7: { title: 'Me eché una siesta larga', body: 'Una semana de siesta. Nuevo récord personal. ¿Me despiertas?' },
      d14: { title: 'Última y no te molesto', body: 'Voy a estar aquí cuando vuelvas, fase {phase} y todo. Sin rencores. 🦎' },
    },
    skin_teaser: {
      v1: { title: 'Se acerca un disfraz 👀', body: 'A {days} días de racha del traje de {skin}. Ya me estoy midiendo el sombrero.' },
      v2: { title: '{days} días para {skin}', body: 'No es por presionar, pero me voy a ver INCREÍBLE.' },
    },
    skin_unlock: {
      v1: { title: '¡Skin de {skin} desbloqueado! 🎉', body: 'Me queda perfecto. Tu racha lo hizo posible. Ven a verme.' },
    },
  },
  blue: {
    morning: { v1: { title: 'Informe de las 0800', body: 'Según mis registros, hoy tocan {total} hábitos. Ya afilé el lápiz.' } },
    streak_saver: {
      v1: { title: 'Dato curioso 📊', body: 'Llevamos {streak} días sin fallar. Sería una pena arruinar la estadística por {habit}.' },
      v3: { title: 'Consultando mis notas...', body: 'Los datos dicen que a esta hora ya solemos haber hecho {habit}. Los datos están preocupados.' },
    },
    weekly: { high: { title: 'Resumen: impecable', body: '{done} de {total}. Revisé los números dos veces. Son reales.' } },
  },
  purple: {
    morning: { v1: { title: 'ARRIBA, EQUIPO', body: '{total} hábitos hoy. Yo ya hice mi calentamiento. Dos veces.' } },
    streak_saver: {
      v1: { title: 'UNA MÁS 🔥', body: 'Falta {habit}. Siempre hay una más en el tanque. Siempre.' },
      v3: { title: '¿{streak} días y nos rendimos HOY?', body: 'No en mi guardia. {habit}. Cinco minutos. Vamos.' },
    },
  },
  green: {
    morning: { v1: { title: '¡¡BUENOS DÍAS!! ✨', body: '¡{total} hábitos hoy! ¡Va a ser el MEJOR día!' } },
    streak_saver: {
      v1: { title: '¡La racha! ¡LA RACHA! ⭐', body: '¡{streak} días! ¡Solo falta {habit}! ¡Ya casi veo el confeti!' },
    },
  },
  pink: {
    morning: { v1: { title: 'Día de competencia', body: '{total} hábitos hoy. El rival: el tú de ayer. Nosotros más.' } },
    streak_saver: {
      v1: { title: 'El podio nos espera 🏅', body: '{streak} días y falta {habit}. Los campeones cierran el día.' },
    },
  },
  yellow: {
    morning: { v1: { title: 'Buen día', body: 'Hoy hay {total} hábitos. Sin prisa. Uno a la vez.' } },
    streak_saver: {
      v1: { title: 'Aún hay luz', body: 'Falta {habit}. El día todavía alcanza.' },
      v3: { title: 'Sin presión', body: '{streak} días llegaron paso a paso. Hoy es solo un paso más.' },
    },
  },
};

function interpolate(text: string, params: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = params[k];
    return v === undefined || v === null ? '' : String(v);
  });
}

// Resuelve {title, body} con fallback por personaje (igual que el frontend).
export function resolvePushCopy(
  category: NotificationCategory,
  i18nKey: string,
  params: Record<string, string | number>,
  characterId: CharacterId,
): CopyEntry {
  const variant = i18nKey.split('.').pop() ?? '';
  const entry =
    ES_CATALOG[characterId]?.[category]?.[variant] ??
    ES_CATALOG.default?.[category]?.[variant] ??
    Object.values(ES_CATALOG.default?.[category] ?? {})[0] ??
    { title: 'Recallyah', body: '' };
  return {
    title: interpolate(entry.title, params),
    body: interpolate(entry.body, params),
  };
}
