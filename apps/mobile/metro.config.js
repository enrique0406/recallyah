// Metro para monorepo pnpm. Expo SDK 54 ya autodetecta el workspace en
// getDefaultConfig, así que en vez de PISAR sus defaults los EXTENDEMOS (el
// expo-doctor de SDK 54 valida que watchFolders conserve los defaults de Expo).
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

config.watchFolders = Array.from(
  new Set([...(config.watchFolders ?? []), monorepoRoot]),
);
config.resolver.nodeModulesPaths = Array.from(
  new Set([
    ...(config.resolver.nodeModulesPaths ?? []),
    path.resolve(projectRoot, "node_modules"),
    path.resolve(monorepoRoot, "node_modules"),
  ]),
);

module.exports = config;
