import { Link } from 'react-router-dom';
import type { GymCopy } from '../i18n/types';
import shotInicio from '@/assets/landing/gym/routine-editor.webp';
import { waLink } from './contact';
import WhatsAppIcon from './WhatsAppIcon';
import './gym-teaser.css';

// Franja del landing que presenta Recallyah Board y lleva a /gimnasios.
export default function GymTeaser({ t }: { t: GymCopy }) {
  const c = t.teaser;
  return (
    <section className="gt" id="gimnasios" aria-label={c.ariaLabel}>
      <div className="gt-card lpw-reveal">
        <div className="gt-glow" aria-hidden="true" />
        <div className="gt-copy">
          <span className="gt-eyebrow">
            {c.eyebrow} · <b>Board</b>
          </span>
          <h2>
            {c.title}
            <br />
            <span>{c.titleAccent}</span>
          </h2>
          <p>{c.body}</p>
          <ul className="gt-points">
            {c.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <div className="gt-cta">
            <Link to="/board/gimnasios" className="gt-pill">
              {c.cta}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
            <a className="gt-wa" href={waLink(t.waQuickMessage)} target="_blank" rel="noreferrer">
              <WhatsAppIcon />
              {c.ctaWa}
            </a>
          </div>
        </div>
        <Link to="/board/gimnasios" className="gt-shot" tabIndex={-1} aria-hidden="true">
          <img src={shotInicio} alt={c.shotAlt} loading="lazy" decoding="async" width={1600} height={1000} />
        </Link>
      </div>
    </section>
  );
}
