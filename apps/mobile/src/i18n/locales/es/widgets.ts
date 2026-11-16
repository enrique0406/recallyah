// Tutorial de "cómo agregar el widget" (solo iOS, ver PROGRESS.md) + su
// entrada en Ajustes para volver a abrirlo. "Siguiente"/"Entendido" reusan
// common.continuar / dialog.entendido — no hacía falta duplicarlos acá.
export default {
  widgets: {
    ajustes: {
      sinEventosTitulo: "Los widgets aparecen con tus eventos",
      sinEventos: "Cuando agregues tus propios eventos (hábitos, rutinas o eventos que crees vos), vas a poder ponerlos en la pantalla de inicio.",
      soloPropios: "Los widgets muestran solo tus eventos propios: las rutinas de tu gimnasio no aparecen en ellos.",
      titulo: "WIDGETS",
      fila: "Agregar el widget a la pantalla de inicio",
      hint: "Mostrar la racha sin abrir la app",
      mapaHabito: {
        fila: "Qué hábito mostrar",
        hint: "Elegir cuál aparece en el widget Mapa del hábito",
        sheetTitulo: "Qué hábito mostrar",
        sheetHint: "Se aplica al widget en iOS y Android",
        automatico: "Automático",
        automaticoHint: "El más activo de los últimos 30 días",
        sinHabitos: "Todavía no hay hábitos activos",
      },
    },
    tutorial: {
      pasoContador: "Paso {{n}} de {{total}}",
      paso1Titulo: "Mantener presionada la pantalla de inicio",
      paso1Cuerpo: "En cualquier zona vacía, hasta que los íconos empiecen a moverse.",
      paso2Titulo: "Tocar el botón + de arriba",
      paso2Cuerpo: "Aparece en la esquina superior izquierda de la pantalla.",
      paso3Titulo: "Buscar «Recallyah»",
      paso3Cuerpo: "Escribir el nombre en el buscador de widgets.",
      paso4Titulo: "Agregar el widget",
      paso4Cuerpo: "Elegirlo y tocar «Agregar widget»: la racha va a aparecer en la pantalla de inicio.",
    },
  },
};
