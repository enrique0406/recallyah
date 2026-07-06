import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

// Motor de sonido de completado (espeja frontend/src/data/sound.ts): "check"
// ascendente al marcar, "uncheck" descendente al quitar. Lazy + try/catch: si el
// módulo nativo aún no está (dev build sin rebuild), no suena pero no crashea.

let checkPlayer: AudioPlayer | null = null;
let uncheckPlayer: AudioPlayer | null = null;
let audioModeReady = false;
let muted = false;

export function setSoundMuted(v: boolean) {
  muted = v;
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
