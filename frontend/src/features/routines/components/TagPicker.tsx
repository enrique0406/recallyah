import { useEffect, useRef, useState } from 'react';
import { TAG_PALETTE, tagInk, toTagColor } from '@/domain/tags';
import { MAX_TAGS_PRO, useTags } from '@/data/tagStore';
import { useProModal } from '@/data/proModal';
import { FREE_LIMITS, isPro } from '@/shared/pro';
import { Check, TagIco } from '@/shared/ui/icons';

interface Props {
  // Nombres de tag ADJUNTOS a este evento. En creación arranca []; en edición
  // se precarga con item.tags. El componente no muta el evento: avisa por onChange.
  selected: string[];
  onChange: (names: string[]) => void;
}

// Selector de etiquetas del sheet del evento. DOS conceptos distintos y bien
// separados visualmente:
//   · el tag EXISTE en mis 5 (chip presente, en estado "disponible")
//   · el tag está ADJUNTADO a ESTE evento (chip relleno + check)
// Teclear #nuevo crea (color default) si hay cupo. El dot de cada chip abre la
// paleta para recolorear; los colores tomados por otro tag van deshabilitados.
export default function TagPicker({ selected, onChange }: Props) {
  const tags = useTags((s) => s.tags);
  const createTag = useTags((s) => s.createTag);
  const updateTagColor = useTags((s) => s.updateTagColor);

  const [input, setInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [recolor, setRecolor] = useState<string | null>(null); // tag en modo color
  const recolorRef = useRef<HTMLDivElement>(null);
  const newColorRef = useRef<HTMLDivElement>(null);

  // El footer del sheet es sticky y tapa la paleta si queda abajo: al abrirla
  // (recolorear) la traemos a la vista.
  useEffect(() => {
    if (recolor) recolorRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [recolor]);

  const isAttached = (name: string) => selected.includes(name);

  const toggleAttach = (name: string) => {
    setNotice(null);
    onChange(isAttached(name) ? selected.filter((n) => n !== name) : [...selected, name]);
  };

  const attach = (name: string) => {
    if (!isAttached(name)) onChange([...selected, name]);
  };

  // Nombre normalizado que se está escribiendo, y si sería un tag NUEVO con cupo.
  const pending = input.trim().replace(/^#+/, '').trim().toLowerCase();
  const isNewPending = !!pending && !tags.some((t) => t.name === pending) && tags.length < 5;

  // Al empezar a escribir un tag nuevo, traemos los swatches a la vista (footer
  // sticky). Solo dispara cuando cambia de oculto↔visible, no en cada tecla.
  useEffect(() => {
    if (isNewPending) newColorRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [isNewPending]);

  // Crear el tag pendiente con un color elegido (o el primero libre si no se
  // elige). Existe → adjunta. Sin cupo → aviso.
  const createWith = (color?: string) => {
    if (!pending) {
      setInput('');
      return;
    }
    if (tags.some((t) => t.name === pending)) {
      attach(pending);
      setInput('');
      setNotice(null);
      return;
    }
    const res = createTag(pending, color);
    if (res.ok) {
      attach(res.tag.name);
      setInput('');
      setNotice(null);
    } else if (res.reason === 'cap') {
      // Tope del plan gratis → el modal de Pro (igual que al crear el evento 16).
      // Un Pro que llena la paleta sí ve el aviso: ahí no hay nada que vender.
      if (isPro()) {
        setNotice(`Llegaste al máximo de ${MAX_TAGS_PRO} etiquetas (una por color).`);
      } else {
        setNotice(`Llegaste a las ${FREE_LIMITS.tags} etiquetas del plan gratis`);
        useProModal.getState().show();
      }
    } else {
      setInput('');
    }
  };

  const applyColor = (name: string, color: string) => {
    const res = updateTagColor(name, color);
    if (!res.ok && res.reason === 'color-taken') {
      setNotice('Ese color ya está en uso');
    } else {
      setNotice(null);
      setRecolor(null);
    }
  };

  const takenColors = new Set(tags.map((t) => t.color));

  return (
    <div className="field">
      <span className="field-label">
        <TagIco size={14} /> Etiquetas
      </span>

      {tags.length > 0 && (
        <div className="tagpick__chips">
          {tags.map((t) => {
            const on = isAttached(t.name);
            const ink = tagInk(toTagColor(t.color).rgb);
            return (
              <span key={t.name} className={`tagpick-chip ${on ? 'on' : ''}`}>
                <button
                  type="button"
                  className="tagpick-chip__dot"
                  style={{ background: t.color }}
                  onClick={() => setRecolor((r) => (r === t.name ? null : t.name))}
                  aria-label={`Cambiar color de #${t.name}`}
                  aria-expanded={recolor === t.name}
                />
                <button
                  type="button"
                  className="tagpick-chip__label"
                  style={on ? { background: t.color, color: ink } : undefined}
                  onClick={() => toggleAttach(t.name)}
                  aria-pressed={on}
                >
                  {on && <Check className="tagpick-chip__check" />}
                  #{t.name}
                </button>
              </span>
            );
          })}
        </div>
      )}

      <input
        className="tag-input"
        placeholder="Escribí #nueva etiqueta…"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            createWith();
          }
        }}
      />

      {/* Al escribir un tag NUEVO: elegí su color abajo (clic = crear con ese
          color). Enter crea con el primer color libre. */}
      {isNewPending && (
        <div className="tagpick__newcolor" ref={newColorRef}>
          <span className="tagpick__recolor-label">
            Elegí el color de <b>#{pending}</b>
          </span>
          <div className="tag-color__swatches" role="radiogroup" aria-label={`Color de ${pending}`}>
            {TAG_PALETTE.map((c) => {
              const usedByOther = takenColors.has(c.value);
              return (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={false}
                  disabled={usedByOther}
                  className={`tag-color__dot ${usedByOther ? 'is-taken' : ''}`}
                  style={{ background: c.value }}
                  onClick={() => createWith(c.value)}
                  aria-label={usedByOther ? 'Color ya en uso' : `Crear con color ${c.value}`}
                />
              );
            })}
          </div>
        </div>
      )}

      {notice && <p className="tagpick__notice">{notice}</p>}

      {recolor && (
        <div className="tagpick__recolor" ref={recolorRef}>
          <span className="tagpick__recolor-label">
            Color de <b>#{recolor}</b>
          </span>
          <div className="tag-color__swatches" role="radiogroup" aria-label={`Color de ${recolor}`}>
            {TAG_PALETTE.map((c) => {
              const mine = tags.find((t) => t.name === recolor)?.color === c.value;
              const usedByOther = takenColors.has(c.value) && !mine;
              return (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={mine}
                  disabled={usedByOther}
                  className={`tag-color__dot ${mine ? 'on' : ''} ${usedByOther ? 'is-taken' : ''}`}
                  style={{ background: c.value }}
                  onClick={() => applyColor(recolor, c.value)}
                  aria-label={usedByOther ? 'Color ya en uso' : `Color ${c.value}`}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
