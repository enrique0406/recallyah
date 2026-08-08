import * as SecureStore from "expo-secure-store";

import { resolveDeviceLanguage, SUPPORTED_LANGUAGES, type SupportedLanguage } from "../i18n/config";
import { LANGUAGE_STORAGE_KEY } from "../i18n/LanguageProvider";

// Copy de los widgets de pantalla de inicio, en los 5 idiomas soportados por
// la app. Vive SEPARADO de src/i18n/locales/* a propósito: ese sistema usa
// react-i18next, que no está garantizado inicializado en los procesos donde
// corre este código (el task handler headless de Android en particular, ver
// androidWidgetTaskHandler.android.tsx) — estas tablas son datos planos, sin
// dependencia de React ni de i18next, así que se pueden usar desde cualquier
// lado: WidgetSync.tsx (app abierta), androidWidgetContent.ts (headless).
//
// FUERA DE ALCANCE (2026-08-05, decisión explícita): el texto que vive
// DENTRO del bundle de la extensión de iOS misma (el fallback de
// getWidgetThemeOrDefault en themes.ts, usado solo en el placeholder de la
// galería ANTES del primer updateTimeline real, y la etiqueta fija "PRÓXIMO
// EVENTO" de RecallyahEventsWidget.tsx/.android.tsx) sigue en español. Ese
// caso necesitaría sincronizar el idioma elegido hacia el proceso separado
// de la extensión (vía el App Group compartido) — se dejó afuera para no
// sumarle una pieza nueva y frágil a la extensión mientras se sigue
// estabilizando el bug del render en negro (ver PROGRESS.md). Es una ventana
// de pocos segundos (hasta que la app abre una vez y empuja datos reales),
// no el uso normal del widget.

