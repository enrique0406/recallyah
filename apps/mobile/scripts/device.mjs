// pnpm run device — OPPO por USB.
// Verifica adb, aplica los reverse (8081 Metro, 8787 backend), arranca Metro,
// y re-aplica los reverse cada vez que reconectás el cable (adb los pierde).
// Si algo falla, dice EXACTAMENTE qué: cable, autorización o Metro.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MOBILE_DIR = resolve(__dirname, '..');
const PORTS = [8081, 8787]; // Metro, backend
const POLL_MS = 2000;

const c = {
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  cyan: (s) => `\x1b[36m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
};
const log = (m) => console.log(`${c.cyan('[device]')} ${m}`);
const ok = (m) => console.log(`${c.green('[device] OK')} ${m}`);
const warn = (m) => console.log(`${c.yellow('[device] ⚠')} ${m}`);
function die(title, detail) {
  console.error(`\n${c.red('[device] ✗ ' + title)}`);
  if (detail) console.error(detail.split('\n').map((l) => '        ' + l).join('\n'));
  process.exit(1);
}

// --- Localizar adb -----------------------------------------------------------
function findAdb() {
  const exe = process.platform === 'win32' ? 'adb.exe' : 'adb';
  const roots = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT].filter(Boolean);
  if (process.env.LOCALAPPDATA) roots.push(join(process.env.LOCALAPPDATA, 'Android', 'Sdk'));
  if (process.env.HOME) roots.push(join(process.env.HOME, 'Android', 'Sdk'));
  for (const r of roots) {
    const p = join(r, 'platform-tools', exe);
    if (existsSync(p)) return p;
  }
  // Confiar en el PATH como último recurso.
  const probe = spawnSync(exe, ['version'], { encoding: 'utf8' });
  if (!probe.error) return exe;
  return null;
}

const ADB = findAdb();
if (!ADB) {
  die(
    'No encontré adb.',
    'Instalá Android platform-tools y/o exportá ANDROID_HOME.\n' +
      'Windows típico: %LOCALAPPDATA%\\Android\\Sdk\\platform-tools\n' +
      'Descarga suelta: https://developer.android.com/tools/releases/platform-tools',
  );
}

function adb(args) {
  return spawnSync(ADB, args, { encoding: 'utf8' });
}

// --- Estado del dispositivo --------------------------------------------------
// Devuelve { serial, state } del primer dispositivo, o null si no hay ninguno.
function getDevice() {
  const r = adb(['devices']);
  if (r.error) die('adb no ejecuta.', String(r.error.message || r.error));
  const lines = (r.stdout || '')
    .split(/\r?\n/)
    .slice(1) // saltar "List of devices attached"
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    const [serial, state] = line.split(/\s+/);
    if (serial) return { serial, state };
  }
  return null;
}

// Chequea que haya UN dispositivo en estado usable. Aborta con el motivo exacto.
function requireHealthyDevice() {
  const dev = getDevice();
  if (!dev) {
    die(
      'No veo el celu (problema de CABLE).',
      'Revisá, en orden:\n' +
        '  1. Que el cable esté enchufado (y que sea de DATOS, no solo de carga).\n' +
        '  2. Depuración USB activada en el OPPO (Ajustes → Opciones de desarrollador).\n' +
        '  3. Probá otro puerto/cable USB.\n' +
        `  4. adb kill-server && adb start-server  (adb: ${ADB})`,
    );
  }
  if (dev.state === 'unauthorized') {
    die(
      'El celu está conectado pero NO AUTORIZADO (problema de AUTORIZACIÓN).',
      'Mirá la pantalla del OPPO: debe salir "¿Permitir depuración USB?".\n' +
        'Tocá "Permitir siempre desde esta computadora" → Aceptar, y volvé a correr.\n' +
        'Si no aparece: revocá autorizaciones USB en Opciones de desarrollador y reconectá.',
    );
  }
  if (dev.state !== 'device') {
    die(
      `El celu está en estado "${dev.state}" (no usable).`,
      'Reconectá el cable. Si sigue: adb kill-server && adb start-server, y desbloqueá la pantalla.',
    );
  }
  return dev;
}

// --- Reverse -----------------------------------------------------------------
function applyReverse(serial) {
  for (const port of PORTS) {
    const r = adb(['-s', serial, 'reverse', `tcp:${port}`, `tcp:${port}`]);
    if (r.status !== 0) {
      warn(`No pude aplicar reverse tcp:${port} → ${(r.stderr || r.stdout || '').trim()}`);
      return false;
    }
  }
  ok(`reverse aplicado (${PORTS.join(', ')}) en ${c.dim(serial)}`);
  return true;
}

// --- .env → localhost --------------------------------------------------------
function checkEnv() {
  const envPath = join(MOBILE_DIR, '.env');
  if (!existsSync(envPath)) {
    warn('.env no existe. Metro no verá EXPO_PUBLIC_API_URL.');
    return;
  }
  const line = readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .find((l) => l.trim().startsWith('EXPO_PUBLIC_API_URL='));
  const url = line ? line.split('=').slice(1).join('=').trim() : '';
  if (/localhost|127\.0\.0\.1/.test(url)) {
    ok(`.env apunta a localhost → ${c.dim(url)}`);
  } else if (url) {
    warn(
      `.env apunta a "${url}", NO a localhost.\n` +
        '        Con USB + reverse el celu llega al backend por localhost:8787.\n' +
        '        Cambialo a http://localhost:8787/api si querés usar este script.',
    );
  } else {
    warn('.env no tiene EXPO_PUBLIC_API_URL.');
  }
}

// --- Watcher de reconexión ---------------------------------------------------
// adb pierde los reverse al desconectar el cable. Reaplicamos al reconectar.
function watchReconnect() {
  let lastState = 'device'; // ya sabemos que arranca sano
  setInterval(() => {
    const dev = getDevice();
    const state = dev ? dev.state : 'absent';
    if (state === lastState) return;

    if (state === 'device' && lastState !== 'device') {
      log('Cable reconectado → reaplicando reverse...');
      applyReverse(dev.serial);
    } else if (state === 'absent') {
      warn('Se desconectó el cable. Reconectalo y reaplicos los reverse solo.');
    } else if (state === 'unauthorized') {
      warn('Celu reconectado pero SIN autorizar: aceptá el diálogo USB en el OPPO.');
    }
    lastState = state;
  }, POLL_MS);
}

// --- Metro -------------------------------------------------------------------
function startMetro() {
  log('Arrancando Metro (npx expo start --dev-client)...');
  // Por `npx` y no `expo` a secas: expo es dependencia LOCAL, no global, así que
  // `spawn('expo')` fallaba con "no se reconoce como un comando" en Windows —
  // shell:true resuelve .cmd, pero solo si el binario está en el PATH, y no está.
  const child = spawn('npx', ['expo', 'start', '--dev-client'], {
    cwd: MOBILE_DIR,
    stdio: 'inherit',
    shell: true, // resuelve npx.cmd en Windows
  });
  child.on('error', (e) =>
    die('No pude arrancar Metro (problema de METRO).', `${e.message}\nProbá: pnpm --filter mobile exec expo start --dev-client`),
  );
  child.on('exit', (code) => process.exit(code ?? 0));
  const stop = () => child.kill();
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

// --- Main --------------------------------------------------------------------
log(`adb: ${c.dim(ADB)}`);
checkEnv();
const dev = requireHealthyDevice();
ok(`celu detectado: ${c.dim(dev.serial)}`);
applyReverse(dev.serial);
watchReconnect();
startMetro();
