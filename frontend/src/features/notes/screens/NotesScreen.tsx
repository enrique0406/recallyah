import { useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '@/data/store';
import { useTags } from '@/data/tagStore';
import type { Note } from '@/domain/types';
import { Calendar, Pin, Plus, Search } from '@/shared/ui/icons';
import { LayoutGrid, List } from 'lucide-react';
import geckoNotas from '@/assets/gecko_notas.png';
import {
  bodyLines,
  deriveTitle,
  groupOf,
  matchesQuery,
  NOTE_COLORS,
  relTime,
  tagsOf,
  NOTE_GROUP_LABEL_KEY,
  type NoteGroupKey,
} from '@/shared/utils/noteHelpers';

// Notas (spec Parte 4, notas-v4-ejemplo.png): tarjeta pastel cuyo color sale del
// #hashtag de la nota (sin hashtag: neutro según el tema), adorno en la esquina,
// fila con fecha relativa y pin, título en negrita y el texto. Filtro por
// hashtags (Todas · #tag…) y dos vistas: Lineal y Cuadrado (2 columnas).
// TODO(Oscar, [PENDIENTE]): colores de hashtag no elegibles, líneas visibles,
// formato de fecha y color con varios hashtags (hoy: el primero).
type View = 'lineal' | 'cuadrado';
const VIEW_KEY = 'recallyah:notas-vista';
const NEUTRAL = '#c9b79c';

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'cuadrado' ? 'cuadrado' : 'lineal';
  } catch {
    return 'lineal';
  }
}

// Hash estable para dar color a un hashtag que no es una etiqueta guardada.
function hashColor(name: string): string {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return NOTE_COLORS[(h >>> 0) % NOTE_COLORS.length];
}

export default function NotesScreen() {
  const { t } = useTranslation();
  const notes = useStore((s) => s.notes);
  const addNote = useStore((s) => s.addNote);
  const tags = useTags((s) => s.tags);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string | null>(null);
  const [view, setView] = useState<View>(readView);

  const colorOfTag = (name: string) => tags.find((tg) => tg.name === name)?.color ?? hashColor(name);

  const changeView = (v: View) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      // sin storage: solo dura esta sesión
    }
  };

  const allTags = useMemo(() => [...new Set(notes.flatMap(tagsOf))].sort(), [notes]);

  const groups = useMemo(() => {
    const list = notes
      .filter((n) => matchesQuery(n, query))
      .filter((n) => !filter || tagsOf(n).includes(filter))
      .sort((a, b) => (a.pinned !== b.pinned ? (a.pinned ? -1 : 1) : Date.parse(b.updatedAt) - Date.parse(a.updatedAt)));
    const buckets: Record<NoteGroupKey, Note[]> = { today: [], week: [], earlier: [] };
    list.forEach((n) => buckets[groupOf(n.updatedAt)].push(n));
    return (['today', 'week', 'earlier'] as NoteGroupKey[]).filter((k) => buckets[k].length).map((k) => ({ key: k, items: buckets[k] }));
  }, [notes, query, filter]);

  const crear = () => navigate(`/notas/${addNote('').id}`);

  return (
    <div className="screen notes4">
      <header className="screen-header">
        <div className="screen-title">{t('tabs.tabbar.notas')}</div>
      </header>

      <div className="notes-search">
        <Search />
        <input placeholder={t('tabs.notas.buscar')} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <div className="notes4-bar">
        <div className="notes4-filters">
          <button type="button" className={`notes4-pill ${filter === null ? 'on' : ''}`} onClick={() => setFilter(null)}>
            {t('tabs.calendario.filtros.all')}
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`notes4-pill ${filter === tag ? 'on' : ''}`}
              style={{ '--nc': colorOfTag(tag) } as CSSProperties}
              onClick={() => setFilter(filter === tag ? null : tag)}
            >
              #{tag}
            </button>
          ))}
        </div>
        <div className="notes4-views" role="group">
          <button type="button" className={view === 'lineal' ? 'on' : ''} aria-pressed={view === 'lineal'} onClick={() => changeView('lineal')}>
            <List size={16} />
          </button>
          <button type="button" className={view === 'cuadrado' ? 'on' : ''} aria-pressed={view === 'cuadrado'} onClick={() => changeView('cuadrado')}>
            <LayoutGrid size={16} />
          </button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="nrm-empty">
          {!query && <img src={geckoNotas} alt="" className="nrm-empty__img" />}
          <p className="nrm-empty__text">{query || filter ? t('tabs.notas.sinCoincidencias') : t('tabs.notas.sinNotasSub')}</p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.key}>
            <h3 className="daypart-head">{t(NOTE_GROUP_LABEL_KEY[g.key])}</h3>
            <div className={view === 'cuadrado' ? 'notes4-grid' : 'notes4-list'}>
              {g.items.map((n) => {
                const ntags = tagsOf(n);
                const color = ntags.length ? colorOfTag(ntags[0]) : NEUTRAL;
                const preview = bodyLines(n.body).slice(1).join(' ');
                return (
                  <button
                    key={n.id}
                    type="button"
                    className={`notes4-card ${ntags.length ? '' : 'is-neutral'}`}
                    style={{ '--nc': color } as CSSProperties}
                    onClick={() => navigate(`/notas/${n.id}`)}
                  >
                    <span className="notes4-card__corner" aria-hidden="true" />
                    <span className="notes4-card__top">
                      <Calendar size={14} /> {relTime(n.updatedAt)}
                      {n.pinned && <Pin size={14} className="notes4-card__pin" />}
                    </span>
                    <span className="notes4-card__title">{deriveTitle(n.body)}</span>
                    {preview && <span className="notes4-card__text">{preview}</span>}
                    {ntags.length > 0 && (
                      <span className="notes4-card__tags">
                        {ntags.map((tg) => (
                          <span key={tg} className="notes4-card__tag">#{tg}</span>
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}

      <button className="fab" onClick={crear} aria-label={t('tabs.notas.nuevaNota')}>
        <Plus />
      </button>
    </div>
  );
}
