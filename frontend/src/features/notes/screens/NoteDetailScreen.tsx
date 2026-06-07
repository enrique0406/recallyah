import { useNavigate, useParams } from 'react-router-dom';
import { useStore } from '@/data/store';
import NoteEditor from '@/features/notes/components/NoteEditor';
import { Back, Pin, Trash } from '@/shared/ui/icons';
import { noteColor, relTime } from '@/shared/utils/noteHelpers';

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