export const THEME_COPY: Record<string, Record<SupportedLanguage, string>> = {
  axo_fuerza: {
    es: "¡Racha de 7 días!",
    en: "7-day streak!",
    fr: "Série de 7 jours !",
    de: "7 Tage Serie!",
    "pt-BR": "Sequência de 7 dias!",
  },
  axo_celebracion: {
    es: "¡Completaste el día!",
    en: "Day complete!",
    fr: "Journée terminée !",
    de: "Tag geschafft!",
    "pt-BR": "Dia completo!",
  },
  axo_descanso: {
    es: "Hoy toca descansar",
    en: "Rest day today",
    fr: "Jour de repos",
    de: "Heute ist Ruhetag",
    "pt-BR": "Hoje é dia de descanso",
  },
  axo_estudio: {
    es: "Sesión de estudio",
    en: "Study session",
    fr: "Session d'étude",
    de: "Lernsession",
    "pt-BR": "Sessão de estudo",
  },
  axo_creacion: {
    es: "Tu hábito creativo",
    en: "Your creative habit",
    fr: "Ton habitude créative",
    de: "Deine kreative Gewohnheit",
    "pt-BR": "Seu hábito criativo",
  },
  axo_offline: {
    es: "Perdiste la racha",
    en: "Streak lost",
    fr: "Série perdue",
    de: "Serie verloren",
    "pt-BR": "Sequência perdida",
  },
  gko_atento: {
    es: "Seguí anotando",
    en: "Keep logging",
    fr: "Continue à noter",
    de: "Bleib dran",
    "pt-BR": "Continue registrando",
  },
  gko_trofeo: {
    es: "¡Logro desbloqueado!",
    en: "Achievement unlocked!",
    fr: "Succès débloqué !",
    de: "Erfolg freigeschaltet!",
    "pt-BR": "Conquista desbloqueada!",
  },
  gko_sorpresa: {
    es: "¡Alguien te retó!",
    en: "Someone challenged you!",
    fr: "Quelqu'un t'a défié !",
    de: "Jemand hat dich herausgefordert!",
    "pt-BR": "Alguém te desafiou!",
  },
  gko_alerta: {
    es: "Tu racha corre riesgo",
    en: "Your streak's at risk",
    fr: "Ta série est en danger",
    de: "Deine Serie ist in Gefahr",
    "pt-BR": "Sua sequência corre risco",
  },
  gko_reflexion: {
    es: "Repasá tu semana",
    en: "Review your week",
    fr: "Revois ta semaine",
    de: "Sieh dir deine Woche an",
    "pt-BR": "Revise sua semana",
  },
  gko_vacio: {
    es: "No registraste nada",
    en: "Nothing logged yet",
    fr: "Rien noté aujourd'hui",
    de: "Heute nichts erfasst",
    "pt-BR": "Nada registrado hoje",
  },
  gko_sindatos: {
    es: "Todavía sin hábitos",
    en: "No habits yet",
    fr: "Pas encore d'habitude",
    de: "Noch keine Gewohnheiten",
    "pt-BR": "Ainda sem hábitos",
  },
  gko_noche: {
    es: "Día cerrado",
    en: "Day closed",
    fr: "Journée close",
    de: "Tag beendet",
    "pt-BR": "Dia encerrado",
  },
  leg_lava: {
    es: "¡Racha ardiendo!",
    en: "Streak on fire!",
    fr: "Série en feu !",
    de: "Serie in Flammen!",
    "pt-BR": "Sequência em chamas!",
  },
  leg_galaxia: {
    es: "Racha estelar",
    en: "Stellar streak",
    fr: "Série stellaire",
    de: "Stellare Serie",
    "pt-BR": "Sequência estelar",
  },
  leg_cyber: {
    es: "Modo turbo activo",
    en: "Turbo mode on",
    fr: "Mode turbo activé",
    de: "Turbo-Modus an",
    "pt-BR": "Modo turbo ativado",
  },
  leg_madera: {
    es: "Raíces firmes",
    en: "Strong roots",
    fr: "Racines solides",
    de: "Feste Wurzeln",
    "pt-BR": "Raízes firmes",
  },
  leg_marmol: {
    es: "Hábito esculpido",
    en: "Habit sculpted",
    fr: "Habitude sculptée",
    de: "Gewohnheit gemeißelt",
    "pt-BR": "Hábito esculpido",
  },
  leg_tinta: {
    es: "Trazo perfecto",
    en: "Perfect stroke",
    fr: "Trait parfait",
    de: "Perfekter Strich",
    "pt-BR": "Traço perfeito",
  },
  leg_espectro: {
    es: "Racha fantasma",
    en: "Ghost streak",
    fr: "Série fantôme",
    de: "Geister-Serie",
    "pt-BR": "Sequência fantasma",
  },
  leg_boceto: {
    es: "Apenas empezás",
    en: "Just getting started",
    fr: "Tu débutes à peine",
    de: "Gerade erst gestartet",
    "pt-BR": "Você está começando",
  },
  leg_cristal: {
    es: "Racha de cristal",
    en: "Crystal streak",
    fr: "Série de cristal",
    de: "Kristall-Serie",
    "pt-BR": "Sequência de cristal",
  },
  rana_ok: {
    es: "¡Hábito completado!",
    en: "Habit completed!",
    fr: "Habitude terminée !",
    de: "Gewohnheit erledigt!",
    "pt-BR": "Hábito concluído!",
  },
  rana_asoma: {
    es: "¿Qué toca hoy?",
    en: "What's up today?",
    fr: "Quoi de neuf aujourd'hui ?",
    de: "Was steht heute an?",
    "pt-BR": "O que rola hoje?",
  },
};

// "Te falta 1 hábito" / "Te faltan N hábitos" — pluralización propia por
// idioma (no reusa i18next: ver nota de arriba sobre por qué este archivo no
// depende de react-i18next).
const PENDING_COPY: Record<SupportedLanguage, (n: number) => string> = {
  es: (n) => (n === 1 ? "Te falta 1 hábito" : `Te faltan ${n} hábitos`),
  en: (n) => (n === 1 ? "1 habit left" : `${n} habits left`),
  fr: (n) => (n === 1 ? "1 habitude restante" : `${n} habitudes restantes`),
  de: (n) => (n === 1 ? "Noch 1 Gewohnheit" : `Noch ${n} Gewohnheiten`),
  "pt-BR": (n) => (n === 1 ? "Falta 1 hábito" : `Faltam ${n} hábitos`),
};

export function pendingCopy(pending: number, language: SupportedLanguage): string {
  return (PENDING_COPY[language] ?? PENDING_COPY.es)(pending);
}

export const EVENTS_COPY = {
  sinEventos: {
    es: "Sin eventos hoy",
    en: "No events today",
    fr: "Aucun événement aujourd'hui",
    de: "Heute keine Termine",
    "pt-BR": "Nenhum evento hoje",
  },
} satisfies Record<string, Record<SupportedLanguage, string>>;

