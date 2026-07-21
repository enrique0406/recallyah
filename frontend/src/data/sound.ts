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

// --- Monedas acumulándose -------------------------------------------------
//
// Un "tin" por moneda que aterriza, subiendo de tono. Sintetizado, no un
// archivo: son hasta 12 disparos en medio segundo y bajar un mp3 para eso es
// desproporcionado.
//
// Se programa contra el RELOJ del AudioContext, no con setTimeout: los timers
// de JS se desalinean bajo carga y un arpegio desparejo suena a error, no a
// premio.
//
// Escala PENTATÓNICA MAYOR (0-2-4-7-9): cualquier subconjunto suena consonante,
// así que la secuencia queda "bien" con 5 monedas o con 12. Con una escala
// cromática, 12 tonos seguidos suenan a alarma.
const PENTA = [0, 2, 4, 7, 9];
const COIN_BASE = 1046.5; // Do6 — brillante sin llegar a chillón

function coinTing(c: AudioContext, cuando: number, semitonos: number): void {
  const freq = COIN_BASE * Math.pow(2, semitonos / 12);
  const o = c.createOscillator();
  const g = c.createGain();
  // Triangular: tiene armónicos (suena metálico, a moneda) pero no los ásperos
  // de una cuadrada, que con 12 repeticiones cansa.
  o.type = 'triangle';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, cuando);
  g.gain.linearRampToValueAtTime(0.09, cuando + 0.006); // ataque casi seco
  g.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.18);
  o.connect(g);
  g.connect(c.destination);
  o.start(cuando);
  o.stop(cuando + 0.2);
}

/**
 * Chorro de monedas cayendo.
 * @param cantidad cuántos tines
 * @param stagger separación en ms — la misma que usa la animación
 * @param retraso ms antes del primer tin: lo que tarda una moneda en LLEGAR.
 *   Sin esto el sonido suena cuando salen y la imagen va medio segundo atrás.
 */
export function playCoinBurst(cantidad: number, stagger = 45, retraso = 0): void {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  try {
    const t0 = c.currentTime + 0.02 + retraso / 1000;
    for (let i = 0; i < cantidad; i++) {
      // Sube por la pentatónica y salta de octava al terminar la vuelta, pero
      // se planta en la segunda: más arriba se vuelve molesto.
      const vuelta = Math.min(2, Math.floor(i / PENTA.length));
      const semitonos = PENTA[i % PENTA.length] + 12 * vuelta;
      coinTing(c, t0 + (i * stagger) / 1000, semitonos);
    }
  } catch {
    /* ignore */
  }
}

// Palomear = pop de completado; desmarcar = sonido de quitar (descendente).
export function playToggle(checked: boolean): void {
  if (checked) {
    playCheck();
  } else {
    playRemove();
  }
}
