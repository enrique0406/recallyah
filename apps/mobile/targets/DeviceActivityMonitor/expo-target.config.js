/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: "device-activity-monitor",
  name: "DeviceActivityMonitor",
  bundleIdentifier: ".DeviceActivityMonitor",
  deploymentTarget: "16.0",
  appleTeamId: "P89SU79ZX7",
  frameworks: ["DeviceActivity", "FamilyControls", "ManagedSettings"],
  entitlements: {
    "com.apple.developer.family-controls": true,
    "com.apple.security.application-groups":
      config.ios?.entitlements?.["com.apple.security.application-groups"] ?? [
        "group.com.recallyah.app",
      ],
  },
});
