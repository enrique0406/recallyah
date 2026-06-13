import { useState } from 'react';
import RyCheck from '@/shared/ui/RyCheck';

// Pantalla de DESARROLLO (solo dev): prueba aislada del RyCheck con los cuatro
// modos. Controlado vía onChange para mostrar que la fila puede reaccionar al
// estado (tachado al completar). No se monta en producción.
const EXAMPLES = [
  { max: 1, accent: '#22c55e', label: 'max = 1 · simple' },
  { max: 3, accent: '#5b5bd6', label: 'max = 3 · segmentado' },
  { max: 7, accent: '#ef4444', label: 'max = 7 · segmentado' },
  { max: 15, accent: '#f59e42', label: 'max = 15 · continuo' },
];

function Demo({ max, accent, label }: { max: number; accent: string; label: string }) {
  const [n, setN] = useState(0);
  const done = n >= max;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
      <RyCheck
        max={max}
        accent={accent}
        value={n}
        onChange={(v) => setN(v)}
        onComplete={() => console.info(`[RyCheck] completo max=${max}`)}
        size={84}
      />
      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{label}</div>
      <div
        style={{
          color: 'var(--ink-soft)',
          fontSize: '0.85rem',
          textDecoration: done ? 'line-through' : 'none',
          opacity: done ? 0.6 : 1,
        }}
      >
        {n}/{max}
        {done ? ' · ✓ completo' : ''}
      </div>
    </div>
  );
}

export default function DevRyCheckScreen() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'var(--bg)',
        color: 'var(--ink)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '2.5rem',
        padding: '2.5rem 1.5rem',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <h1 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0 }}>RyCheck — demo (DEV)</h1>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '3rem',
          justifyContent: 'center',
          maxWidth: '40rem',
        }}
      >
        {EXAMPLES.map((ex) => (
          <Demo key={ex.max} {...ex} />
        ))}
      </div>
      <p style={{ color: 'var(--ink-soft)', fontSize: '0.85rem', textAlign: 'center', maxWidth: '28rem' }}>
        Tap = +1 · mantené presionado 450&nbsp;ms = −1 · teclado ↑/Enter/Espacio suman, ↓ resta.
        Probá también el acento, el contador <code>n/N</code>, el pop, el “+1” y el burst al completar.
      </p>
    </div>
  );
}
