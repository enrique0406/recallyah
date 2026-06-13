// Chirrido del gecko con Web Audio (sin archivos). Solo suena tras un gesto del
// usuario (autoplay-policy); el host lo habilita cuando el usuario lo permite.
let actx: AudioContext | null = null;

export function chirp(delaySec = 0, pitch = 1): void {
  if (typeof AudioContext === 'undefined') return;
  try {
    actx = actx ?? new AudioContext();
    // Si el contexto quedó suspendido (política de autoplay), intentar reanudar.
    if (actx.state === 'suspended') void actx.resume();
    const t = actx.currentTime + delaySec;
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(660 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(1180 * pitch, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g);
    g.connect(actx.destination);
    o.start(t);
    o.stop(t + 0.25);
  } catch {
    // nunca debe romper la UI
  }
}