// "Hoy" del encabezado del widget "Eventos de hoy" (resolveTodayEventsWidget.ts):
// "Hoy · jueves 6". El nombre del día sale de Intl.DateTimeFormat (nativo, sin
// tabla propia); esta sola palabra sí necesita tabla porque no tiene
// equivalente en Intl.
export const TODAY_LABEL: Record<SupportedLanguage, string> = {
  es: "Hoy",
  en: "Today",
  fr: "Aujourd'hui",
  de: "Heute",
  "pt-BR": "Hoje",
};

// "¡Nuevo récord!" del widget "Racha" (resolveStreakWidget.ts / isRecord):
// cuando la racha actual iguala o supera la mejor histórica, reemplaza al
// "Mejor racha: N · te faltan M" normal.
export const STREAK_RECORD_LABEL: Record<SupportedLanguage, string> = {
  es: "¡Nuevo récord!",
  en: "New record!",
  fr: "Nouveau record !",
  de: "Neuer Rekord!",
  "pt-BR": "Novo recorde!",
};

// "Mejor racha: {best} · te faltan {n}" del widget "Racha", cuando NO es
// récord — pluralización propia, mismo motivo que pendingCopy de arriba.
const STREAK_REMAINING: Record<SupportedLanguage, (best: number, remaining: number) => string> = {
  es: (b, n) => `Mejor racha: ${b} · te falta${n === 1 ? "" : "n"} ${n}`,
  en: (b, n) => `Best streak: ${b} · ${n} to go`,
  fr: (b, n) => `Meilleure série : ${b} · ${n} restant${n === 1 ? "" : "s"}`,
  de: (b, n) => `Beste Serie: ${b} · noch ${n}`,
  "pt-BR": (b, n) => `Melhor sequência: ${b} · falta${n === 1 ? "" : "m"} ${n}`,
};

export function streakRemainingCopy(best: number, remaining: number, language: SupportedLanguage): string {
  return (STREAK_REMAINING[language] ?? STREAK_REMAINING.es)(best, remaining);
}

// "eventos hoy" del panel lateral del widget "Calendario del mes".
export const EVENTS_TODAY_LABEL: Record<SupportedLanguage, string> = {
  es: "eventos hoy",
  en: "events today",
  fr: "événements aujourd'hui",
  de: "Termine heute",
  "pt-BR": "eventos hoje",
};

// Unidad "días" del número grande del widget "Racha" ("12 días").
export const DAYS_UNIT_LABEL: Record<SupportedLanguage, string> = {
  es: "días",
  en: "days",
  fr: "jours",
  de: "Tage",
  "pt-BR": "dias",
};

// Estado vacío del widget "Mapa del hábito" (resolveHabitMapWidget.ts) cuando
// el usuario todavía no creó ningún hábito — mismo criterio que gko_sindatos
// en themes.ts, copy propia porque este widget no usa el catálogo de temas.
export const HABIT_MAP_EMPTY_LABEL: Record<SupportedLanguage, string> = {
  es: "Todavía sin hábitos",
  en: "No habits yet",
  fr: "Pas encore d'habitude",
  de: "Noch keine Gewohnheiten",
  "pt-BR": "Ainda sem hábitos",
};

// Fallback de "sin sesión / sin red" en resolveAndroidWidgetContent /
// resolveAndroidEventsContent (androidWidgetContent.ts) — invita a abrir la
// app en vez de dejar el widget en blanco.
export const FALLBACK_OPEN_APP: Record<SupportedLanguage, string> = {
  es: "Abrí Recallyah",
  en: "Open Recallyah",
  fr: "Ouvre Recallyah",
  de: "Öffne Recallyah",
  "pt-BR": "Abra o Recallyah",
};

// Idioma a usar para el copy del widget, SIN depender de que i18next esté
// inicializado (ver nota de arriba). Mismo criterio que LanguageProvider.tsx:
// override manual guardado en el llavero > idioma del dispositivo > español.
// Seguro de llamar desde el proceso headless de Android (androidWidgetTaskHandler.
// android.tsx) — solo usa SecureStore + expo-localization, ninguno de los dos
// depende de que React/i18next hayan montado nada.
export async function resolveWidgetLanguage(): Promise<SupportedLanguage> {
  try {
    const saved = await SecureStore.getItemAsync(LANGUAGE_STORAGE_KEY);
    if (saved && (SUPPORTED_LANGUAGES as readonly string[]).includes(saved)) {
      return saved as SupportedLanguage;
    }
  } catch {
    // Sin acceso al llavero (raro): cae al idioma del dispositivo.
  }
  return resolveDeviceLanguage();
}
