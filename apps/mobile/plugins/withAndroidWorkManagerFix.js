const { withAppBuildGradle } = require("@expo/config-plugins");

// `:app:checkReleaseDuplicateClasses` falla con "Duplicate class
// androidx.work.OneTimeWorkRequestKt/PeriodicWorkRequestKt" (visto en el build
// de EAS del 2026-08-12, versionCode 9): dos módulos autolinkeados traen
// coordenadas DISTINTAS de androidx.work — `react-native-android-widget`
// (WorkManager para refrescar los widgets 4x2, siguen linkeados nativamente
// aunque WIDGETS_ENABLED sea false en JS) trae `work-runtime-ktx:2.7.1`,
// mientras otro módulo (notifications/iap) trae `work-runtime:2.8.1` directo.
// Gradle no unifica solo las dos coordenadas del mismo grupo si no coinciden
// exactamente en versión.
//
// Forzar las DOS al mismo release (2.8.1, la que ya resuelve bien en un lado)
// resuelve el choque sin tocar ninguno de los dos paquetes ni tener que
// desinstalar los widgets (siguen "apagados" solo por la bandera de
// src/widgets/enabled.ts, ver WIDGETS-HANDOFF.md).
const WORK_MANAGER_VERSION = "2.8.1";

module.exports = function withAndroidWorkManagerFix(config) {
  return withAppBuildGradle(config, (config) => {
    const marker = "androidx.work:work-runtime";
    if (config.modResults.contents.includes(marker)) {
      return config; // ya aplicado (prebuild repetido)
    }
    config.modResults.contents += `
// withAndroidWorkManagerFix: unifica androidx.work entre módulos autolinkeados
// (ver plugins/withAndroidWorkManagerFix.js) — evita "Duplicate class" en
// :app:checkReleaseDuplicateClasses.
configurations.all {
    resolutionStrategy {
        force "androidx.work:work-runtime:${WORK_MANAGER_VERSION}"
        force "androidx.work:work-runtime-ktx:${WORK_MANAGER_VERSION}"
    }
}
`;
    return config;
  });
};
