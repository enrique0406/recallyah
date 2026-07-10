// ⚠️ AUTOGENERADO — NO EDITAR A MANO.
// Fuente de verdad: frontend/src/features/notifications/catalog.ts
// Regenerar:  cd frontend && npm run gen:push-copy
// Un test (frontend push-copy-sync.test.ts) falla si este archivo quedó viejo.
/* eslint-disable */
import type { CharacterId, NotificationCategory } from './notification.types';

interface CopyEntry {
  title: string;
  body: string;
}
type CharacterCatalog = Record<string, Record<string, Record<string, CopyEntry>>>;

const ES_CATALOG: CharacterCatalog = {
  default: {
    morning: {
      v1: { title: 'Ya calenté 🦎', body: 'Hoy tenemos {total} {total:hábito|hábitos}. Yo hago las sentadillas mentales, tú haces el resto.' },
      v2: { title: 'Buenos días, equipo', body: '{total} {total:misión|misiones} hoy. Empecemos por la fácil: abrir la app.' },
      v3: { title: 'Día nuevo, racha viva', body: 'Llevamos {streak} {streak:día|días}. Hoy no es el día de romperla.' },
      v4: { title: 'Tengo energía de sobra', body: '¿Por cuál empezamos hoy? Yo voto por {habit}.' },
      v5: { title: 'Plan del día listo', body: '{total} {total:hábito|hábitos} {total:nos separa|nos separan} de un día perfecto. Paso a paso.' },
    },
    streak_saver: {
      v1: { title: 'Nuestra racha de {streak} {streak:día|días} 👀', body: 'Nos falta {habit}. Cinco minutos y la salvamos.' },
      v2: { title: 'Falta poquito', body: '{done}/{total} hoy. Uno más y cerramos el día con medalla.' },
      v3: { title: 'No te lo digo por presión...', body: '...pero {streak} {streak:día|días} {streak:es mucho|son muchos} para {streak:perderlo|perderlos} por {habit}.' },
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
      v1: { title: 'Se acerca un disfraz 👀', body: 'A {days} {days:día|días} de racha del traje de {skin}. Ya me estoy midiendo el sombrero.' },
      v2: { title: '{days} {days:día|días} para {skin}', body: 'No es por presionar, pero me voy a ver INCREÍBLE.' },
    },
    skin_unlock: {
      v1: { title: '¡Skin de {skin} desbloqueado! 🎉', body: 'Me queda perfecto. Tu racha lo hizo posible. Ven a verme.' },
    },
  },
  blue: {
    morning: {
      v1: { title: 'Informe de las 0800', body: 'Según mis registros, hoy {total:toca|tocan} {total} {total:hábito|hábitos}. Ya afilé el lápiz.' },
    },
    streak_saver: {
      v1: { title: 'Dato curioso 📊', body: 'Llevamos {streak} {streak:día|días} sin fallar. Sería una pena arruinar la estadística por {habit}.' },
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
    morning: {
      v1: { title: 'ARRIBA, EQUIPO', body: '{total} {total:hábito|hábitos} hoy. Yo ya hice mi calentamiento. Dos veces.' },
    },
    streak_saver: {
      v1: { title: 'UNA MÁS 🔥', body: 'Falta {habit}. Siempre hay una más en el tanque. Siempre.' },
      v3: { title: '¿{streak} {streak:día|días} y nos rendimos HOY?', body: 'No en mi guardia. {habit}. Cinco minutos. Vamos.' },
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
    morning: {
      v1: { title: '¡¡BUENOS DÍAS!! ✨', body: '¡{total} {total:hábito|hábitos} hoy! ¡Va a ser el MEJOR día! Bueno, empatado con ayer. ¡Y con mañana!' },
    },
    streak_saver: {
      v1: { title: '¡La racha! ¡LA RACHA! ⭐', body: '¡{streak} {streak:día|días}! ¡Solo falta {habit}! ¡Ya casi puedo ver el confeti!' },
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
    morning: {
      v1: { title: 'Día de competencia', body: '{total} {total:hábito|hábitos} en el calendario. El rival de hoy: el tú de ayer. Está fuerte, pero nosotros más.' },
    },
    streak_saver: {
      v1: { title: 'El podio nos espera 🏅', body: '{streak} {streak:día|días} de racha y falta {habit}. Los campeones cierran el día, no lo dejan en empate.' },
      v3: { title: 'Dato de campeonato', body: 'Nadie recuerda al que abandonó a {streak} {streak:día|días}. Todos recuerdan al que siguió.' },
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
    morning: {
      v1: { title: 'Buen día', body: 'Hoy hay {total} {total:hábito|hábitos}. Sin prisa. Uno a la vez.' },
    },
    streak_saver: {
      v1: { title: 'Aún hay luz', body: 'Falta {habit}. El día todavía alcanza.' },
      v3: { title: 'Sin presión', body: '{streak} {streak:día|días} {streak:llegó solo|llegaron solos}, paso a paso. Hoy es solo un paso más.' },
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
