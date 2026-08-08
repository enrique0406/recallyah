const { withDangerousMod } = require("@expo/config-plugins");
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
// Este plugin copia el `.ttf` (fuente de verdad: assets/widget-fonts/, NO
// gitignoreado, a diferencia de android/) directo a
// android/app/src/main/assets/fonts/ en cada `expo prebuild`, para que
// ResourceUtils SÍ lo encuentre. Solo hace falta el peso que usan los
// widgets (700 Bold, ver src/theme/fonts.ts brandFonts.h700) — no los otros 5.
const FONT_FILENAME = "BricolageGrotesque_700Bold.ttf";
const SOURCE_RELATIVE_PATH = path.join("assets", "widget-fonts", FONT_FILENAME);

function withWidgetFont(config) {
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

module.exports = withWidgetFont;
