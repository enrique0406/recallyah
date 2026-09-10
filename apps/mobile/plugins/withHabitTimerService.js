const { withAndroidManifest, AndroidConfig } = require("@expo/config-plugins");

const SERVICE = "expo.modules.timerforeground.TimerForegroundService";

// Declara el Foreground Service del cronómetro de hábitos. El módulo Kotlin
// vive en modules/timer-foreground; sin esta entrada el servicio no puede
// arrancar en Android 14+.
module.exports = function withHabitTimerService(config) {
  config = AndroidConfig.Permissions.withPermissions(config, [
    "android.permission.FOREGROUND_SERVICE_SPECIAL_USE",
    "android.permission.POST_NOTIFICATIONS",
  ]);

  return withAndroidManifest(config, (config) => {
    const app = config.modResults.manifest.application?.[0];
    if (!app) return config;
    app.service = app.service ?? [];
    if (!app.service.some((s) => s.$?.["android:name"] === SERVICE)) {
      app.service.push({
        $: {
          "android:name": SERVICE,
          "android:exported": "false",
          "android:foregroundServiceType": "specialUse",
        },
        property: [
          {
            $: {
              "android:name": "android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE",
              "android:value": "habit_session_countdown",
            },
          },
        ],
      });
    }
    return config;
  });
};
