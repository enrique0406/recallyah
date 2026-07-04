// Sonido de UI ligero (Web Audio API). Sin archivos: se sintetiza en el momento.
// Sutil, corto, y respeta una preferencia de silencio persistida. Nunca lanza.

const MUTE_KEY = 'recallyah:sound-muted';

let ctx: AudioContext | null = null;
let muted: boolean = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
})();

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(m: boolean): void {
  muted = m;
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  } catch {
    /* ignore */
  }
}

function getCtx(): AudioContext | null {
  try {
    const AC =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq: number, dur = 0.12, vol = 0.16): void {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    const t = c.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {
    /* ignore */
  }
}

// Sonidos de UI por ARCHIVO (cortos, satisfactorios) en /public/sounds. Se
// reproducen con Web Audio (buffers decodificados), NO con <audio>: en iOS un
// <audio>.play() lanzado al SOLTAR un gesto de drag (swipe) pierde la activación
// de usuario y Safari lo bloquea. Con Web Audio, una vez resumido el AudioContext
// en el primer gesto, suena de forma confiable desde cualquier lado (incluido el
// swipe) y permite solapar toques rápidos. Si el buffer aún no cargó o falla,
// cae al blip sintetizado para no quedar mudo. Respeta el silencio persistido.
const SOUND_VOL = 0.7;
const SAMPLE_SRCS = ['/sounds/check.mp3', '/sounds/uncheck.mp3'];
const buffers: Record<string, AudioBuffer | null | undefined> = {};
let loadStarted = false;

function loadSamples(): void {
  const c = getCtx();
  if (!c || loadStarted) return;
  loadStarted = true;
  for (const src of SAMPLE_SRCS) {
    void fetch(src)
      .then((r) => r.arrayBuffer())
      .then((buf) => c.decodeAudioData(buf))
      .then((decoded) => {
        buffers[src] = decoded;
      })
      .catch(() => {
        buffers[src] = null; // marca "no disponible" -> usa el respaldo
      });
  }
}

function makeSamplePlayer(src: string, fallback: () => void): () => void {
  return () => {
    if (muted) return;
    const c = getCtx();
    const buf = buffers[src];
    if (!c || !buf) {
      // contexto no disponible o buffer aún sin cargar/ fallido: respaldo audible
      fallback();
      return;
    }
    try {
      const source = c.createBufferSource();
      source.buffer = buf;
      const g = c.createGain();
      g.gain.value = SOUND_VOL;
      source.connect(g);
      g.connect(c.destination);
      source.start();
    } catch {
      fallback();
    }
  };
}

// Completar: dos notas ascendentes (alegre). Quitar/eliminar: dos notas
// DESCENDENTES (deshacer). Respaldos sintetizados con el mismo gesto.
export const playCheck = makeSamplePlayer('/sounds/check.mp3', () => {
  blip(660, 0.1, 0.16);
  window.setTimeout(() => blip(990, 0.12, 0.14), 55);
});
export const playRemove = makeSamplePlayer('/sounds/uncheck.mp3', () => {
  blip(523, 0.1, 0.14);
  window.setTimeout(() => blip(392, 0.12, 0.12), 55);
});

// Desbloqueo/precarga: en el PRIMER gesto del usuario resumimos el AudioContext
// (requisito de iOS/Chrome) y empezamos a decodificar los samples, así para el
// momento del swipe ya están listos y suenan sin bloqueos.
if (typeof window !== 'undefined') {
  const warm = () => {
    getCtx(); // crea/resume el contexto dentro del gesto
    loadSamples();
  };
  const opts: AddEventListenerOptions = { once: true, passive: true };
  window.addEventListener('pointerdown', warm, opts);
  window.addEventListener('touchstart', warm, opts);
  window.addEventListener('keydown', warm, opts);
  // También intentamos precargar al cargar el módulo (el contexto puede quedar
  // "suspended" hasta el gesto, pero decodeAudioData igual funciona).
  loadSamples();
}

// Palomear = pop de completado; desmarcar = sonido de quitar (descendente).
export function playToggle(checked: boolean): void {
  if (checked) {
    playCheck();
  } else {
    playRemove();
  }
}
