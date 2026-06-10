import { Fragment } from 'react';
import { Check } from '@/shared/ui/icons';

// Markdown-lite (§6.5):
//   "- "   → viñeta
//   "[] "  → checkbox (vacío)   /  "[x] " → checkbox marcado
//   "# "   → encabezado
//   "**texto**" → negrita
//
// Si se pasa onToggleLine, los checkboxes son interactivos (marcan/desmarcan
// reescribiendo esa línea del texto).

interface Props {
  body: string;
  onToggleLine?: (lineIndex: number) => void;
}

// Render inline de **negrita**.
function inline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) {
      return <strong key={i}>{p.slice(2, -2)}</strong>;
    }
    return <Fragment key={i}>{p}</Fragment>;
  });
}

// eslint-disable-next-line react-refresh/only-export-components -- helper junto al componente
export function toggleCheckboxLine(body: string, lineIndex: number): string {
  const lines = body.split('\n');
  const line = lines[lineIndex];
  if (line == null) return body;
  if (/^\s*\[x\]\s/i.test(line)) {
    lines[lineIndex] = line.replace(/\[x\]/i, '[]');
  } else if (/^\s*\[\]\s/.test(line)) {
    lines[lineIndex] = line.replace('[]', '[x]');
  }
  return lines.join('\n');
}

export default function MarkdownLite({ body, onToggleLine }: Props) {
  const lines = body.split('\n');
  const out: React.ReactNode[] = [];
  let bullets: React.ReactNode[] = [];

  const flushBullets = () => {
    if (bullets.length) {
      out.push(<ul key={`ul-${out.length}`}>{bullets}</ul>);
      bullets = [];
    }
  };

  lines.forEach((raw, i) => {
    const line = raw;
    const checkbox = line.match(/^\s*\[(x| )?\]\s(.*)$/i);
    if (checkbox) {
      flushBullets();
      const checked = (checkbox[1] || '').toLowerCase() === 'x';
      out.push(
        <div
          key={i}
          className={`todo ${checked ? 'checked' : ''}`}
          onClick={() => onToggleLine?.(i)}
          role={onToggleLine ? 'button' : undefined}
        >
          <span className="box">{checked && <Check />}</span>
          <span className="txt">{inline(checkbox[2])}</span>
        </div>,
      );
      return;
    }
    if (/^#\s/.test(line)) {
      flushBullets();
      out.push(<h1 key={i}>{inline(line.replace(/^#\s/, ''))}</h1>);
      return;
    }
    if (/^-\s/.test(line)) {
      bullets.push(<li key={i}>{inline(line.replace(/^-\s/, ''))}</li>);
      return;
    }
    flushBullets();
    if (line.trim() === '') {
      out.push(<p key={i}>&nbsp;</p>);
    } else {
      out.push(<p key={i}>{inline(line)}</p>);
    }
  });
  flushBullets();

  return <div className="md">{out}</div>;
}
