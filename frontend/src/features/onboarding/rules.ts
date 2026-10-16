// Copia de recallyah-mono/apps/mobile/src/features/onboarding (misma lógica en la app y la web).
import type { Weekday } from "@/domain/types";

export const CATEGORIAS = [
  "Salud y condición física",
  "Estudios",
  "Trabajo / carrera",
  "Finanzas",
  "Bienestar personal",
  "Relaciones",
  "Organización y productividad",
  "Reducir tiempo en redes",
  "Proyectos personales",
  "Otro",
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const OBSTACULOS = [
  "Procrastinación",
  "Falta de constancia",
  "Falta de tiempo",
  "Distracciones",
  "Falta de motivación",
  "Dificultad para empezar",
  "Mala organización",
  "Uso excesivo del celular",
  "Otro",
] as const;
export type Obstaculo = (typeof OBSTACULOS)[number];

export const MOMENTOS_DEL_DIA = [
  "Mañana",
  "Mediodía",
  "Tarde",
  "Noche",
  "Depende del día",
] as const;
export type MomentoDelDia = (typeof MOMENTOS_DEL_DIA)[number];

export const OBSTACULOS_POR_CATEGORIA: Record<Categoria, Obstaculo[]> = {
  "Salud y condición física": [
    "Falta de tiempo",
    "Falta de constancia",
    "Falta de motivación",
    "Dificultad para empezar",
    "Otro",
  ],
  Estudios: [
    "Procrastinación",
    "Falta de constancia",
    "Distracciones",
    "Mala organización",
    "Otro",
  ],
  "Trabajo / carrera": [
    "Procrastinación",
    "Mala organización",
    "Falta de tiempo",
    "Distracciones",
    "Otro",
  ],
  Finanzas: [
    "Mala organización",
    "Falta de constancia",
    "Dificultad para empezar",
    "Falta de tiempo",
    "Otro",
  ],
  "Bienestar personal": [
    "Falta de tiempo",
    "Falta de motivación",
    "Dificultad para empezar",
    "Uso excesivo del celular",
    "Otro",
  ],
  Relaciones: [
    "Falta de tiempo",
    "Falta de constancia",
    "Dificultad para empezar",
    "Mala organización",
    "Otro",
  ],
  "Organización y productividad": [
    "Mala organización",
    "Procrastinación",
    "Distracciones",
    "Falta de constancia",
    "Otro",
  ],
  "Reducir tiempo en redes": [
    "Uso excesivo del celular",
    "Distracciones",
    "Falta de motivación",
    "Falta de constancia",
    "Otro",
  ],
  "Proyectos personales": [
    "Procrastinación",
    "Dificultad para empezar",
    "Falta de constancia",
    "Falta de tiempo",
    "Otro",
  ],
  Otro: [
    "Procrastinación",
    "Falta de constancia",
    "Falta de tiempo",
    "Falta de motivación",
    "Otro",
  ],
};

export const HABITOS_CORE_POR_CATEGORIA: Record<Categoria, [string, string]> = {
  "Salud y condición física": [
    "20 min de actividad física",
    "Tomar 1.5–2L de agua al día",
  ],
  Estudios: [
    "Sesión de estudio enfocada (25 min, técnica Pomodoro)",
    "Repasar 10 min lo visto ese día",
  ],
  "Trabajo / carrera": [
    "Bloque de trabajo profundo de 30 min sin interrupciones",
    "Planificar las 3 tareas prioritarias del día",
  ],
  Finanzas: [
    "Registrar gastos del día (2 min)",
    "Revisar presupuesto semanal (10 min)",
  ],
  "Bienestar personal": [
    "5 min de respiración o journaling",
    "Reservar 15 min sin pantallas para uno mismo",
  ],
  Relaciones: [
    "Enviar un mensaje o llamada a alguien importante",
    "Planear un momento de calidad esta semana",
  ],
  "Organización y productividad": [
    "Planificar el día en 5 min al iniciar",
    "Revisar y ordenar pendientes al cerrar el día",
  ],
  "Reducir tiempo en redes": [
    "Bloque de 1h sin redes sociales",
    "Revisar el tiempo de pantalla del día anterior",
  ],
  "Proyectos personales": [
    "Avanzar 25 min en el proyecto",
    "Escribir el próximo paso concreto a hacer mañana",
  ],
  Otro: [
    "Definir una acción concreta de 15–20 min hacia la meta",
    "Revisar avance al final del día (5 min)",
  ],
};

export const HABITOS_ANTIDOTO_POR_OBSTACULO: Record<Exclude<Obstaculo, "Otro">, string> = {
  Procrastinación:
    "Regla de los 2 minutos: empezar aunque sea 2 min antes de decidir si seguir",
  "Falta de constancia":
    "Marcar el hábito apenas se complete (refuerzo inmediato en la app)",
  "Falta de tiempo":
    "Reducir el hábito a su versión mínima de 5–10 min en días saturados",
  Distracciones:
    "Modo enfoque: celular en otro cuarto o en modo avión durante el bloque",
  "Falta de motivación":
    "Vincular el hábito a una recompensa pequeña inmediata después de completarlo",
  "Dificultad para empezar":
    "Preparar la noche anterior lo necesario para empezar sin fricción",
  "Mala organización": "Fijar un horario fijo y un recordatorio para el hábito",
  "Uso excesivo del celular":
    "Dejar el celular fuera de alcance durante el bloque de la actividad",
};

export const METAS_PREDEFINIDAS_POR_CATEGORIA: Record<Categoria, string[]> = {
  "Salud y condición física": [
    "Hacer ejercicio de forma constante",
    "Tener más energía en el día a día",
    "Cuidar mi alimentación",
  ],
  Estudios: [
    "Aprobar el semestre con buenas notas",
    "Terminar un curso o certificación",
    "Mejorar mis hábitos de estudio",
  ],
  "Trabajo / carrera": [
    "Conseguir un ascenso o mejor puesto",
    "Terminar un proyecto importante a tiempo",
    "Mejorar mi productividad diaria",
  ],
  Finanzas: [
    "Ahorrar un monto fijo cada mes",
    "Salir de una deuda",
    "Tener control total de mis gastos",
  ],
  "Bienestar personal": [
    "Sentirme con menos estrés",
    "Tener una rutina de autocuidado",
    "Dormir mejor",
  ],
  Relaciones: [
    "Fortalecer mi relación de pareja/familia",
    "Pasar más tiempo de calidad con amigos",
    "Mejorar mi comunicación con los demás",
  ],
  "Organización y productividad": [
    "Tener mis días planificados sin caos",
    "Dejar de posponer mis pendientes",
    "Sentir que controlo mi tiempo",
  ],
  "Reducir tiempo en redes": [
    "Reducir mi tiempo de pantalla a la mitad",
    "Sentirme menos enganchado/a al celular",
    "Recuperar tiempo libre real",
  ],
  "Proyectos personales": [
    "Terminar mi proyecto personal",
    "Avanzar de forma constante cada semana",
    "Convertir mi proyecto en algo real",
  ],
  Otro: ["Lograr un cambio concreto en 3 meses"],
};

export const TAG_POR_CATEGORIA: Record<Categoria, { nombre: string; color: string }> = {
  "Salud y condición física": { nombre: "Salud", color: "#22C55E" },
  Estudios: { nombre: "Estudios", color: "#3B82F6" },
  "Trabajo / carrera": { nombre: "Trabajo", color: "#6366F1" },
  Finanzas: { nombre: "Finanzas", color: "#F59E0B" },
  "Bienestar personal": { nombre: "Bienestar", color: "#14B8A6" },
  Relaciones: { nombre: "Relaciones", color: "#EC4899" },
  "Organización y productividad": { nombre: "Organización", color: "#8B5CF6" },
  "Reducir tiempo en redes": { nombre: "Redes", color: "#EF4444" },
  "Proyectos personales": { nombre: "Proyectos", color: "#F97316" },
  Otro: { nombre: "General", color: "#64748B" },
};

export const TAG_COLOR_FALLBACKS = [
  "#0EA5E9",
  "#A855F7",
  "#10B981",
  "#F43F5E",
  "#EAB308",
  "#94A3B8",
] as const;

export const ARQUETIPO_POR_CATEGORIA: Record<Categoria, string> = {
  "Salud y condición física": "Atleta",
  Estudios: "Estudiante",
  "Trabajo / carrera": "Estratega",
  Finanzas: "Ahorrador",
  "Bienestar personal": "Explorador interior",
  Relaciones: "Conector",
  "Organización y productividad": "Arquitecto de hábitos",
  "Reducir tiempo en redes": "Minimalista digital",
  "Proyectos personales": "Creador",
  Otro: "Aventurero",
};

export const ADJETIVO_POR_MOMENTO: Record<MomentoDelDia, string> = {
  Mañana: "Madrugador/a",
  Mediodía: "Constante",
  Tarde: "Enfocado/a",
  Noche: "Nocturno/a",
  "Depende del día": "Flexible",
};

export const RANGO_HORA_POR_MOMENTO: Record<MomentoDelDia, string | null> = {
  Mañana: "07:00–10:00",
  Mediodía: "11:00–13:00",
  Tarde: "14:00–18:00",
  Noche: "19:00–22:00",
  "Depende del día": null,
};

// El campo de programación de una rutina (`Item.days`) es un arreglo de
// weekdays concretos, no un conteo. Esta tabla solo se usa para prellenar
// el selector existente.
export const DIAS_RESPALDO_POR_FRECUENCIA: Record<number, Weekday[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
  7: [0, 1, 2, 3, 4, 5, 6],
};

export const CATEGORIA_SLUG: Record<Categoria, string> = {
  "Salud y condición física": "salud",
  Estudios: "estudios",
  "Trabajo / carrera": "trabajo",
  Finanzas: "finanzas",
  "Bienestar personal": "bienestar",
  Relaciones: "relaciones",
  "Organización y productividad": "organizacion",
  "Reducir tiempo en redes": "redes",
  "Proyectos personales": "proyectos",
  Otro: "general",
};

export type OrigenRecomendacion = "core" | "antidoto";

export interface Recomendacion {
  id: string;
  titulo: string;
  i18nKey: string;
  tipo: "rutina";
  tagNombre: string;
  tagColor: string;
  rangoHoraSugerido: string;
  diasSugeridos: number;
  origen: OrigenRecomendacion;
}

export function slugObstaculo(o: Obstaculo): string {
  switch (o) {
    case "Procrastinación":
      return "procrastinacion";
    case "Falta de constancia":
      return "faltaConstancia";
    case "Falta de tiempo":
      return "faltaTiempo";
    case "Distracciones":
      return "distracciones";
    case "Falta de motivación":
      return "faltaMotivacion";
    case "Dificultad para empezar":
      return "dificultadEmpezar";
    case "Mala organización":
      return "malaOrganizacion";
    case "Uso excesivo del celular":
      return "usoCelular";
    case "Otro":
      return "otro";
  }
}

export function slugMomento(m: MomentoDelDia): string {
  switch (m) {
    case "Mañana":
      return "manana";
    case "Mediodía":
      return "mediodia";
    case "Tarde":
      return "tarde";
    case "Noche":
      return "noche";
    case "Depende del día":
      return "flexible";
  }
}

export function asCategoria(value: string): Categoria | null {
  return (CATEGORIAS as readonly string[]).includes(value) ? (value as Categoria) : null;
}

export function asMomento(value: string): MomentoDelDia | null {
  return (MOMENTOS_DEL_DIA as readonly string[]).includes(value)
    ? (value as MomentoDelDia)
    : null;
}

export function getInsignia(categoria: Categoria, momentoDia: MomentoDelDia): string {
  return `${ARQUETIPO_POR_CATEGORIA[categoria]} ${ADJETIVO_POR_MOMENTO[momentoDia]}`;
}

export function colorParaTagNuevo(base: string, usados: Iterable<string>): string | undefined {
  const used = new Set([...usados].map((c) => c.toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (const color of TAG_COLOR_FALLBACKS) {
    if (!used.has(color.toLowerCase())) return color;
  }
  return undefined;
}

export function diasRespaldo(diasPorSemana: number): Weekday[] {
  const n = Math.min(7, Math.max(1, Math.round(diasPorSemana)));
  return DIAS_RESPALDO_POR_FRECUENCIA[n] ?? DIAS_RESPALDO_POR_FRECUENCIA[3];
}

export function parseRangoHora(rango: string): { startTime: string; endTime: string } | null {
  const m = /^(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})$/.exec(rango.trim());
  if (!m) return null;
  return { startTime: m[1], endTime: m[2] };
}

export function generarRecomendaciones(
  categoria: Categoria,
  obstaculo: Obstaculo,
  momentoDia: MomentoDelDia,
  diasPorSemana: number,
): Recomendacion[] {
  const tag = TAG_POR_CATEGORIA[categoria];
  const rango = RANGO_HORA_POR_MOMENTO[momentoDia] ?? "";
  const slug = CATEGORIA_SLUG[categoria];
  const cores = HABITOS_CORE_POR_CATEGORIA[categoria];
  const out: Recomendacion[] = cores.map((titulo, i) => ({
    id: `${slug}-core-${i + 1}`,
    titulo,
    i18nKey: `onboarding.cores.${slug}.${i}`,
    tipo: "rutina",
    tagNombre: tag.nombre,
    tagColor: tag.color,
    rangoHoraSugerido: rango,
    diasSugeridos: diasPorSemana,
    origen: "core",
  }));

  if (obstaculo !== "Otro") {
    const titulo = HABITOS_ANTIDOTO_POR_OBSTACULO[obstaculo];
    if (!out.some((r) => r.titulo === titulo)) {
      out.push({
        id: `${slug}-antidoto`,
        titulo,
        i18nKey: `onboarding.antidotos.${slugObstaculo(obstaculo)}`,
        tipo: "rutina",
        tagNombre: tag.nombre,
        tagColor: tag.color,
        rangoHoraSugerido: rango,
        diasSugeridos: diasPorSemana,
        origen: "antidoto",
      });
    }
  }

  return out;
}
