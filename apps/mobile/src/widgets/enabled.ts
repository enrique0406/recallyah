// Los widgets de pantalla de inicio (iOS y Android, los 5) están
// DESACTIVADOS a propósito desde el 2026-08-09: seguían sin andar bien en
// dispositivo pese a las correcciones de esta ronda — ver
// apps/mobile/WIDGETS-HANDOFF.md para el estado completo y cómo
// reactivarlos. Todo el código sigue en el repo intacto: esta bandera + los
// plugins comentados en app.json son los dos únicos lugares que hay que
// tocar para volver a intentarlo.
export const WIDGETS_ENABLED = false;
