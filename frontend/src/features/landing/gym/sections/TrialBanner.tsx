import type { GymContent } from '../content/types';
import { Button } from '../ui/primitives';
import { delay } from '../ui/hooks';

// Franja grande de la prueba gratis: el "7" tiene que verse desde lejos.
export default function TrialBanner({ c, waText }: { c: GymContent['trial']; waText: string }) {
  return (
    <section className="gb-trial-wrap">
      <div className="gb-trial gb-rv">
        <div className="gb-trial-num" aria-hidden="true">
          <b>{c.big}</b>
          <span>{c.unit}</span>
        </div>
        <div className="gb-trial-copy">
          <h2>
            <span className="gb-sr-only">
              {c.big} {c.unit}.{' '}
            </span>
            {c.title}
          </h2>
          <p>{c.text}</p>
        </div>
        <div className="gb-trial-cta" style={delay(0.1)}>
          <Button cta={c.cta} variant="light" size="lg" waText={waText} />
          <small>{c.note}</small>
        </div>
      </div>
    </section>
  );
}
