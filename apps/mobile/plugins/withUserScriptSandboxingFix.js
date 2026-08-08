const { withXcodeProject } = require("@expo/config-plugins");

// Xcode 15+ ("User Script Sandboxing", ENABLE_USER_SCRIPT_SANDBOXING) ejecuta
// las Run Script build phases en una sandbox de bash que solo permite
// escribir en los `outputPaths` declarados de esa fase. El script generado
// por CocoaPods para "[CP] Copy Pods Resources"
// (Pods/Target Support Files/Pods-<target>/Pods-<target>-resources.sh)
// escribe un archivo de control intermedio en
// `${PODS_ROOT}/resources-to-copy-<target>.txt`, que NO está en esos
// outputPaths -> Xcode lo deniega:
//
//   error: Sandbox: bash deny(1) file-write-create .../Pods/resources-to-copy-<Target>.txt
//   .../Pods-<target>-resources.sh: line 20: ... Operation not permitted
//   realpath: illegal option -- m   (ruido secundario: el trap de error del
//     script llama `realpath -mq`, que no existe en el realpath BSD de
//     macOS — solo se ve porque el paso 20 ya falló antes)
//
// Afecta sobre todo a targets de extensión (ExpoWidgetsTarget acá) aunque
// ENABLE_USER_SCRIPT_SANDBOXING esté en YES parejo para todos los targets.
//
// `ios/` está en .gitignore (se regenera con `expo prebuild`), así que un
// edit manual de project.pbxproj no viaja entre máquinas ni sobrevive a un
// prebuild limpio — de ahí este plugin: fuerza ENABLE_USER_SCRIPT_SANDBOXING
// = NO en TODAS las XCBuildConfiguration (proyecto y cada target) después de
// cada prebuild.
module.exports = function withUserScriptSandboxingFix(config) {
  return withXcodeProject(config, (config) => {
    const xcodeProject = config.modResults;
    const configurations = xcodeProject.pbxXCBuildConfigurationSection();
    for (const key in configurations) {
      const entry = configurations[key];
      if (entry && entry.buildSettings) {
        entry.buildSettings.ENABLE_USER_SCRIPT_SANDBOXING = "NO";
      }
    }
    return config;
  });
};
