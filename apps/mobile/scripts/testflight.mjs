// pnpm testflight — iOS production → App Store Connect / TestFlight.
//
// El token NO vive en el repo. Lo lee de EXPO_TOKEN (secret del environment
// de Cursor, o GitHub Actions → EXPO_TOKEN). Certificados, perfil y API Key
// de Apple ya están en EAS; este script no pide login interactivo.

import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MOBILE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function die(msg) {
  console.error(`[testflight] ${msg}`);
  process.exit(1);
}

if (!process.env.EXPO_TOKEN) {
  die(
    "Falta EXPO_TOKEN. Guardalo como secret del environment de Cursor (nombre EXPO_TOKEN) o en GitHub Actions. No lo pegues en el repo.",
  );
}

const who = spawnSync("npx", ["eas-cli@latest", "whoami"], {
  cwd: MOBILE_DIR,
  env: process.env,
  encoding: "utf8",
});
if (who.status !== 0) {
  die(`eas whoami falló:\n${who.stdout || ""}${who.stderr || ""}`);
}
console.log(`[testflight] ${who.stdout.trim()}`);

const args = [
  "eas-cli@latest",
  "build",
  "-p",
  "ios",
  "--profile",
  "production",
  "--auto-submit",
  "--non-interactive",
];
const build = spawnSync("npx", args, {
  cwd: MOBILE_DIR,
  env: process.env,
  stdio: "inherit",
});
process.exit(build.status ?? 1);
