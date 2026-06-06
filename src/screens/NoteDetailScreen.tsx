import { useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../data/store';
import NoteEditor from '../components/NoteEditor';
import { Back, Pin, Trash } from '../components/icons';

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

function relTime(iso: string): string {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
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

export default function NoteDetailScreen() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const notes = useStore((s) => s.notes);
  const updateNote = useStore((s) => s.updateNote);
  const deleteNote = useStore((s) => s.deleteNote);
  const togglePin = useStore((s) => s.togglePin);

  const note = notes.find((n) => n.id === id);

  if (!note) {
    return (
      <div className="screen">
        <div className="nrme-bar">
          <button className="nrme-iconbtn" onClick={() => navigate(-1)} aria-label="Volver">
            <Back />
          </button>
        </div>
        <div className="empty-mini">Esta nota ya no existe.</div>
      </div>
    );
  }

  return (
    <div className="screen nrme-screen">
      <span className="nrme-accent" style={{ background: noteColor(note.id) }} aria-hidden="true" />

      <div className="nrme-bar">
        <button className="nrme-iconbtn" onClick={() => navigate(-1)} aria-label="Volver">
          <Back />
        </button>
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
            navigate(-1);
          }}
          aria-label="Borrar"
        >
          <Trash />
        </button>
      </div>

      <div className="nrme-paper">
        <div className="nrme-date">{relTime(note.updatedAt)}</div>
        <NoteEditor
          key={note.id}
          value={note.body}
          onChange={(html) => updateNote(note.id, { body: html })}
        />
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
  );
}
