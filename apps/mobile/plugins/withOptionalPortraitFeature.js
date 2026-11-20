const { withAndroidManifest } = require("@expo/config-plugins");

// La app es solo vertical (orientation: "portrait"), y el build tools deduce de
// ahí `android.hardware.screen.portrait` como REQUERIDO: Play Console avisa que
// eso excluye dispositivos sin esa función (algunas tablets, Chromebooks, XR).
// Declararlo explícitamente como opcional deja la app instalable en todos
// (la actividad sigue bloqueada en vertical).
module.exports = function withOptionalPortraitFeature(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const features = (manifest["uses-feature"] = manifest["uses-feature"] || []);
    const name = "android.hardware.screen.portrait";
    const existing = features.find((f) => f.$ && f.$["android:name"] === name);
    if (existing) existing.$["android:required"] = "false";
    else features.push({ $: { "android:name": name, "android:required": "false" } });
    return config;
  });
};
