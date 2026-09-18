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
// = NO después de cada prebuild.
//
// Acotado SOLO al target de la extensión (`ExpoWidgetsTarget`, nombre fijo
// que pone expo-widgets — ver plugin/build/ios/withIosWidgets.js del
// paquete), no a todo el proyecto: el problema real es el script de
// CocoaPods de ESE target ("[CP] Copy Pods Resources"); el target de la app
// y el resto de los Pods no lo necesitan, y dejar el sandboxing prendido
// donde sí funciona es lo más parecido al default recomendado por Apple para
// Xcode 15+. `updateBuildProperty(..., targetName)` es la API del propio
// paquete `xcode` para esto (ver lib/pbxProject.js) — resuelve las
// XCBuildConfiguration (Debug/Release) de ese target puntual vía su
// `buildConfigurationList`, en vez de barrer pbxXCBuildConfigurationSection()
// entera a mano.
module.exports = function withUserScriptSandboxingFix(config) {
  return withXcodeProject(config, (config) => {
    const xcodeProject = config.modResults;
    xcodeProject.updateBuildProperty(
      "ENABLE_USER_SCRIPT_SANDBOXING",
      "NO",
      undefined,
      "ExpoWidgetsTarget",
    );
    xcodeProject.updateBuildProperty(
      "ENABLE_USER_SCRIPT_SANDBOXING",
      "NO",
      undefined,
      "DeviceActivityMonitor",
    );
    return config;
  });
};
