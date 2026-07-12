import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import * as SecureStore from "expo-secure-store";

// Motor de sonido de completado (espeja frontend/src/data/sound.ts): "check"
// ascendente al marcar, "uncheck" descendente al quitar. Lazy + try/catch: si el
// módulo nativo aún no está (dev build sin rebuild), no suena pero no crashea.

let checkPlayer: AudioPlayer | null = null;
let uncheckPlayer: AudioPlayer | null = null;
let audioModeReady = false;
let muted = false;

// La preferencia se persiste en el llavero y se auto-hidrata al importar el
// módulo (unmuted por defecto hasta que resuelve, como antes).
const MUTE_KEY = "recallyah.soundMuted";
SecureStore.getItemAsync(MUTE_KEY)
  .then((v) => {
    if (v === "1") muted = true;
  })
  .catch(() => {});

export function setSoundMuted(v: boolean) {
  muted = v;
  SecureStore.setItemAsync(MUTE_KEY, v ? "1" : "0").catch(() => {});
}
export function isSoundMuted(): boolean {
  return muted;
}

function ensureAudioMode() {
  if (audioModeReady) return;
  audioModeReady = true;
  // Suena aunque el teléfono esté en modo silencio (efecto de UI, no media).
  setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
}

function getPlayer(kind: "check" | "uncheck"): AudioPlayer | null {
  try {
    if (kind === "check") {
      return (checkPlayer ??= createAudioPlayer(require("../../assets/sounds/check.mp3")));
    }
    return (uncheckPlayer ??= createAudioPlayer(require("../../assets/sounds/uncheck.mp3")));
  } catch {
    return null;
  }
}

// Precalienta el audio FUERA del camino del toque. El primer palomeo de la sesión
// construía el AudioPlayer nativo (+ setAudioModeAsync) dentro del handler, en el
// JS thread: se sentía como un tirón justo en el gesto. Se llama una vez al montar
// la app (app/_layout.tsx), cuando ese costo no lo ve nadie.
export function warmUpSound(): void {
  try {
    ensureAudioMode();
    getPlayer("check");
    getPlayer("uncheck");
  } catch {
    // sin sonido si el nativo no está: no es motivo para romper el arranque
  }
}

function fire(kind: "check" | "uncheck") {
  if (muted) return;
  try {
    ensureAudioMode();
    const p = getPlayer(kind);
    if (!p) return;
    p.seekTo(0);
    p.play();
  } catch {
    // sin sonido si el nativo no está disponible
  }
}

export function playCheck() {
  fire("check");
}
export function playRemove() {
  fire("uncheck");
}
export function playToggle(checked: boolean) {
  fire(checked ? "check" : "uncheck");
}
