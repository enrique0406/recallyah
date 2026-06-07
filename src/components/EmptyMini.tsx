import type { ReactNode } from 'react';

// Empty-state chico y amistoso: el ícono de la IA de la app + un texto.
// Se usa en secciones vacías (calendario sin eventos, sin hábitos, etc.).
export default function EmptyMini({ children }: { children: ReactNode }) {
  return (
    <div className="empty-mini">
      <img src="/chatbot-icon.png" alt="" aria-hidden="true" className="empty-mini__img" />
      <div className="empty-mini__text">{children}</div>
    </div>
  );
}
