// Interruptores de funciones del gimnasio.
//
// MENSUALIDAD (nov 2026): desactivada. Recallyah no lleva los cobros del gimnasio: la app no
// muestra "pagado hasta" y no se mandan avisos de vencimiento. El dato (dueDate) se sigue guardando
// porque el modelo lo exige, pero nadie lo ve. Para reactivarla: GYM_DUES_ENABLED=true en el .env.
export const gymDuesEnabled = (): boolean => process.env.GYM_DUES_ENABLED === 'true';
