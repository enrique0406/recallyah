import type { Cta, Note, Title } from '../content/types';
import { waLink } from '../contact';
import WhatsAppIcon from '../WhatsAppIcon';
import Icon from './Icon';
import { SHOTS, type ShotKey } from './shots';

// Piezas compartidas por las secciones de /gimnasios.

type ButtonVariant = 'light' | 'plum' | 'link';

export function Button({
  cta,
  waText,
  variant = 'plum',
  size = 'md',
}: {
  cta: Cta;
  waText?: string;
  variant?: ButtonVariant;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const cls = `gb-btn gb-btn--${variant} gb-btn--${size}`;
  if (cta.whatsapp) {
    return (
      <a className={cls} href={waLink(waText ?? '')} target="_blank" rel="noreferrer">
        <WhatsAppIcon />
        {cta.short ? (
          <>
            <span className="gb-btn-long">{cta.label}</span>
            <span className="gb-btn-short">{cta.short}</span>
          </>
        ) : (
          cta.label
        )}
      </a>
    );
  }
  return (
    <a className={cls} href={cta.href}>
      {cta.short ? (
        <>
          <span className="gb-btn-long">{cta.label}</span>
          <span className="gb-btn-short">{cta.short}</span>
        </>
      ) : (
        cta.label
      )}
      <Icon name="arrow" />
    </a>
  );
}

/** Título en dos tonos: la parte `accent` va en el color de acento. */
export function Heading({
  as: Tag = 'h2',
  t,
  br = false,
  className,
}: {
  as?: 'h1' | 'h2' | 'h3';
  t: Title;
  br?: boolean;
  className?: string;
}) {
  return (
    <Tag className={className}>
      {t.title}
      {t.accent && (
        <>
          {br ? <br /> : ' '}
          <em>{t.accent}</em>
        </>
      )}
    </Tag>
  );
}

export function Shot({ shot, alt, eager = false }: { shot: ShotKey; alt: string; eager?: boolean }) {
  return (
    <img
      src={SHOTS[shot]}
      alt={alt}
      width={1600}
      height={1000}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

/** Tarjetita flotante con ícono (avisos del panel). */
export function NoteCard({ note, className = '' }: { note: Note; className?: string }) {
  return (
    <div className={`gb-note ${className}`}>
      <span className={`gb-note-ico gb-tone--${note.tone}`}>
        <Icon name={note.icon} />
      </span>
      <span>
        <b>{note.title}</b>
        <small>{note.detail}</small>
      </span>
    </div>
  );
}
