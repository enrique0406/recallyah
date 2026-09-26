import { useState, type FormEvent } from 'react';
import { BOOK_TERMS } from './bookTerms';
import './story.css';
import './storyGate.css';

type Summary = {
  readers: number;
  enteredPage: number;
  reachedChapter: number;
  continuedReading: number;
  finishedChapter: number;
  answered: number;
  byType: Record<string, number>;
};

type Reader = {
  id: string;
  email: string;
  termsAcceptedAt: string;
  createdAt: string;
  events: { id: string; type: string; payload: unknown; createdAt: string }[];
};

const KEY = 'recallyah-historia-admin';

export default function StoryAdmin() {
  const [secret, setSecret] = useState(() => sessionStorage.getItem(KEY) || '');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [readers, setReaders] = useState<Reader[] | null>(null);
  const [error, setError] = useState('');

  async function load(event?: FormEvent) {
    event?.preventDefault();
    setError('');
    sessionStorage.setItem(KEY, secret);
    const headers = { 'x-story-admin': secret };
    const [sumRes, listRes] = await Promise.all([
      fetch('/api/story/admin/summary', { headers }),
      fetch('/api/story/admin/readers', { headers }),
    ]);
    if (!sumRes.ok || !listRes.ok) {
      setError('La clave no sirve o el servidor no responde.');
      setSummary(null);
      setReaders(null);
      return;
    }
    setSummary((await sumRes.json()) as Summary);
    setReaders((await listRes.json()) as Reader[]);
  }

  return (
    <div className="story">
      <main className="story-wrap">
        <h1>Mi historia</h1>
        <section className="story-q">
          <p>Términos de este libro</p>
          {BOOK_TERMS.map((term) => (
            <p key={term.title} className="story-note">
              <strong>{term.title}. </strong>
              {term.body}
            </p>
          ))}
        </section>
        <form className="story-gate" onSubmit={load} style={{ minHeight: 0, padding: 0 }}>
          <label className="story-email">
            Clave de admin
            <input value={secret} type="password" onChange={(e) => setSecret(e.target.value)} />
          </label>
          <button type="submit">Ver</button>
        </form>
        {error && <p className="story-gate-error">{error}</p>}
        {summary && (
          <div className="story-admin-counts">
            <p>{summary.readers} correos</p>
            <p>{summary.reachedChapter} leyeron el capítulo</p>
            <p>{summary.finishedChapter} terminaron el capítulo</p>
            <p>{summary.answered} respondieron las preguntas</p>
            <p>{summary.continuedReading} siguieron después de la primera</p>
            <p>{summary.enteredPage} entradas a la página</p>
            {Object.entries(summary.byType).map(([type, count]) => (
              <p key={type}>
                {type}: {count}
              </p>
            ))}
          </div>
        )}
        {readers?.map((reader) => (
          <article key={reader.id} className="story-q">
            <p>{reader.email}</p>
            <p className="story-note">Términos: {new Date(reader.termsAcceptedAt).toLocaleString()}</p>
            <ul>
              {reader.events.map((item) => (
                <li key={item.id}>
                  {item.type}
                  {item.payload ? ` — ${JSON.stringify(item.payload)}` : ''}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </main>
    </div>
  );
}
