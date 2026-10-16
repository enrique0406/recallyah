import { useState } from 'react';
import type { GymContent } from '../content/types';
import { Button, Heading } from '../ui/primitives';
import { delay } from '../ui/hooks';

export default function Faq({ c, waText }: { c: GymContent['faq']; waText: string }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="gb-section gb-section--ivory" id="preguntas">
      <div className="gb-faq">
        <div className="gb-faq-side gb-rv">
          <Heading t={c} br />
          <p>{c.side}</p>
          <Button cta={c.sideCta} variant="link" waText={waText} />
        </div>
        <div className="gb-faq-list gb-rv" style={delay(0.1)}>
          {c.items.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className={`gb-faq-item${isOpen ? ' is-open' : ''}`}>
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
                  {f.q}
                  <span aria-hidden="true" />
                </button>
                <div className="gb-faq-a">
                  <p>{f.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
