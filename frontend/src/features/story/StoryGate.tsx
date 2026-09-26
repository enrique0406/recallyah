import { useEffect, useState, type FormEvent } from 'react';
import StoryPage from './StoryPage';
import { enterStory, storyEmail } from './storyApi';
import { BOOK_TERMS } from './bookTerms';
import './story.css';
import './storyGate.css';

const LINE = 'Bienvenido al Club de Recallyah';

export default function StoryGate() {
  const [ready, setReady] = useState(() => Boolean(storyEmail()));
  const [typed, setTyped] = useState('');
  const [showRest, setShowRest] = useState(false);
  const [email, setEmail] = useState('');
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (ready) return;
    let i = 0;
    const timer = window.setInterval(() => {
      i += 1;
      setTyped(LINE.slice(0, i));
      if (i >= LINE.length) {
        window.clearInterval(timer);
        window.setTimeout(() => setShowRest(true), 400);
      }
    }, 55);
    return () => window.clearInterval(timer);
  }, [ready]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!terms) {
      setError('Tenés que aceptar los términos para seguir.');
      return;
    }
    setSending(true);
    try {
      await enterStory(email);
      setReady(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el correo.');
    } finally {
      setSending(false);
    }
  }

  if (ready) return <StoryPage />;

  return (
    <div className="story story-gate">
      <div className="story-gate-card">
        <p className="story-gate-kicker">Un poco de mi vida</p>
        <h1>
          {typed}
          <span className="story-caret" aria-hidden="true" />
        </h1>
        {showRest && (
          <div className="story-reveal">
            <p>
              Soy Óscar, el que está detrás de Recallyah. Este no es un anuncio de la app. Es el libro
              donde cuento cómo llegué hasta acá. Empieza en el capítulo 2, porque el 1 todavía no lo
              suelto.
            </p>
            <form onSubmit={submit}>
              <details className="story-terms-text">
                <summary>Términos de este libro</summary>
                {BOOK_TERMS.map((term) => (
                  <p key={term.title}>
                    <strong>{term.title}. </strong>
                    {term.body}
                  </p>
                ))}
              </details>
              <label className="story-terms">
                <input
                  type="checkbox"
                  checked={terms}
                  onChange={(e) => setTerms(e.target.checked)}
                />
                <span>
                  Leí los términos de este libro y los acepto.
                </span>
              </label>
              <label className="story-email">
                Correo
                <input
                  type="email"
                  required
                  value={email}
                  autoComplete="email"
                  placeholder="vos@correo.com"
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              {error && <p className="story-gate-error">{error}</p>}
              <button type="submit" disabled={sending || !terms}>
                {sending ? 'Guardando…' : 'Entrar al libro'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
