import type { GymContent } from '../content/types';
import { Heading } from '../ui/primitives';
import { delay } from '../ui/hooks';
import Icon from '../ui/Icon';
import { PHOTOS } from '../ui/photos';

export default function Segments({ c }: { c: GymContent['segments'] }) {
  return (
    <section className="gb-section gb-section--ivory">
      <Heading t={c} br className="gb-h-center gb-rv" />
      <div className="gb-segments">
        {c.items.map((s, i) => (
          <article key={s.title} className="gb-segment gb-rv" style={delay(i * 0.08)}>
            <div className="gb-segment-photo">
              <img src={PHOTOS[s.photo]} alt={s.photoAlt} width={720} height={720} loading="lazy" decoding="async" />
              <span className="gb-segment-badge">
                <Icon name={s.icon} />
              </span>
            </div>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
