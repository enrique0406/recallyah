const { withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

// Xcode 27 (imagen "latest" de EAS) solo acepta destinos de iOS entre 15.0 y 27.1.x. Varios Pods
// (RevenueCat, GoogleSignIn, Promises, RNSVG, Google-Mobile-Ads…) traen destinos viejos (9.0–13.0)
// y la compilación falla con "The iOS deployment target ... is set to 9.0, but the range ...".
// Este plugin agrega al `post_install` del Podfile un barrido que sube a 15.0 cualquier target de
// Pods por debajo de eso. `ios/` se regenera en cada prebuild, de ahí que sea un plugin.
const MARK = "# [withPodsDeploymentTarget]";
const SNIPPET = `
    ${MARK}
    installer.pods_project.targets.each do |t|
      t.build_configurations.each do |c|
        v = c.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        c.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0' if v.nil? || v.to_f < 15.0
      end
    end
    installer.pods_project.build_configurations.each do |c|
      v = c.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
      c.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0' if v.nil? || v.to_f < 15.0
    end
`;

module.exports = function withPodsDeploymentTarget(config) {
  return withDangerousMod(config, [
    "ios",
    (config) => {
      const file = path.join(config.modRequest.platformProjectRoot, "Podfile");
      let s = fs.readFileSync(file, "utf8");
      if (s.includes(MARK)) return config;
      const re = /(post_install do \|installer\|\n)/;
      if (!re.test(s)) throw new Error("withPodsDeploymentTarget: no encontré post_install en el Podfile");
      s = s.replace(re, `$1${SNIPPET}`);
      fs.writeFileSync(file, s);
      return config;
    },
  ]);
};
