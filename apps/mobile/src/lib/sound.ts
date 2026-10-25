import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import * as SecureStore from "expo-secure-store";
import * as Haptics from "expo-haptics";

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
    getTapPlayer();
  } catch {
    // sin sonido si el nativo no está: no es motivo para romper el arranque
  }
}

function fire(kind: "check" | "uncheck") {
  // Completar vibra (Oscar): firme al marcar, suave al desmarcar.
  try {
    void Haptics.impactAsync(kind === "check" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // sin vibración
  }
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

// --- Monedas acumulándose -------------------------------------------------
//
// La web sintetiza el arpegio en vivo con Web Audio; expo-audio solo reproduce
// ARCHIVOS, así que el MISMO diseño de sonido viene horneado en tres WAV
// (`scripts/` del scratchpad los generó: pentatónica mayor ascendente, onda
// triangular, ataque seco). Tres largos porque la cantidad de monedas varía y un
// archivo de 12 tines sonando para 5 monedas seguiría después del aterrizaje.
const coinPlayers: Partial<Record<"s" | "m" | "l", AudioPlayer | null>> = {};

function coinSource(k: "s" | "m" | "l") {
  if (k === "s") return require("../../assets/sounds/coins-s.wav");
  if (k === "m") return require("../../assets/sounds/coins-m.wav");
  return require("../../assets/sounds/coins-l.wav");
}

function getCoinPlayer(k: "s" | "m" | "l"): AudioPlayer | null {
  try {
    return (coinPlayers[k] ??= createAudioPlayer(coinSource(k)));
  } catch {
    return null;
  }
}

/**
 * Chorro de monedas cayendo. `cantidad` son las monedas COBRADAS; el largo del
 * audio se elige por tramos, igual que la animación elige cuántos sprites dibuja.
 */
export function playCoinBurst(cantidad: number): void {
  try {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // sin vibración
  }
  if (muted) return;
  try {
    ensureAudioMode();
    const monedas = Math.min(12, Math.max(5, Math.round(cantidad / 2)));
    const k = monedas <= 6 ? "s" : monedas <= 9 ? "m" : "l";
    const p = getCoinPlayer(k);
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

// Toque corto de UI (onboarding y botones). Distinto del check de completar:
// es un clic suave, no un "listo".
let tapPlayer: AudioPlayer | null = null;

function getTapPlayer(): AudioPlayer | null {
  try {
    return (tapPlayer ??= createAudioPlayer(require("../../assets/sounds/tap.wav")));
  } catch {
    return null;
  }
}

export function playTap(): void {
  try {
    void Haptics.selectionAsync();
  } catch {
    // sin vibración
  }
  if (muted) return;
  try {
    ensureAudioMode();
    const p = getTapPlayer();
    if (!p) return;
    p.seekTo(0);
    p.play();
  } catch {
    // sin sonido si el nativo no está disponible
  }
}

// --- Efectos (Parte 12) ----------------------------------------------------
//
// Elegidos por Oscar (15 oct, 2ª ronda, 10 opciones por momento) de los
// candidatos CC0 de Kenney.nl (https://claude.ai/artifact/CfpxizjV1C5ccfhFqjq2sL),
// convertidos a mp3 (iOS no reproduce .ogg). El líquido de la poción va SIN sonido.
/* eslint-disable @typescript-eslint/no-require-imports */
const FX = {
  "cofre-aparece": () => require("../../assets/sounds/fx/cofre-aparece.mp3"),
  "cofre-toque": () => require("../../assets/sounds/fx/cofre-toque.mp3"),
  "cofre-abre": () => require("../../assets/sounds/fx/cofre-abre.mp3"),
  "ruleta-tic": () => require("../../assets/sounds/fx/ruleta-tic.mp3"),
  "ruleta-para": () => require("../../assets/sounds/fx/ruleta-para.mp3"),
  premio: () => require("../../assets/sounds/fx/premio.mp3"),
  recibir: () => require("../../assets/sounds/fx/recibir.mp3"),
  "pocion-aparece": () => require("../../assets/sounds/fx/pocion-aparece.mp3"),
  "pocion-destellos": () => require("../../assets/sounds/fx/pocion-destellos.mp3"),
  "protector-hielo": () => require("../../assets/sounds/fx/protector-hielo.mp3"),
  "protector-modal": () => require("../../assets/sounds/fx/protector-modal.mp3"),
  "racha-sube": () => require("../../assets/sounds/fx/racha-sube.mp3"),
  "racha-fuego": () => require("../../assets/sounds/fx/racha-fuego.mp3"),
  "racha-fanfarria": () => require("../../assets/sounds/fx/racha-fanfarria.mp3"),
  "racha-insignia": () => require("../../assets/sounds/fx/racha-insignia.mp3"),
  "racha-pierde": () => require("../../assets/sounds/fx/racha-pierde.mp3"),
  "racha-recupera": () => require("../../assets/sounds/fx/racha-recupera.mp3"),
  xp: () => require("../../assets/sounds/fx/xp.mp3"),
  "modal-abre": () => require("../../assets/sounds/fx/modal-abre.mp3"),
  "modal-cierra": () => require("../../assets/sounds/fx/modal-cierra.mp3"),
  personaje: () => require("../../assets/sounds/fx/personaje.mp3"),
  aviso: () => require("../../assets/sounds/fx/aviso.mp3"),
  "reto-gana": () => require("../../assets/sounds/fx/reto-gana.mp3"),
  "reto-pierde": () => require("../../assets/sounds/fx/reto-pierde.mp3"),
} as const;
/* eslint-enable @typescript-eslint/no-require-imports */

export type FxName = keyof typeof FX;
const fxPlayers: Partial<Record<FxName, AudioPlayer | null>> = {};

// Vibración (Oscar, 16 oct): todo lo que da recompensa vibra el celular. Cada
// efecto de sonido trae su vibración; vibra aunque el sonido esté silenciado.
const FUERTE = new Set<FxName>(["premio", "personaje", "racha-insignia", "racha-fanfarria", "racha-fuego", "racha-recupera", "reto-gana", "pocion-aparece"]);
const MEDIA = new Set<FxName>(["cofre-toque", "cofre-abre", "cofre-aparece", "ruleta-para", "protector-hielo", "racha-sube"]);
const AVISO = new Set<FxName>(["aviso", "racha-pierde", "reto-pierde"]);
export function vibrar(name: FxName): void {
  try {
    if (FUERTE.has(name)) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (MEDIA.has(name)) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else if (AVISO.has(name)) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else if (name === "ruleta-tic") void Haptics.selectionAsync();
    else void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // sin vibración si el nativo no está
  }
}

/** Efecto de sonido corto (+ su vibración). Respeta el silencio de Ajustes; nunca rompe. */
export function playFx(name: FxName): void {
  vibrar(name);
  if (muted) return;
  try {
    ensureAudioMode();
    const p = (fxPlayers[name] ??= createAudioPlayer(FX[name]()));
    if (!p) return;
    p.seekTo(0);
    p.play();
  } catch {
    // sin sonido si el nativo no está disponible
  }
}

/** Toque corto de vibración (interruptores, pestañas): sin sonido. */
export function tic(): void {
  try {
    void Haptics.selectionAsync();
  } catch {
    // sin vibración
  }
}
