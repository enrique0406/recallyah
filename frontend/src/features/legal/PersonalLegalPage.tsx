import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import logoMark from '@/assets/landing/logo-mark.webp';
import { useLanguage } from '@/i18n/LanguageContext';
import LanguageSwitcher from '@/i18n/LanguageSwitcher';
import LegalView, { type LegalData, type LegalSection } from '@/features/landing/gym/LegalView';
import { slug } from '@/features/landing/gym/slug';
import { CONTACTO, getLegalDocs, type Bloque, type Lang } from './content';

// Términos, privacidad y reembolsos de Recallyah (personas), con el mismo diseño que
// los de Recallyah Board. El TEXTO sigue viniendo de ./content (espejo de
// @recallyah/core); acá solo se acomoda: introducción, secciones y datos de portada.
// Los de gimnasios son otros documentos (/board/terminos y /board/privacidad).

export type PersonalDoc = 'terminos' | 'privacidad' | 'reembolsos';

const UI: Record<Lang, { terminos: string; privacidad: string; reembolsos: string; back: string; toc: string; helpTitle: string; helpText: string; helpCta: string; board: string }> = {
  es: { terminos: 'Términos', privacidad: 'Privacidad', reembolsos: 'Reembolsos', back: 'Volver', toc: 'Contenido', helpTitle: '¿Tenés dudas sobre este documento?', helpText: 'Escribinos y te respondemos.', helpCta: 'Escribirnos', board: 'Recallyah Board, para gimnasios' },
  en: { terminos: 'Terms', privacidad: 'Privacy', reembolsos: 'Refunds', back: 'Back', toc: 'Contents', helpTitle: 'Questions about this document?', helpText: 'Write to us and we will answer.', helpCta: 'Contact us', board: 'Recallyah Board, for gyms' },
  pt: { terminos: 'Termos', privacidad: 'Privacidade', reembolsos: 'Reembolsos', back: 'Voltar', toc: 'Conteúdo', helpTitle: 'Dúvidas sobre este documento?', helpText: 'Escreva para nós e responderemos.', helpCta: 'Falar com a gente', board: 'Recallyah Board, para academias' },
  fr: { terminos: 'Conditions', privacidad: 'Confidentialité', reembolsos: 'Remboursements', back: 'Retour', toc: 'Sommaire', helpTitle: 'Des questions sur ce document ?', helpText: 'Écrivez-nous, nous vous répondrons.', helpCta: 'Nous écrire', board: 'Recallyah Board, pour les salles de sport' },
  de: { terminos: 'Bedingungen', privacidad: 'Datenschutz', reembolsos: 'Rückerstattungen', back: 'Zurück', toc: 'Inhalt', helpTitle: 'Fragen zu diesem Dokument?', helpText: 'Schreiben Sie uns, wir antworten.', helpCta: 'Kontakt', board: 'Recallyah Board, für Fitnessstudios' },
};

/** Documento plano (p / h / li / meta) → introducción, secciones y datos de portada. */
function split(bloques: Bloque[]): { lead: string[]; sections: LegalSection[]; pills: string[] } {
  const lead: string[] = [];
  const sections: LegalSection[] = [];
  const pills: string[] = [];
  for (const b of bloques) {
    if (b.tipo === 'meta') {
      // La primera línea "meta" es la fecha; la última es la firma de la marca.
      if (pills.length === 0 && sections.length === 0) pills.push(b.texto);
      continue;
    }
    if (b.tipo === 'h') {
      sections.push({ id: slug(b.texto) || `s${sections.length + 1}`, title: b.texto, body: [] });
      continue;
    }
    const cur = sections[sections.length - 1];
    if (!cur) {
      if (b.tipo === 'p') lead.push(b.texto);
      continue;
    }
    if (b.tipo === 'li') {
      const last = cur.body[cur.body.length - 1];
      if (last && 'ul' in last) last.ul.push(b.texto);
      else cur.body.push({ ul: [b.texto] });
    } else cur.body.push({ p: b.texto });
  }
  return { lead, sections, pills };
}

function PersonalLogo() {
  return (
    <Link to="/" className="gb-logo gb-logo--light" aria-label="Recallyah">
      <img src={logoMark} alt="" width={28} height={34} />
      <span>Recallyah</span>
    </Link>
  );
}

export default function PersonalLegalPage({ doc }: { doc: PersonalDoc }) {
  const { lang } = useLanguage();
  const t = UI[lang] ?? UI.es;
  const documento = getLegalDocs(lang)[doc];

  const data: LegalData = useMemo(() => {
    const { lead, sections, pills } = split(documento.bloques);
    return { kicker: 'Recallyah · Legal', title: documento.titulo, pills, lead, sections };
  }, [documento]);

  useEffect(() => {
    const prev = document.title;
    document.title = `${documento.titulo} · Recallyah`;
    return () => {
      document.title = prev;
    };
  }, [documento.titulo]);

  const others = (['terminos', 'privacidad', 'reembolsos'] as const).filter((d) => d !== doc);

  return (
    <LegalView
      data={data}
      brand={<PersonalLogo />}
      barExtra={<LanguageSwitcher variant="dark" />}
      tocLabel={t.toc}
      nav={[
        { label: t.terminos, to: '/legal/terminos', active: doc === 'terminos' },
        { label: t.privacidad, to: '/legal/privacidad', active: doc === 'privacidad' },
        { label: t.reembolsos, to: '/legal/reembolsos', active: doc === 'reembolsos' },
        { label: t.back, to: '/', back: true },
      ]}
      help={{ title: t.helpTitle, text: `${t.helpText} ${CONTACTO}`, cta: t.helpCta, href: `mailto:${CONTACTO}` }}
      footerLinks={[
        ...others.map((d) => ({ label: `${t[d]} →`, to: `/legal/${d}` })),
        { label: t.board, to: '/board/gimnasios' },
      ]}
    />
  );
}
