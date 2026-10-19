import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import BoardLogo from './sections/BoardLogo';
import WhatsAppIcon from './WhatsAppIcon';
import { waLink } from './contact';
import {
  PRIVACY,
  PRIVACY_TITLE,
  TERMS,
  TERMS_CONTACT_EMAIL,
  TERMS_TITLE,
  TERMS_UPDATED,
  TERMS_VERSION,
  type TermsBlock,
} from './legal/board';
import './gym.css';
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

interface Section {
  id: string;
  title: string;
  /** Párrafos y listas ya agrupados (los `li` seguidos van en una sola lista). */
  body: Array<{ p: string } | { ul: string[] }>;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Separa el documento en la introducción y las secciones (un `h` abre una sección). */
function split(blocks: TermsBlock[]): { lead: string[]; sections: Section[] } {
  const lead: string[] = [];
  const sections: Section[] = [];
  for (const b of blocks) {
    if (b.t === 'h') {
      sections.push({ id: slug(b.text), title: b.text, body: [] });
      continue;
    }
    const cur = sections[sections.length - 1];
    if (!cur) {
      if (b.t === 'p') lead.push(b.text);
      continue;
    }
    if (b.t === 'li') {
      const last = cur.body[cur.body.length - 1];
      if (last && 'ul' in last) last.ul.push(b.text);
      else cur.body.push({ ul: [b.text] });
    } else cur.body.push({ p: b.text });
  }
  return { lead, sections };
}

export default function BoardLegalPage({ doc }: { doc: 'terminos' | 'privacidad' }) {
  const isTerms = doc === 'terminos';
  const title = isTerms ? TERMS_TITLE : PRIVACY_TITLE;
  const { lead, sections } = useMemo(() => split(isTerms ? TERMS : PRIVACY), [isTerms]);
  const [active, setActive] = useState(sections[0]?.id ?? '');
  const tocRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const prev = document.title;
    document.title = title;
    document.body.classList.add('gb-theme');
    window.scrollTo(0, 0);
    return () => {
      document.title = prev;
      document.body.classList.remove('gb-theme');
    };
  }, [title]);

  // Resalta en el índice la sección que se está leyendo.
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-90px 0px -65% 0px' },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [sections]);

  const toc = (
    <ol>
      {sections.map((s, i) => (
        <li key={s.id}>
          <a href={`#${s.id}`} className={active === s.id ? 'is-active' : undefined} onClick={() => tocRef.current?.removeAttribute('open')}>
            <span>{i + 1}</span>
            {s.title}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="gb bl">
      <header className="bl-bar">
        <div className="bl-bar-in">
          <BoardLogo light />
          <nav aria-label="Documentos">
            <Link to="/board/terminos" className={isTerms ? 'is-on' : undefined}>
              Términos
            </Link>
            <Link to="/board/privacidad" className={!isTerms ? 'is-on' : undefined}>
              Privacidad
            </Link>
            <Link to="/board/gimnasios" className="bl-back">
              Volver
            </Link>
          </nav>
        </div>
      </header>

      <section className="bl-hero">
        <div className="bl-hero-glow" aria-hidden="true" />
        <p className="bl-kicker">Recallyah Board · Para gimnasios</p>
        <h1>{title}</h1>
        <p className="bl-meta">
          <span>Versión {TERMS_VERSION}</span>
          <span>Actualizado el {TERMS_UPDATED}</span>
        </p>
      </section>

      <div className="bl-layout">
        <aside className="bl-toc" aria-label="Contenido">
          <details ref={tocRef} className="bl-toc-m">
            <summary>Contenido</summary>
            {toc}
          </details>
          <div className="bl-toc-d">
            <b>Contenido</b>
            {toc}
          </div>
        </aside>

        <article className="bl-doc">
          {lead.map((t) => (
            <p key={t} className="bl-lead">
              <Rich text={t} />
            </p>
          ))}
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="bl-sec">
              <h2>
                <span>{i + 1}</span>
                {s.title}
              </h2>
              {s.body.map((b, j) =>
                'ul' in b ? (
                  <ul key={j}>
                    {b.ul.map((it) => (
                      <li key={it}>
                        <Rich text={it} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p key={j}>
                    <Rich text={b.p} />
                  </p>
                ),
              )}
            </section>
          ))}

          <aside className="bl-help">
            <div>
              <b>¿Tiene dudas sobre este documento?</b>
              <p>Le respondemos por WhatsApp o por correo ({TERMS_CONTACT_EMAIL}).</p>
            </div>
            <a className="gb-btn gb-btn--plum gb-btn--md" href={waLink('Hola, tengo una duda sobre los documentos de Recallyah Board.')} target="_blank" rel="noreferrer">
              <WhatsAppIcon />
              Escribirnos
            </a>
          </aside>

          <nav className="bl-other" aria-label="Otros documentos">
            {isTerms ? <Link to="/board/privacidad">Ver la Política de Privacidad →</Link> : <Link to="/board/terminos">Ver los Términos y Condiciones →</Link>}
            <Link to="/">Recallyah para personas</Link>
          </nav>
        </article>
      </div>
    </div>
  );
}
