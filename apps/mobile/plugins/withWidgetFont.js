const { withDangerousMod, withXcodeProject, IOSConfig } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

// react-native-android-widget (los 5 widgets de Android) resuelve
// `fontFamily` con su propio mecanismo nativo (`ResourceUtils.getTypeface` →
// `assetManager.list("fonts")`), que busca un archivo LITERAL en
// `assets/fonts/<nombre>.ttf` del APK ya compilado. Expo NO usa esa
// convención para las fuentes de `@expo-google-fonts/*`/`expo-font`: las
// empaqueta como recursos Android (`res/raw/<nombre-mangled>.ttf`) para poder
// resolverlas en vivo contra Metro en dev — así que la fuente de marca
// (Bricolage) nunca aparece en `assets/fonts/`, aunque el resto de la app la
// use sin problema vía `useFonts`. Confirmado copiando el `.ttf` a mano y
// desempaquetando el APK: sin este plugin, `assets/fonts/` queda vacío.
//
// iOS tiene el MISMO problema de fondo por un motivo distinto: la extensión
// de widgets (`ExpoWidgetsTarget`) es un target de Xcode SEPARADO de la app
// — su propio bundle, su propio Info.plist. Las fuentes que `expo-font`
// registra para la app principal (vía `useFonts`) no existen ahí: hace falta
// que el `.ttf` esté FÍSICAMENTE en el bundle de la extensión Y declarado en
// el `UIAppFonts` del Info.plist DE LA EXTENSIÓN (no el de la app) para que
// `Font.custom(family:)` (ver font() de @expo/ui/swift-ui/modifiers, usado
// en los widgets) lo encuentre.
//
// Este plugin copia el `.ttf` (fuente de verdad: assets/widget-fonts/, NO
// gitignoreado, a diferencia de android/ e ios/) a los dos lugares en cada
// `expo prebuild`. Solo hace falta el peso que usan los widgets (700 Bold,
// ver src/theme/fonts.ts brandFonts.h700) — no los otros 5.
const FONT_FILENAME = "BricolageGrotesque_700Bold.ttf";
const SOURCE_RELATIVE_PATH = path.join("assets", "widget-fonts", FONT_FILENAME);

// El nombre de archivo (BricolageGrotesque_700Bold) es la convención de
// @expo-google-fonts/expo-font — NO es el nombre que SwiftUI necesita para
// `Font.custom(family:)`. Ese tiene que ser el PostScript name real
// embebido en el .ttf (tabla `name`, nameID 6), verificado leyendo el
// binario a mano: `BricolageGrotesque-Bold` (con guion, sin "_700"), no
// "BricolageGrotesque_700Bold" como en el resto de la app — usar family:
// "BricolageGrotesque_700Bold" en los widgets de iOS compilaría pero caería
// en silencio a la fuente de sistema (Font.custom no tira si no encuentra
// el nombre).
const IOS_FONT_POSTSCRIPT_NAME = "BricolageGrotesque-Bold";
const IOS_TARGET_NAME = "ExpoWidgetsTarget";
const IOS_UI_APP_FONTS_MARKER = "<!-- withWidgetFont: UIAppFonts -->";

function withAndroidWidgetFont(config) {
  return withDangerousMod(config, [
    "android",
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const sourcePath = path.join(projectRoot, SOURCE_RELATIVE_PATH);
      const destDir = path.join(
        config.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "assets",
        "fonts",
      );
      const destPath = path.join(destDir, FONT_FILENAME);

      fs.mkdirSync(destDir, { recursive: true });
      fs.copyFileSync(sourcePath, destPath);

      return config;
    },
  ]);
}

// Copia el .ttf al directorio de la extensión (generado por expo-widgets en
// cada prebuild, ver expo-widgets/plugin/build/ios/withWidgetSourceFiles.js
// — borra y recrea ese directorio entero) y agrega UIAppFonts a SU Info.plist
// (el que genera ese mismo archivo, sin esa key). Este plugin está
// registrado ANTES que "expo-widgets" en app.json — los mods de un mismo
// tipo ("ios" dangerousMod acá) se encadenan en orden INVERSO al de
// registro (el último registrado envuelve/corre primero y delega al
// anterior), así que este corre DESPUÉS de que expo-widgets ya creó el
// directorio y el Info.plist (mismo razonamiento que
// withUserScriptSandboxingFix.js para el target de Xcode).
function withIosWidgetFontFile(config) {
  return withDangerousMod(config, [
    "ios",
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const sourcePath = path.join(projectRoot, SOURCE_RELATIVE_PATH);
      const targetDirectory = path.join(config.modRequest.platformProjectRoot, IOS_TARGET_NAME);
      const infoPlistPath = path.join(targetDirectory, "Info.plist");

      if (!fs.existsSync(targetDirectory) || !fs.existsSync(infoPlistPath)) {
        // El target de la extensión todavía no existe (p.ej. build sin
        // widgets de iOS configurados) — nada que hacer.
        return config;
      }

      fs.copyFileSync(sourcePath, path.join(targetDirectory, FONT_FILENAME));

      const infoPlistContents = fs.readFileSync(infoPlistPath, "utf8");
      if (!infoPlistContents.includes(IOS_UI_APP_FONTS_MARKER)) {
        const fontsBlock =
          `  <key>UIAppFonts</key>\n` +
          `  <array>\n` +
          `    <string>${FONT_FILENAME}</string>\n` +
          `  </array>\n` +
          `  ${IOS_UI_APP_FONTS_MARKER}\n`;
        const patched = infoPlistContents.replace(
          /<\/dict>\s*<\/plist>\s*$/,
          `${fontsBlock}</dict>\n</plist>\n`,
        );
        fs.writeFileSync(infoPlistPath, patched);
      }

      return config;
    },
  ]);
}

// Agrega el .ttf ya copiado como recurso del target de la extensión (member
// del "Copy Bundle Resources" de ExpoWidgetsTarget, no de la app) — sin
// esto, aunque el archivo esté en el directorio y el Info.plist lo declare,
// no viaja dentro del .ipa de la extensión. Usa las utilidades de
// @expo/config-plugins (IOSConfig.Target/XcodeUtils) en vez de manipular
// pbxProject a mano, mismo criterio "mejores prácticas" que
// withUserScriptSandboxingFix.js con updateBuildProperty.
function withIosWidgetFontResource(config) {
  return withXcodeProject(config, (config) => {
    const project = config.modResults;

    let targetUuid;
    try {
      [targetUuid] = IOSConfig.Target.findNativeTargetByName(project, IOS_TARGET_NAME);
    } catch {
      // Sin target de extensión (mismo caso que arriba) — nada que hacer.
      return config;
    }

    const filepath = `${IOS_TARGET_NAME}/${FONT_FILENAME}`;
    if (!project.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addResourceFileToGroup({
        filepath,
        groupName: IOS_TARGET_NAME,
        project,
        isBuildFile: true,
        targetUuid,
        verbose: false,
      });
    }

    return config;
  });
}

function withWidgetFont(config) {
  config = withAndroidWidgetFont(config);
  config = withIosWidgetFontFile(config);
  config = withIosWidgetFontResource(config);
  return config;
}

module.exports = withWidgetFont;
module.exports.IOS_FONT_POSTSCRIPT_NAME = IOS_FONT_POSTSCRIPT_NAME;
