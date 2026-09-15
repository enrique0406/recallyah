const { withEntitlementsPlist } = require("@expo/config-plugins");

const APP_GROUP = "group.com.recallyah.app";

// Family Controls (Distribution) en la app principal + App Group para
// hablar con la extensión DeviceActivityMonitor. Sin el entitlement en el
// App ID de Apple, el signing de TestFlight falla: Oscar ya lo tiene Assigned.
module.exports = function withFamilyControls(config) {
  config.ios = config.ios ?? {};
  config.ios.entitlements = {
    ...(config.ios.entitlements ?? {}),
    "com.apple.developer.family-controls": true,
    "com.apple.security.application-groups": Array.from(
      new Set([
        ...((config.ios.entitlements ?? {})["com.apple.security.application-groups"] ?? []),
        APP_GROUP,
      ]),
    ),
  };

  return withEntitlementsPlist(config, (config) => {
    config.modResults["com.apple.developer.family-controls"] = true;
    const groups = new Set(config.modResults["com.apple.security.application-groups"] ?? []);
    groups.add(APP_GROUP);
    config.modResults["com.apple.security.application-groups"] = [...groups];
    return config;
  });
};
