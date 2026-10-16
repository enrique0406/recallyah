// Ilustraciones de línea gruesa para la sección de beneficios. Colores por
// clase (ver .gb-il-* en gym.css) para que sigan la paleta.
const ILLUSTRATIONS = {
  phone: (
    <>
      <path d="M30 18l4 8 8 4-8 4-4 8-4-8-8-4 8-4z" className="gb-il-spark" />
      <rect x="70" y="14" width="62" height="112" rx="12" className="gb-il-dark" />
      <rect x="76" y="24" width="50" height="94" rx="7" className="gb-il-paper" />
      <rect x="82" y="34" width="38" height="10" rx="3" className="gb-il-wine" />
      <rect x="82" y="52" width="38" height="8" rx="3" className="gb-il-soft" />
      <rect x="82" y="66" width="38" height="8" rx="3" className="gb-il-soft" />
      <rect x="82" y="80" width="26" height="8" rx="3" className="gb-il-soft" />
      <circle cx="132" cy="100" r="16" className="gb-il-green" />
      <path d="M125 100l5 5 9-10" className="gb-il-tick" />
      <path d="M168 40l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" className="gb-il-spark2" />
    </>
  ),
  card: (
    <>
      <rect x="40" y="44" width="110" height="70" rx="10" className="gb-il-dark" />
      <rect x="40" y="58" width="110" height="12" className="gb-il-gold" />
      <rect x="52" y="84" width="34" height="8" rx="3" className="gb-il-soft" />
      <circle cx="146" cy="44" r="22" className="gb-il-paper-stroke" />
      <path d="M137 44l6 6 12-13" className="gb-il-tick gb-il-tick--wine" />
      <path d="M30 24l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" className="gb-il-spark" />
    </>
  ),
  calendar: (
    <>
      <rect x="40" y="22" width="120" height="100" rx="12" className="gb-il-paper-stroke" />
      <rect x="40" y="22" width="120" height="22" rx="12" className="gb-il-wine" />
      <rect x="52" y="56" width="28" height="18" rx="4" className="gb-il-soft" />
      <rect x="86" y="56" width="28" height="18" rx="4" className="gb-il-dark-fill" />
      <rect x="120" y="56" width="28" height="18" rx="4" className="gb-il-soft" />
      <rect x="52" y="84" width="28" height="18" rx="4" className="gb-il-gold" />
      <rect x="86" y="84" width="28" height="18" rx="4" className="gb-il-soft" />
      <path d="M172 30l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" className="gb-il-spark2" />
    </>
  ),
} as const;

export type IllustrationName = keyof typeof ILLUSTRATIONS;

export default function Illustration({ name }: { name: IllustrationName }) {
  return (
    <svg className="gb-illus" viewBox="0 0 200 140" aria-hidden="true">
      {ILLUSTRATIONS[name]}
    </svg>
  );
}
