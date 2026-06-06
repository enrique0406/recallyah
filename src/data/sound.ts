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

// Palomear = blip ascendente (alegre); desmarcar = una nota más grave.
export function playToggle(checked: boolean): void {
  if (checked) {
    blip(660, 0.1, 0.16);
    window.setTimeout(() => blip(990, 0.12, 0.14), 55);
  } else {
    blip(440, 0.1, 0.12);
  }
}
