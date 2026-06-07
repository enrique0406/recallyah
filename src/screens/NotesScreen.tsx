import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useMotionValue, animate, type PanInfo } from 'framer-motion';
import { useStore } from '../data/store';
import type { Note } from '../domain/types';
import { extractTags } from '../domain/tags';
import TagChip from '../components/TagChip';
import NoteEditor from '../components/NoteEditor';
import { Plus, Search, Trash, X, Pin } from '../components/icons';
import geckoNotas from '../assets/gecko_notas.png';

// ===========================================================================
// Sección de Notas — diseño PORTADO de Recallia (Pr/Recallia):
//   · Escritorio (>=768px): "Espacio 3D" (panel izquierdo + tarjetas flotantes
//     con parallax y profundidad por recencia, rayita de color por nota).
//   · Móvil (<=767px): lista agrupada (Hoy / Esta semana / Antes) con puntito
//     de color, FAB y swipe-para-borrar con deshacer.
// Adaptado a mi modelo Note { body, tag, pinned, createdAt, updatedAt }:
//   título y preview se derivan del body; el color se deriva del id.
// ===========================================================================

// Paleta de notas (coloresFlotantes de Recallia, subconjunto vívido para el
// puntito/firma; sin blanco para que el punto se vea).
const NOTE_COLORS = [
  '#ef4444',
  '#22c55e',
  '#f59e42',
  '#7c3aed',
  '#14b8a6',
  '#64748b',
  '#ec4899',
  '#eab308',
  '#22334a',
];

function noteColor(id: string): string {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return NOTE_COLORS[(h >>> 0) % NOTE_COLORS.length];
}

