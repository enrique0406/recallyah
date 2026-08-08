import type { SupportedLanguage } from "../i18n/config";
import { getWidgetTheme } from "./themes";
import { pendingCopy as pendingCopyFor, THEME_COPY } from "./copy";

// Estado de entrada YA CALCULADO por el llamador (WidgetSync) a partir del
// snapshot + reloj local. Esta función no hace I/O ni lee el snapshot: queda
// pura y fácil de verificar a mano (ver sección de verificación del plan).
export type WidgetState = {
  /** Racha de conexión (días consecutivos con la app abierta). Ver domain/pet.ts connectionStreak. */
  streak: number;
  /** true si alguna vez hubo uso registrado (appDays no vacío) — distingue "rompió la racha hoy" de "nunca abrió la app". */
  everUsedApp: boolean;
  /** Hábitos programados HOY que ya se completaron. Ver domain/metrics.ts todayProgress. */
  doneToday: number;
  /** Hábitos programados HOY, en total. */
  scheduledToday: number;
  /** Hábitos activos en total, sin filtrar por hoy. 0 = nunca creó ninguno (onboarding). */
  habitsTotal: number;
  now: Date;
};

export type ResolvedWidget = { themeId: string; copy: string };

// Implementa las 8 ramas de WIDGETS.md sección 6, con UN ajuste de orden
// respecto a la lista literal: ahí, "después de las 22:00 con el día
// cerrado" (rama 7) queda por debajo de dayComplete/restDay/sinHabitos
// (ramas 3/4/6) — pero esas tres ramas se activan con la MISMA condición
// central ("no queda nada pendiente hoy") que rama 7 más el chequeo de hora,
// así que en un orden estrictamente descendente rama 7 nunca se alcanza
// (siempre gana 3, 4 o 6 antes de llegar a preguntar la hora). La sección 6
// dice "prioridad SUGERIDA", así que acá el chequeo de las 22:00 se evalúa
// ANTES que 3/4/6 (pero sigue detrás de 1/2/5, que si corresponden ganan
// igual): pasadas las 22:00 sin nada pendiente, el widget dice "día cerrado"
// en vez de repetir "completaste el día" / "descanso" / "sin hábitos" a esa
// hora. El catálogo (themes.ts) tiene 24 temas; los que no aparecen acá
// (axo_fuerza, axo_estudio, axo_creacion, gko_atento, gko_trofeo,
// gko_sorpresa, gko_reflexion, rana_ok) quedan reservados para disparadores
// que todavía no existen en la app (logros, retos, sesión de estudio, resumen
// semanal…) — no se inventan condiciones nuevas para activarlos acá.
// `language`: idioma en el que se resuelve el copy (ver copy.ts — tablas
// planas, sin depender de i18next para poder llamarse desde el proceso
// headless de Android también).
export function resolveWidgetTheme(s: WidgetState, language: SupportedLanguage): ResolvedWidget {
  const pending = s.scheduledToday - s.doneToday;
  const minutesLeftToday = 24 * 60 - (s.now.getHours() * 60 + s.now.getMinutes());
  const dayClosedHour = s.now.getHours() >= 22;

  // 1. Racha rota hoy.
  if (s.streak === 0 && s.everUsedApp) {
    return themeCopy("axo_offline", language);
  }

  // 2. Racha en riesgo: quedan <3h del día y hay pendientes.
  if (pending > 0 && minutesLeftToday < 180) {
    return themeCopy("gko_alerta", language);
  }

  // 5 (adelantada). Pendientes, con el conteo real — incluso pasadas las
  // 22:00 la prioridad es avisar lo que falta, no decir "día cerrado". Usa
  // gko_vacio (antes reservado, sin disparador propio) desde que se sacó
  // axo_senal del catálogo (themes.ts) — no es una alerta agresiva como
  // gko_alerta (esa es para racha en riesgo), es solo un recordatorio neutral.
  if (pending > 0) {
    return { themeId: "gko_vacio", copy: pendingCopyFor(pending, language) };
  }

  // 7. Nada pendiente y ya pasaron las 22:00: día cerrado, sin importar si
  // fue por completarlo, por ser descanso o por no tener hábitos todavía.
  // Cae al tema por defecto (rana_asoma) — el tema dedicado gko_noche se
  // sacó del catálogo (sprite gko_dormido con un watermark de Gemini
  // colado en el arte, no se puede shippear).
  if (dayClosedHour) {
    return themeCopy("rana_asoma", language);
  }

  // 3. Día completo. (La skin legendaria equipada es del sistema de tienda,
  //    que todavía no existe para el widget — siempre cae a axo_celebracion.)
  if (s.scheduledToday > 0 && pending === 0) {
    return themeCopy("axo_celebracion", language);
  }

  // 4. Día de descanso: hay hábitos configurados, pero ninguno programado hoy.
  if (s.habitsTotal > 0 && s.scheduledToday === 0) {
    return themeCopy("axo_descanso", language);
  }

  // 6. Nunca creó un hábito (onboarding).
  if (s.habitsTotal === 0) {
    return themeCopy("gko_sindatos", language);
  }

  // 8. Fallback defensivo. Con los campos actuales de WidgetState, las ramas
  // 2/3/4/5/6/7 ya cubren todas las combinaciones posibles de
  // pending/scheduledToday/habitsTotal/hora — esta rama no es alcanzable hoy
  // por ningún estado consistente, y eso está bien: es la red de seguridad
  // para cuando WidgetState gane un campo nuevo y quede un hueco sin cubrir.
  return themeCopy("rana_asoma", language);
}

function themeCopy(id: string, language: SupportedLanguage): ResolvedWidget {
  return { themeId: id, copy: THEME_COPY[id]?.[language] ?? getWidgetTheme(id).copy };
}
