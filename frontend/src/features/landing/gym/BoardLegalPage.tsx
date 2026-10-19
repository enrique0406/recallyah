import { Fragment, useEffect } from 'react';
import { Link } from 'react-router-dom';
import BoardLogo from './sections/BoardLogo';
import {
  PRIVACY,
  PRIVACY_TITLE,
  TERMS,
  TERMS_TITLE,
  TERMS_UPDATED,
  TERMS_VERSION,
  type TermsBlock,
} from './legal/board';
import './board-legal.css';

// Términos y política de Recallyah Board (gimnasios). Documentos APARTE de los de
// la app personal de Recallyah (/legal/terminos y /legal/privacidad).
// Rutas: /board/terminos y /board/privacidad. Gemelo de recallyah-gym/src/lib/terms.ts.

function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}

function groups(blocks: TermsBlock[]) {
  const out: Array<TermsBlock | { t: 'ul'; items: string[] }> = [];
  for (const b of blocks) {
    const last = out[out.length - 1];
    if (b.t === 'li') {
      if (last && last.t === 'ul') last.items.push(b.text);
      else out.push({ t: 'ul', items: [b.text] });
    } else out.push(b);
  }
  return out;
}

export default function BoardLegalPage({ doc }: { doc: 'terminos' | 'privacidad' }) {
  const isTerms = doc === 'terminos';
  const title = isTerms ? TERMS_TITLE : PRIVACY_TITLE;
  const blocks = isTerms ? TERMS : PRIVACY;

  useEffect(() => {
    const prev = document.title;
    document.title = title;
    window.scrollTo(0, 0);
    return () => {
      document.title = prev;
    };
  }, [title]);

  return (
    <div className="bl">
      <header className="bl-head">
        <BoardLogo />
        <Link to="/board/gimnasios">Volver</Link>
      </header>
      <main className="bl-main">
        <h1>{title}</h1>
        <p className="bl-meta">
          Versión {TERMS_VERSION} · Última actualización: {TERMS_UPDATED}
        </p>
        {groups(blocks).map((b, i) => {
          if (b.t === 'h') return <h2 key={i}>{b.text}</h2>;
          if (b.t === 'ul')
            return (
              <ul key={i}>
                {b.items.map((it) => (
                  <li key={it}>
                    <Rich text={it} />
                  </li>
                ))}
              </ul>
            );
          return (
            <p key={i}>
              <Rich text={b.text} />
            </p>
          );
        })}
        <nav className="bl-other" aria-label="Otros documentos">
          {isTerms ? <Link to="/board/privacidad">Política de Privacidad de Recallyah Board</Link> : <Link to="/board/terminos">Términos y Condiciones de Recallyah Board</Link>}
          <Link to="/">Recallyah para personas</Link>
        </nav>
      </main>
    </div>
  );
}
