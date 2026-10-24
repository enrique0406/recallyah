import { useEffect, useMemo } from 'react';
import BoardLogo from './sections/BoardLogo';
import { waLink } from './contact';
import LegalView, { type LegalData, type LegalSection } from './LegalView';
import { slug } from './slug';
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

// Términos y política de Recallyah Board (gimnasios). Documentos APARTE de los de
// la app personal de Recallyah (/legal/terminos y /legal/privacidad).
// Rutas: /board/terminos y /board/privacidad. Gemelo de recallyah-gym/src/lib/terms.ts.

/** Separa el documento en la introducción y las secciones (un `h` abre una sección). */
function split(blocks: TermsBlock[]): { lead: string[]; sections: LegalSection[] } {
  const lead: string[] = [];
  const sections: LegalSection[] = [];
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

  const data: LegalData = useMemo(() => {
    const { lead, sections } = split(isTerms ? TERMS : PRIVACY);
    return {
      kicker: 'Recallyah Board · Para gimnasios',
      title,
      pills: [`Versión ${TERMS_VERSION}`, `Actualizado el ${TERMS_UPDATED}`],
      lead,
      sections,
    };
  }, [isTerms, title]);

  useEffect(() => {
    const prev = document.title;
    document.title = title;
    return () => {
      document.title = prev;
    };
  }, [title]);

  return (
    <LegalView
      data={data}
      brand={<BoardLogo light />}
      nav={[
        { label: 'Términos', to: '/board/terminos', active: isTerms },
        { label: 'Privacidad', to: '/board/privacidad', active: !isTerms },
        { label: 'Volver', to: '/board/gimnasios', back: true },
      ]}
      help={{
        title: '¿Tiene dudas sobre este documento?',
        text: `Le respondemos por WhatsApp o por correo (${TERMS_CONTACT_EMAIL}).`,
        cta: 'Escribirnos',
        href: waLink('Hola, tengo una duda sobre los documentos de Recallyah Board.'),
      }}
      footerLinks={[
        isTerms ? { label: 'Ver la Política de Privacidad →', to: '/board/privacidad' } : { label: 'Ver los Términos y Condiciones →', to: '/board/terminos' },
        { label: 'Recallyah para personas', to: '/' },
      ]}
    />
  );
}
