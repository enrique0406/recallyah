export default {
  onboarding: {
    progreso: "Paso {{current}} de {{total}}",
    errorGuardar: "No se pudo guardar el cuestionario. Intentar de nuevo.",
    categoria: {
      titulo: "¿En qué te querés enfocar?",
      subtitulo: "Elegí una categoría. Después vas a poder crear las tuyas.",
    },
    obstaculo: {
      titulo: "¿Qué te suele frenar?",
      subtitulo: "Elegimos un hábito antídoto a partir de esto.",
    },
    meta: {
      titulo: "Tu meta a 3 meses",
      subtitulo: "Un rumbo concreto. Lo vas a volver a ver en tu perfil.",
      otra: "Otra meta",
      placeholder: "Escribir tu meta",
    },
    ritmo: {
      titulo: "¿Cuándo te rinde más?",
      subtitulo: "Un momento del día y cuántos días por semana.",
      momento: "MOMENTO DEL DÍA",
      dias: "DÍAS POR SEMANA",
      diasN: "{{n}} días por semana",
    },
    insignia: {
      titulo: "Así te identificamos",
      subtitulo: "Una identidad para que el progreso se sienta tuyo.",
      kicker: "Tu insignia",
      cuerpo: "Va a aparecer en tu perfil. No es un título cerrado: es un punto de partida.",
    },
    resultados: {
      titulo: "Tus primeros hábitos",
      subtitulo: "Elegí cuáles agregar. Podés crear el tuyo o seguir sin agregar ninguno.",
      agregar: "+ Agregar hábito",
      agregado: "Agregado",
      crearMia: "+ Crear la mía",
      empezar: "Empezar en Recallyah",
      horario: "{{rango}}",
      sinHorario: "Sin horario fijo",
      frecuencia: "{{n}} días por semana",
      esperandoDatos: "Cargando tus hábitos…",
    },
    categorias: {
      salud: "Salud y condición física",
      estudios: "Estudios",
      trabajo: "Trabajo / carrera",
      finanzas: "Finanzas",
      bienestar: "Bienestar personal",
      relaciones: "Relaciones",
      organizacion: "Organización y productividad",
      redes: "Reducir tiempo en redes",
      proyectos: "Proyectos personales",
      general: "Otro",
    },
    obstaculos: {
      procrastinacion: "Procrastinación",
      faltaConstancia: "Falta de constancia",
      faltaTiempo: "Falta de tiempo",
      distracciones: "Distracciones",
      faltaMotivacion: "Falta de motivación",
      dificultadEmpezar: "Dificultad para empezar",
      malaOrganizacion: "Mala organización",
      usoCelular: "Uso excesivo del celular",
      otro: "Otro",
    },
    momentos: {
      manana: "Mañana",
      mediodia: "Mediodía",
      tarde: "Tarde",
      noche: "Noche",
      flexible: "Depende del día",
    },
    arquetipos: {
      salud: "Atleta",
      estudios: "Estudiante",
      trabajo: "Estratega",
      finanzas: "Ahorrador",
      bienestar: "Explorador interior",
      relaciones: "Conector",
      organizacion: "Arquitecto de hábitos",
      redes: "Minimalista digital",
      proyectos: "Creador",
      general: "Aventurero",
    },
    adjetivos: {
      manana: "Madrugador/a",
      mediodia: "Constante",
      tarde: "Enfocado/a",
      noche: "Nocturno/a",
      flexible: "Flexible",
    },
    cores: {
      salud: {
        0: "20 min de actividad física",
        1: "Tomar 1.5–2L de agua al día",
      },
      estudios: {
        0: "Sesión de estudio enfocada (25 min, técnica Pomodoro)",
        1: "Repasar 10 min lo visto ese día",
      },
      trabajo: {
        0: "Bloque de trabajo profundo de 30 min sin interrupciones",
        1: "Planificar las 3 tareas prioritarias del día",
      },
      finanzas: {
        0: "Registrar gastos del día (2 min)",
        1: "Revisar presupuesto semanal (10 min)",
      },
      bienestar: {
        0: "5 min de respiración o journaling",
        1: "Reservar 15 min sin pantallas para uno mismo",
      },
      relaciones: {
        0: "Enviar un mensaje o llamada a alguien importante",
        1: "Planear un momento de calidad esta semana",
      },
      organizacion: {
        0: "Planificar el día en 5 min al iniciar",
        1: "Revisar y ordenar pendientes al cerrar el día",
      },
      redes: {
        0: "Bloque de 1h sin redes sociales",
        1: "Revisar el tiempo de pantalla del día anterior",
      },
      proyectos: {
        0: "Avanzar 25 min en el proyecto",
        1: "Escribir el próximo paso concreto a hacer mañana",
      },
      general: {
        0: "Definir una acción concreta de 15–20 min hacia la meta",
        1: "Revisar avance al final del día (5 min)",
      },
    },
    antidotos: {
      procrastinacion:
        "Regla de los 2 minutos: empezar aunque sea 2 min antes de decidir si seguir",
      faltaConstancia: "Marcar el hábito apenas se complete (refuerzo inmediato en la app)",
      faltaTiempo: "Reducir el hábito a su versión mínima de 5–10 min en días saturados",
      distracciones: "Modo enfoque: celular en otro cuarto o en modo avión durante el bloque",
      faltaMotivacion:
        "Vincular el hábito a una recompensa pequeña inmediata después de completarlo",
      dificultadEmpezar: "Preparar la noche anterior lo necesario para empezar sin fricción",
      malaOrganizacion: "Fijar un horario fijo y un recordatorio para el hábito",
      usoCelular: "Dejar el celular fuera de alcance durante el bloque de la actividad",
    },
    metas: {
      salud: {
        0: "Hacer ejercicio de forma constante",
        1: "Tener más energía en el día a día",
        2: "Cuidar mi alimentación",
      },
      estudios: {
        0: "Aprobar el semestre con buenas notas",
        1: "Terminar un curso o certificación",
        2: "Mejorar mis hábitos de estudio",
      },
      trabajo: {
        0: "Conseguir un ascenso o mejor puesto",
        1: "Terminar un proyecto importante a tiempo",
        2: "Mejorar mi productividad diaria",
      },
      finanzas: {
        0: "Ahorrar un monto fijo cada mes",
        1: "Salir de una deuda",
        2: "Tener control total de mis gastos",
      },
      bienestar: {
        0: "Sentirme con menos estrés",
        1: "Tener una rutina de autocuidado",
        2: "Dormir mejor",
      },
      relaciones: {
        0: "Fortalecer mi relación de pareja/familia",
        1: "Pasar más tiempo de calidad con amigos",
        2: "Mejorar mi comunicación con los demás",
      },
      organizacion: {
        0: "Tener mis días planificados sin caos",
        1: "Dejar de posponer mis pendientes",
        2: "Sentir que controlo mi tiempo",
      },
      redes: {
        0: "Reducir mi tiempo de pantalla a la mitad",
        1: "Sentirme menos enganchado/a al celular",
        2: "Recuperar tiempo libre real",
      },
      proyectos: {
        0: "Terminar mi proyecto personal",
        1: "Avanzar de forma constante cada semana",
        2: "Convertir mi proyecto en algo real",
      },
      general: {
        0: "Lograr un cambio concreto en 3 meses",
      },
    },
    progresoMeta: {
      camino: "Vas por un buen camino",
      llegada: "Llegaste",
      dias: "{{days}} / {{total}} días",
    },
  },
};