function stripMd(line: string): string {
  return line
    .replace(/^#+\s*/, '')
    .replace(/^[-*]\s+/, '')
    .replace(/^\[[ xX]?\]\s*/, '')
    .replace(/\*\*/g, '')
    .trim();
}

// Líneas de texto plano del body, tanto si es HTML (TipTap) como markdown-lite.
function bodyLines(body: string): string[] {
  if (/^\s*</.test(body)) {
    const text = body
      .replace(/<\/(p|h1|h2|h3|li|div|br)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
    return text.split('\n').map((l) => l.trim()).filter(Boolean);
  }
  return body.split('\n').map(stripMd).filter((l) => l.length > 0);
}

function deriveTitle(body: string): string {
  return bodyLines(body)[0] || 'Nueva nota';
}

function derivePreview(body: string): string {
  return bodyLines(body).slice(1).join('  ') || 'Sin texto adicional';
}

// Tags de una nota: el campo tag + los #hashtags del cuerpo.
function tagsOf(n: Note): string[] {
  const s = new Set<string>();
  if (n.tag) s.add(n.tag.toLowerCase());
  extractTags(n.body).forEach((t) => s.add(t));
  return [...s];
}

// ¿La nota coincide con la búsqueda? (texto del cuerpo o tags)
function matchesQuery(n: Note, q: string): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  if (bodyLines(n.body).join(' ').toLowerCase().includes(needle)) return true;
  return tagsOf(n).some((t) => t.includes(needle));
}

function relTime(iso: string): string {
  const d = new Date(iso).getTime();
  const s = Math.round((Date.now() - d) / 1000);
  const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
  if (Math.abs(s) < 60) return 'ahora';
  const m = Math.round(s / 60);
  if (Math.abs(m) < 60) return rtf.format(-m, 'minute');
  const h = Math.round(s / 3600);
  if (Math.abs(h) < 24) return rtf.format(-h, 'hour');
  const day = Math.round(s / 86400);
  if (Math.abs(day) < 30) return rtf.format(-day, 'day');
  return rtf.format(-Math.round(s / 2592000), 'month');
}

type GroupKey = 'today' | 'week' | 'earlier';
function groupOf(iso: string): GroupKey {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'today';
  if ((now.getTime() - d.getTime()) / 86400000 < 7) return 'week';
  return 'earlier';
}
const GROUP_LABEL: Record<GroupKey, string> = {
  today: 'Hoy',
  week: 'Esta semana',
  earlier: 'Antes',
};

const ts = (n: Note) => new Date(n.updatedAt).getTime();

// PRNG determinístico por id (tarjetas estables entre renders).
function makeRng(idStr: string) {
  let h = 2166136261;
  for (let i = 0; i < idStr.length; i++) {
    h ^= idStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function useIsDesktop(): boolean {
  const [desk, setDesk] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const on = () => setDesk(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return desk;
}

export default function NotesScreen() {
  const notes = useStore((s) => s.notes);
  const addNote = useStore((s) => s.addNote);
  const deleteNote = useStore((s) => s.deleteNote);
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();

  // Soft-delete con deshacer (igual que Recallia).
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  const requestDelete = useCallback(
    (id: string) => {
      if (timer.current) {
        window.clearTimeout(timer.current);
        // confirmar el borrado anterior pendiente
        if (pending) deleteNote(pending);
      }
      setHiddenIds((prev) => new Set(prev).add(id));
      setPending(id);
      timer.current = window.setTimeout(() => {
        deleteNote(id);
        setPending(null);
        setHiddenIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        timer.current = null;
      }, 5000);
    },
    [deleteNote, pending],
  );

  const undo = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    if (pending) {
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.delete(pending);
        return next;
      });
    }
    setPending(null);
  }, [pending]);

  const [query, setQuery] = useState('');

  const visible = useMemo(
    () =>
      notes
        .filter((n) => !hiddenIds.has(n.id))
        .filter((n) => matchesQuery(n, query))
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return ts(b) - ts(a);
        }),
    [notes, hiddenIds, query],
  );

  // En escritorio la nota abierta es un "papel" contenido (no pantalla completa);
  // en móvil se navega a la pantalla de detalle (igual que siempre).
  const [openId, setOpenId] = useState<string | null>(null);
  const open = (id: string) => {
    if (isDesktop) setOpenId(id);
    else navigate(`/notas/${id}`);
  };
  const crear = () => {
    const n = addNote('');
    if (isDesktop) setOpenId(n.id);
    else navigate(`/notas/${n.id}`);
  };

  return (
    <div className="screen nre-screen">
      {isDesktop ? (
        <DesktopSpace
          notes={visible}
          query={query}
          onQuery={setQuery}
          onOpen={open}
          onAdd={crear}
          onDelete={requestDelete}
          openId={openId}
          onClose={() => setOpenId(null)}
        />
      ) : (
        <MobileList
          notes={visible}
          query={query}
          onQuery={setQuery}
          onOpen={open}
          onAdd={crear}
          onDelete={requestDelete}
        />
      )}

      {!isDesktop && (
        <button className="fab" onClick={crear} aria-label="Nueva nota">
          <Plus />
        </button>
      )}

      {pending && (
        <div className="nre-snack" role="status">
          <span className="nre-snack__text">Nota eliminada</span>
          <button type="button" className="nre-snack__undo" onClick={undo}>
            Deshacer
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Escritorio: Espacio 3D
// ---------------------------------------------------------------------------
interface SpaceProps {
  notes: Note[];
  query: string;
  onQuery: (q: string) => void;
  onOpen: (id: string) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
  openId?: string | null;
  onClose?: () => void;
}

function DesktopSpace({ notes, query, onQuery, onOpen, onAdd, onDelete, openId, onClose }: SpaceProps) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const pending = useRef({ nx: 0, ny: 0 });
  const reduce = useRef(false);

  useEffect(() => {
    reduce.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const layout = useMemo(() => {
    const arr = [...notes].sort((a, b) => ts(b) - ts(a));
    const N = arr.length;
    if (!N) return [];
    const cols = Math.max(1, Math.min(4, Math.round(Math.sqrt(N * 1.2)) || 1));
    const rows = Math.max(1, Math.ceil(N / cols));
    const xMin = 20, xMax = 80, yMin = 24, yMax = 78;
    const cellW = (xMax - xMin) / cols;
    const cellH = (yMax - yMin) / rows;
    return arr.map((n, i) => {
      const rnd = makeRng(n.id);
      const col = i % cols;
      const row = Math.floor(i / cols);
      let x = xMin + (col + 0.5) * cellW + (rnd() - 0.5) * cellW * 0.3;
      let y = yMin + (row + 0.5) * cellH + (rnd() - 0.5) * cellH * 0.3;
      x = Math.max(xMin, Math.min(xMax, x));
      y = Math.max(yMin, Math.min(yMax, y));
      const rot = (rnd() - 0.5) * 10;
      const tNorm = N > 1 ? i / (N - 1) : 0;
      const z = 40 - tNorm * 170;
      const scale = 1 - tNorm * 0.2;
      const opacity = 1 - tNorm * 0.28;
      const blur = tNorm * 0.7;
      return { n, x, y, rot, z, scale, opacity, blur };
    });
  }, [notes]);

  const applyTilt = useCallback(() => {
    rafRef.current = 0;
    const plane = planeRef.current;
    if (!plane) return;
    const { nx, ny } = pending.current;
    plane.style.setProperty('--rx', (nx * 7).toFixed(2) + 'deg');
    plane.style.setProperty('--ry', (-ny * 7).toFixed(2) + 'deg');
  }, []);

  const onMove = useCallback(
    (e: React.PointerEvent) => {
      if (reduce.current || !fieldRef.current) return;
      const r = fieldRef.current.getBoundingClientRect();
      pending.current = {
        nx: (e.clientX - r.left) / r.width - 0.5,
        ny: (e.clientY - r.top) / r.height - 0.5,
      };
      if (!rafRef.current) rafRef.current = requestAnimationFrame(applyTilt);
    },
    [applyTilt],
  );

  const reset = useCallback(() => {
    const plane = planeRef.current;
    if (plane) {
      plane.style.setProperty('--rx', '0deg');
      plane.style.setProperty('--ry', '0deg');
    }
  }, []);

  return (
    <div className="nre-root">
      <aside className="nre-panel">
        <div className="nre-panel__head">
          <h2 className="nre-panel__title">Notas</h2>
          <button className="nre-panel__add" onClick={onAdd} aria-label="Nueva nota">
            <Plus />
          </button>
        </div>
        <div className="notes-search">
          <Search />
          <input
            placeholder="Buscar notas"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
          />
        </div>
        <ul className="nre-panel__list">
          {notes.map((n) => (
            <li key={n.id} className="nre-panel__item" onClick={() => onOpen(n.id)}>
              <span className="nre-dot" style={{ background: noteColor(n.id) }} aria-hidden="true" />
              <span className="nre-panel__item-title">{deriveTitle(n.body)}</span>
              <button
                className="nre-panel__del"
                aria-label="Eliminar"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(n.id);
                }}
              >
                <Trash />
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <div className="nre-stage">
        <div className="nre-field" ref={fieldRef} onPointerMove={onMove} onPointerLeave={reset}>
          <div className="nre-plane" ref={planeRef}>
            {layout.map(({ n, x, y, rot, z, scale, opacity, blur }) => (
              <div
                key={n.id}
                className="nre-card"
                style={
                  {
                    left: `${x}%`,
                    top: `${y}%`,
                    opacity,
                    filter: blur ? `blur(${blur.toFixed(2)}px)` : 'none',
                    transform: `translate(-50%, -50%) translateZ(${z.toFixed(1)}px) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`,
                  } as CSSProperties
                }
                onClick={() => onOpen(n.id)}
              >
                <span className="nre-card__hair" style={{ background: noteColor(n.id) }} aria-hidden="true" />
                <div className="nre-card__title">{deriveTitle(n.body)}</div>
                <div className="nre-card__preview">{derivePreview(n.body)}</div>
                {tagsOf(n).length > 0 && (
                  <div className="nre-card__tags">
                    {tagsOf(n).slice(0, 3).map((t) => (
                      <TagChip key={t} tag={t} />
                    ))}
                  </div>
                )}
                <button
                  className="nre-card__del"
                  aria-label="Eliminar"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(n.id);
                  }}
                >
                  <Trash />
                </button>
              </div>
            ))}
          </div>
          {notes.length === 0 && (
            <div className="nre-empty">
              <img src={geckoNotas} alt="" className="nre-empty__img" />
              <p className="nre-empty__text">Creá tu primera nota.</p>
            </div>
          )}
        </div>

        {/* Nota abierta = "papel" contenido centrado (no a pantalla completa). */}
        {openId && onClose && <NotePaper id={openId} onClose={onClose} />}
      </div>
    </div>
  );
}

// "Papel" de la nota abierta en ESCRITORIO: tarjeta contenida y centrada en el
// stage (no pantalla completa). Reusa el editor TipTap (NoteEditor) y el store.
function NotePaper({ id, onClose }: { id: string; onClose: () => void }) {
  const notes = useStore((s) => s.notes);
  const updateNote = useStore((s) => s.updateNote);
  const deleteNote = useStore((s) => s.deleteNote);
  const togglePin = useStore((s) => s.togglePin);
  const note = notes.find((n) => n.id === id);

  // Esc cierra el papel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!note) return null;

  return (
    <div className="nre-paperwrap" onClick={onClose}>
      <div className="nre-paper-card" role="dialog" aria-label="Nota" onClick={(e) => e.stopPropagation()}>
        <span className="nre-card__hair" style={{ background: noteColor(note.id) }} aria-hidden="true" />
        <div className="nre-paper-bar">
          <span className="nre-paper-date">{relTime(note.updatedAt)}</span>
          <div style={{ flex: 1 }} />
          <button
            className="nrme-iconbtn"
            style={{ color: note.pinned ? 'var(--accent)' : undefined }}
            onClick={() => togglePin(note.id)}
            aria-label="Fijar"
          >
            <Pin />
          </button>
          <button
            className="nrme-iconbtn"
            style={{ color: 'var(--danger)' }}
            onClick={() => {
              deleteNote(note.id);
              onClose();
            }}
            aria-label="Borrar"
          >
            <Trash />
          </button>
          <button className="nrme-iconbtn" onClick={onClose} aria-label="Cerrar">
            <X />
          </button>
        </div>
        <div className="nre-paper-body">
          <NoteEditor key={note.id} value={note.body} onChange={(html) => updateNote(note.id, { body: html })} />
          <input
            className="nrme-tag"
            placeholder="# etiqueta"
            value={note.tag ? `#${note.tag}` : ''}
            onChange={(e) =>
              updateNote(note.id, { tag: e.target.value.replace(/^#/, '').trim() || undefined })
            }
          />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Móvil: lista agrupada con swipe-para-borrar
// ---------------------------------------------------------------------------
function MobileList({ notes, query, onQuery, onOpen, onDelete }: SpaceProps) {
  const groups = useMemo(() => {
    const buckets: Record<GroupKey, Note[]> = { today: [], week: [], earlier: [] };
    notes.forEach((n) => buckets[groupOf(n.updatedAt)].push(n));
    return (['today', 'week', 'earlier'] as GroupKey[])
      .filter((k) => buckets[k].length)
      .map((k) => ({ key: k, items: buckets[k] }));
  }, [notes]);

  return (
    <div className="nrm-root">
      <header className="nrm-header">
        <h1 className="nrm-title">Notas</h1>
        <div className="notes-search">
          <Search />
          <input
            placeholder="Buscar notas"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
          />
        </div>
      </header>

      <div className="nrm-scroll">
        {notes.length === 0 ? (
          <div className="nrm-empty">
            {!query && <img src={geckoNotas} alt="" className="nrm-empty__img" />}
            <p className="nrm-empty__text">
              {query ? 'No hay notas que coincidan.' : 'Tocá + para crear tu primera nota.'}
            </p>
          </div>
        ) : (
          groups.map((g) => (
            <section className="nrm-group" key={g.key}>
              <h2 className="nrm-group__title">{GROUP_LABEL[g.key]}</h2>
              <ul className="nrm-list">
                {g.items.map((n) => (
                  <NoteRowMobile key={n.id} nota={n} onOpen={onOpen} onDelete={onDelete} />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}

const SWIPE_OPEN = 80;
const SWIPE_THRESHOLD = 40;

function NoteRowMobile({
  nota,
  onOpen,
  onDelete,
}: {
  nota: Note;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const x = useMotionValue(0);
  const moved = useRef(false);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const open = info.offset.x < -SWIPE_THRESHOLD || x.get() < -SWIPE_THRESHOLD;
    animate(x, open ? -SWIPE_OPEN : 0, { type: 'spring', stiffness: 500, damping: 40 });
    moved.current = Math.abs(info.offset.x) > 6;
  };

  const handleClick = () => {
    if (moved.current) {
      moved.current = false;
      return;
    }
    if (x.get() < -SWIPE_THRESHOLD) {
      animate(x, 0, { type: 'spring', stiffness: 500, damping: 40 });
      return;
    }
    onOpen(nota.id);
  };

  return (
    <li className="nrm-row">
      <button
        className="nrm-row__delete"
        aria-label="Eliminar"
        onClick={() => onDelete(nota.id)}
      >
        <Trash style={{ width: 20, height: 20 }} />
        <span>Borrar</span>
      </button>
      <motion.div
        className="nrm-row__fg"
        style={{ x }}
        drag="x"
        dragConstraints={{ left: -SWIPE_OPEN, right: 0 }}
        dragElastic={0.06}
        onDragEnd={onDragEnd}
        onClick={handleClick}
      >
        <span className="nrm-row__dot" style={{ background: noteColor(nota.id) }} aria-hidden="true" />
        <span className="nrm-row__body">
          <span className="nrm-row__title">{deriveTitle(nota.body)}</span>
          <span className="nrm-row__preview">{derivePreview(nota.body)}</span>
          {tagsOf(nota).length > 0 && (
            <span className="nrm-row__tags">
              {tagsOf(nota).slice(0, 3).map((t) => (
                <TagChip key={t} tag={t} />
              ))}
            </span>
          )}
        </span>
        <span className="nrm-row__time">{relTime(nota.updatedAt)}</span>
      </motion.div>
    </li>
  );
}
