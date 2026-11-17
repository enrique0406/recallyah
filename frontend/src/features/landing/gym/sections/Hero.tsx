import type { GymContent } from '../content/types';
import { Button, Heading, Shot } from '../ui/primitives';
import { delay } from '../ui/hooks';
import Icon from '../ui/Icon';
import AppPhone from '../../shared/AppPhone';
import { BOARD_URL } from '../contact';
import { goToPanel } from '../goToPanel';

export default function Hero({ c, waText, demoText }: { c: GymContent['hero']; waText: string; demoText: string }) {
  return (
    <section className="gb-hero">
      <div className="gb-hero-glow" aria-hidden="true" />
      <div className="gb-hero-copy">
        <p className="gb-hero-trial gb-rv">
          <b>{c.trial.big}</b>
          <span>{c.trial.small}</span>
        </p>
        {c.kicker && <p className="gb-hero-kicker gb-rv">{c.kicker}</p>}
        <Heading as="h1" t={c} br className="gb-rv" />
        <p className="gb-hero-sub gb-rv" style={delay(0.08)}>
          {c.sub}
        </p>
        <div className="gb-hero-cta gb-rv" style={delay(0.14)}>
          <Button cta={c.primary} variant="light" size="lg" waText={waText} />
          {c.secondary && <Button cta={c.secondary} variant="link" waText={demoText} />}
        </div>
        <p className="gb-hero-login gb-rv" style={delay(0.16)}>
          <span>{c.login.hint}</span>
          <a href={BOARD_URL} onClick={goToPanel}>
            {c.login.label}
            <Icon name="arrow" />
          </a>
        </p>
        {c.availability && (
          <p className="gb-hero-where gb-rv" style={delay(0.18)}>
            <Icon name="globe" />
            {c.availability}
          </p>
        )}
      </div>
      <div className="gb-hero-shot gb-rv" style={delay(0.2)}>
        {c.appShot ? (
          <AppPhone shot={c.appShot} alt={c.shotAlt} className="gb-hero-phone" />
        ) : c.video ? (
          <video controls playsInline preload="none" poster={c.video.poster} src={c.video.src} aria-label={c.shotAlt} />
        ) : (
          <Shot shot={c.shot} alt={c.shotAlt} eager />
        )}
      </div>
    </section>
  );
}
