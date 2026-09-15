const { AndroidConfig } = require("@expo/config-plugins");

// Declara PACKAGE_USAGE_STATS. NO es un permiso runtime: el usuario lo activa
// en Ajustes → Acceso especial. Sin esta línea el sistema ni muestra Recallyah
// en esa lista. El flujo JS vive en modules/usage-stats + recoveredTime.ts.
//
// Play Console: al publicar hay que declarar este permiso (Usage data access)
// en el formulario de permisos sensibles. La medición Android ya está ON
// (`SCREEN_TIME_LIVE` en recoveredTime.ts).
module.exports = function withUsageStats(config) {
  return AndroidConfig.Permissions.withPermissions(config, [
    "android.permission.PACKAGE_USAGE_STATS",
  ]);
};
