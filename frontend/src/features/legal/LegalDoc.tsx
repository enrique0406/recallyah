import { Fragment, type ReactNode } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { getLegalDocs, type Bloque } from './content';

// Renderer DOM de los textos legales del web. La data vive en ./content.ts, que es un
// espejo VERBATIM de packages/core/src/legal.ts (@recallyah/core) — la misma fuente que
// pinta la app móvil. Este repo (recallyah) no está en el monorepo, así que no puede
// importar el paquete; el espejo se mantiene a mano. Regla: si cambia la política, se
// edita legal.ts en core y se copia acá tal cual (un `diff` de los dos archivos debe
// dar vacío). Para cambiar el texto se toca la data, nunca este renderer.

export type DocId = 'privacidad' | 'terminos' | 'reembolsos';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Negrita inline: **así**. Mismo parser de dos líneas que el móvil — el texto legal no
// usa ningún otro formato, no vale una librería de markdown entera.
// Si el tramo en negrita es un correo, además se vuelve un mailto: es lo que el web
// hacía antes de unificar los textos, y en un navegador un correo clickeable se espera.
function RichText({ texto }: { texto: string }) {
  return (
    <>
      {texto.split('**').map((parte, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{parte}</Fragment>;
        if (EMAIL.test(parte)) {
          return (
            <strong key={i}>
              <a href={`mailto:${parte}`}>{parte}</a>
            </strong>
          );
        }
        return <strong key={i}>{parte}</strong>;
      })}
    </>
  );
}

/**
 * Documento legal del web, renderizado desde ./content (espejo de @recallyah/core): la
 * MISMA fuente que la app. Antes cada superficie tenía su copia y el web se quedó meses
 * afirmando que no compartíamos datos con terceros cuando el asistente ya mandaba texto
 * y audio a OpenAI. Para cambiar el texto, se toca la data, no esto.
 */
export default function LegalDoc({ doc }: { doc: DocId }) {
  const { lang } = useLanguage();
  const { bloques } = getLegalDocs(lang)[doc];
  const salida: ReactNode[] = [];

  // Los `li` vienen sueltos en la data (plana, para que RN la recorra igual). En HTML
  // una lista necesita su <ul>, así que agrupamos las corridas de `li` consecutivas.
  for (let i = 0; i < bloques.length; i++) {
    const b: Bloque = bloques[i];

    if (b.tipo === 'li') {
      const items: Bloque[] = [];
      while (i < bloques.length && bloques[i].tipo === 'li') items.push(bloques[i++]);
      i--;
      salida.push(
        <ul key={i}>
          {items.map((li, j) => (
            <li key={j}>
              <RichText texto={li.texto} />
            </li>
          ))}
        </ul>,
      );
    } else if (b.tipo === 'h') {
      salida.push(<h3 key={i}>{b.texto}</h3>);
    } else if (b.tipo === 'meta') {
      salida.push(
        <p key={i} className="legal-meta">
          {b.texto}
        </p>,
      );
    } else {
      salida.push(
        <p key={i}>
          <RichText texto={b.texto} />
        </p>,
      );
    }
  }

  return <div className="legal">{salida}</div>;
}
