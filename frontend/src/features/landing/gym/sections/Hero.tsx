import type { GymContent } from '../content/types';
import { Button, Heading, Shot } from '../ui/primitives';
import { delay } from '../ui/hooks';
import Icon from '../ui/Icon';

export default function Hero({ c, waText }: { c: GymContent['hero']; waText: string }) {
  return (
    <section className="gb-hero">
      <div className="gb-hero-glow" aria-hidden="true" />
      <div className="gb-hero-copy">
        <p className="gb-hero-trial gb-rv">
          <b>{c.trial.big}</b>
          <span>{c.trial.small}</span>
        </p>
        <p className="gb-hero-kicker gb-rv">{c.kicker}</p>
        <Heading as="h1" t={c} br className="gb-rv" />
        <p className="gb-hero-sub gb-rv" style={delay(0.08)}>
          {c.sub}
        </p>
        <div className="gb-hero-cta gb-rv" style={delay(0.14)}>
          <Button cta={c.primary} variant="light" size="lg" />
          <Button cta={c.secondary} variant="link" waText={waText} />
        </div>
        <p className="gb-hero-where gb-rv" style={delay(0.18)}>
          <Icon name="globe" />
          {c.availability}
        </p>
      </div>
      <div className="gb-hero-shot gb-rv" style={delay(0.2)}>
        <Shot shot={c.shot} alt={c.shotAlt} eager />
      </div>
    </section>
  );
}
