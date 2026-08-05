const { withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

// Bug de arriba (upstream, hyodotdev/openiap): StoreKitTypesBridge.swift usa
// `#if compiler(>=6.3)` para gatear código de StoreKit 2 nuevo en iOS 26.4+
// (PricingTerms / BillingPlanType / commitmentInfo - la funcionalidad de
// "suscripcion mensual con compromiso de 12 meses"). En el Xcode que usa EAS
// Build, el compilador YA reporta >=6.3 pero el SDK todavia NO define esos
// simbolos -> falla la compilacion ("'PricingTerms' is not a member type of
// struct 'StoreKit.Product.SubscriptionInfo'", etc).
//
// El propio openiap ya viene subiendo el umbral de 6.3 a 6.4 en el mismo
// archivo commit a commit (confirmado leyendo su main branch: la mayoria de
// los guards de esta funcion ya dicen `>=6.4`, unos pocos - justo los que
// rompen aca - todavia no se migraron). No es una funcionalidad que esta app
// use (Pro/IAP esta construido pero sin productos configurados todavia), asi
// que subir el umbral aca, despues de `pod install`, es seguro: reproduce el
// mismo fix que openiap ya aplico al resto del archivo.
//
// IMPORTANTE: el Podfile solo puede tener UN hook `post_install do |installer|
// ... end` real (CocoaPods no compone varios de forma segura - expo-widgets
// ya inyecta el suyo, con `expo_widgets_post_install(installer)`, mergeando
// dentro del post_install existente si ya hay uno en vez de crear otro). Este
// plugin sigue exactamente el mismo mecanismo que expo-widgets usa en su
// propio `withPodsLinking.ts` (withDangerousMod + regex sobre el Podfile en
// disco) para insertar el fix DENTRO del post_install que ya exista, sin
// importar si corre antes o despues del de expo-widgets.
const STOREKIT_BRIDGE_RELATIVE_PATH =
  "Pods/openiap/packages/apple/Sources/Helpers/StoreKitTypesBridge.swift";
const MARKER = "openiap-storekit-compiler-fix";

const FIX_SNIPPET = `    # ${MARKER}: ver plugins/withOpeniapStoreKitFix.js
    bridge_file = File.join(__dir__, '${STOREKIT_BRIDGE_RELATIVE_PATH}')
    if File.exist?(bridge_file)
      original = File.read(bridge_file)
      patched = original.gsub('#if compiler(>=6.3)', '#if compiler(>=6.4)')
      File.write(bridge_file, patched) if patched != original
    end
`;

function withOpeniapStoreKitFix(config) {
  return withDangerousMod(config, [
    "ios",
    async (config) => {
      const podfilePath = path.join(config.modRequest.platformProjectRoot, "Podfile");
      let contents = fs.readFileSync(podfilePath, "utf8");

      // Prebuild puede correr mas de una vez (local, o reintentos de EAS) -
      // no duplicar la insercion.
      if (contents.includes(MARKER)) {
        return config;
      }

      if (contents.includes("post_install do |installer|")) {
        // Se inserta DENTRO del post_install que ya exista (el de la
        // plantilla de Expo/RN, ya mergeado o no con el de expo-widgets),
        // en vez de crear un segundo bloque independiente.
        contents = contents.replace(
          /post_install do \|installer\|/,
          `post_install do |installer|\n${FIX_SNIPPET}`,
        );
      } else {
        // No deberia pasar (Expo/RN siempre trae uno), pero por si acaso.
        contents += `\npost_install do |installer|\n${FIX_SNIPPET}end\n`;
      }

      fs.writeFileSync(podfilePath, contents, "utf8");
      return config;
    },
  ]);
}

module.exports = withOpeniapStoreKitFix;
