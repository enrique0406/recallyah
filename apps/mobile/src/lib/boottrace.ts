// Trazado de arranque: mapea, con tiempos reales, qué pasa desde que aparece el
// ícono + título de Recallyah (el BootSplash) hasta que la app queda usable.
// El ancla t0 = primer `bootMark` (lo dispara el BootSplash al hacerse visible).
// Cada marca imprime el delta contra t0, así se lee como un timeline. Sólo en dev.
let t0: number | null = null;
let last = 0;

export function bootMark(label: string): void {
  if (!__DEV__) return;
  const now = Date.now();
  if (t0 === null) {
    t0 = now;
    last = now;
  }
  const since = now - t0;
  const delta = now - last;
  last = now;
  // Formato: ⏱ [+total | Δparcial] etiqueta  → fácil de grepear por "⏱".
  console.log(
    `⏱ [+${String(since).padStart(5)}ms | Δ${String(delta).padStart(5)}ms] ${label}`,
  );
}
