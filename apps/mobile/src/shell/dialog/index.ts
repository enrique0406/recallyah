// Diálogos de la app (reemplazan a `Alert.alert`, que en Android pinta un cuadro
// de Material ajeno a la identidad visual). Ver `dialogStore.ts` para el porqué
// de la API de módulo en vez de un hook.
//
//   await dialogConfirm({ title: "¿Borrar?", tone: "danger", confirmText: "Borrar" })
//   dialogError("Ups", "No se pudo guardar.")
//   dialogPremio({ title: "¡Gracias!", coins: 7 })
//
// `<AppDialog />` tiene que estar montado en `app/_layout.tsx` o las promesas
// nunca resuelven.
export { AppDialog } from "./AppDialog";
export {
  dialogConfirm,
  dialogError,
  dialogExito,
  dialogInfo,
  dialogPremio,
  whenDialogSurfaceIdle,
  type DialogTone,
} from "./dialogStore";
export { AdSafeModal } from "./AdSafeModal";
