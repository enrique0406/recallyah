// Catálogo de copys del gecko (i18n in-app) para la WEB. Se mantiene idéntico a
// la copia del móvil (apps/mobile/.../catalog.ts) — lo verifica
// catalog-mobile-sync.test.ts. El push del backend (push-copy.ts, multi-idioma)
// se mantiene a mano y en paralelo.
//
// El motor backend decide la categoría + clave de variante + params; el front
// resuelve el texto contra este catálogo con fallback por personaje:
//   notifications.{characterId}.{cat}.{variant}  →  notifications.default.{cat}.{variant}
//
// La app es solo-español por ahora; cuando exista otro locale se añade un
// segundo mapa y se elige por locale.
//
// REGLA DE LOS NÚMEROS EN EL COPY:
//   · SOLO llevan cifra `weekly` ({done}/{total} de la semana), `habit_counter`
//     ({done}/{target}/{remaining} de un hábito con contador), `evolution` y
//     `skin_teaser` ({points}), y `milestone` (día fijo). Son valores que el feed
//     REVALIDA contra el estado vivo antes de mostrar (ver el revalidador del
//     backend): si ya no cuadran, la notificación no se envía.
//   · `morning`/`streak_saver`/`day_end` NO llevan cifra: {total}/{pending}/{done}/
//     {streak}/{hours} eran un subconjunto filtrado que casi nunca coincidía con
//     lo que el usuario ve en Home, y una cifra que no cuadra rompe más confianza
//     de la que aporta. `{habit}` sí (el nombre del hábito, también revalidado).

export interface CopyEntry {
  title: string;
  body: string;
}

// Estructura: { [characterId]: { [category]: { [variant]: CopyEntry } } }
export type CharacterCatalog = Record<string, Record<string, Record<string, CopyEntry>>>;

export const ES_CATALOG: CharacterCatalog = {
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
      v1: { title: 'Se nos va el día', body: 'Todavía queda algo por cerrar. Cinco minutos y lo dejamos hecho.' },
      v2: { title: 'Última llamada 🌙', body: 'Queda algo pendiente de hoy. ¿Lo cerramos antes de dormir?' },
      v3: { title: 'Antes de dormir', body: 'Te queda algo por marcar hoy. Yo espero despierto.' },
    },
  },
  blue: {
    habit_counter: {
      v1: { title: 'Registro parcial 📊', body: 'Van {done}/{target} en {habit}. {remaining:Falta|Faltan} {remaining}. Lo anoto igual.' },
    },
    day_end: {
      v1: { title: 'Informe nocturno', body: 'Queda algo sin marcar. Los números todavía dan.' },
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
      v1: { title: 'NO AFLOJES', body: 'Queda algo pendiente. Se cierra ahora. Vamos.' },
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
      v1: { title: '¡AÚN HAY DÍA! 🌙', body: '¡Queda algo por hacer y todavía hay tiempo! ¡SÍ SE PUEDE!' },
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
      v1: { title: 'Último cuarto 🏅', body: 'Queda algo pendiente. Se gana al final.' },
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
      v1: { title: 'Aún queda noche', body: 'Queda algo por cerrar. Sin prisa, pero hoy.' },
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
