import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './gym.css';
import './board-legal.css';

// Vista compartida de los documentos legales (términos, privacidad, reembolsos).
// La usan Recallyah Board (/board/*) y Recallyah para personas (/legal/*): mismo
// diseño, distinta marca y distinto texto. Sin lógica de contenido: solo pinta.

export interface LegalSection {
  id: string;
  title: string;
  /** Párrafos y listas ya agrupados (los `li` seguidos van en una sola lista). */
  body: Array<{ p: string } | { ul: string[] }>;
}

export interface LegalData {
  kicker: string;
  title: string;
  /** Datos de la portada (versión, fecha…). */
  pills: string[];
  lead: string[];
  sections: LegalSection[];
}

export interface LegalViewProps {
  data: LegalData;
  brand: ReactNode;
  /** Enlaces de la barra (documentos y "Volver"); el activo va subrayado. */
  nav: { label: string; to: string; active?: boolean; back?: boolean }[];
  /** Extra a la derecha de la barra (selector de idioma). */
  barExtra?: ReactNode;
  help?: { title: string; text: string; cta: string; href: string };
  footerLinks: { label: string; to: string }[];
  /** Texto del índice. */
  tocLabel?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** **negrita** inline; si el tramo en negrita es un correo, además es un mailto. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        if (EMAIL.test(part)) {
          return (
            <strong key={i}>
              <a href={`mailto:${part}`}>{part}</a>
            </strong>
          );
        }
        return <strong key={i}>{part}</strong>;
      })}
    </>
  );
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export default function LegalView({ data, brand, nav, barExtra, help, footerLinks, tocLabel = 'Contenido' }: LegalViewProps) {
  const { sections } = data;
  const [active, setActive] = useState(sections[0]?.id ?? '');
  const tocRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    document.body.classList.add('gb-theme');
    window.scrollTo(0, 0);
    return () => document.body.classList.remove('gb-theme');
  }, []);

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
          {brand}
          <nav aria-label="Documentos">
            {nav.map((n) => (
              <Link key={n.to + n.label} to={n.to} className={n.back ? 'bl-back' : n.active ? 'is-on' : undefined}>
                {n.label}
              </Link>
            ))}
            {barExtra}
          </nav>
        </div>
      </header>

      <section className="bl-hero">
        <div className="bl-hero-glow" aria-hidden="true" />
        <p className="bl-kicker">{data.kicker}</p>
        <h1>{data.title}</h1>
        {data.pills.length > 0 && (
          <p className="bl-meta">
            {data.pills.map((p) => (
              <span key={p}>{p}</span>
            ))}
          </p>
        )}
      </section>

      <div className="bl-layout">
        <aside className="bl-toc" aria-label={tocLabel}>
          <details ref={tocRef} className="bl-toc-m">
            <summary>{tocLabel}</summary>
            {toc}
          </details>
          <div className="bl-toc-d">
            <b>{tocLabel}</b>
            {toc}
          </div>
        </aside>

        <article className="bl-doc">
          {data.lead.map((t) => (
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

          {help && (
            <aside className="bl-help">
              <div>
                <b>{help.title}</b>
                <p>{help.text}</p>
              </div>
              <a className="gb-btn gb-btn--plum gb-btn--md" href={help.href} target="_blank" rel="noreferrer">
                {help.cta}
              </a>
            </aside>
          )}

          <nav className="bl-other" aria-label="Otros documentos">
            {footerLinks.map((l) => (
              <Link key={l.to} to={l.to}>
                {l.label}
              </Link>
            ))}
          </nav>
        </article>
      </div>
    </div>
  );
}
