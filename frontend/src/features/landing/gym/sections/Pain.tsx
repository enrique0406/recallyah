import type { GymContent } from '../content/types';
import { Button, Heading, NoteCard } from '../ui/primitives';
import { delay } from '../ui/hooks';
import Icon from '../ui/Icon';

export default function Pain({ c }: { c: GymContent['pain'] }) {
  return (
    <section className="gb-pain">
      <div className="gb-pain-inner">
        <div className="gb-pain-visual gb-rv">
          <div className="gb-pain-bg" aria-hidden="true" />
          <div className="gb-pain-notes">
            {c.notes.map((n, i) => (
              <div key={n.title} className="gb-rv" style={delay(0.15 * (i + 1))}>
                <NoteCard note={n} />
              </div>
            ))}
            <div className="gb-pain-pill gb-rv" style={delay(0.15 * (c.notes.length + 1))}>
              <Icon name="check" /> {c.pill}
            </div>
          </div>
        </div>
        <div className="gb-pain-copy gb-rv" style={delay(0.1)}>
          <Heading t={c} />
          {c.quotes.map((q) => (
            <blockquote key={q}>{q}</blockquote>
          ))}
          <p>
            {c.closing} <em>{c.closingAccent}</em>
          </p>
          <Button cta={c.cta} />
        </div>
      </div>
    </section>
  );
}
