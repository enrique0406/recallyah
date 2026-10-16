import { useState } from 'react';
import type { GymContent } from '../content/types';
import { CONTACT_EMAIL, SOCIALS, WHATSAPP_DISPLAY, waLink } from '../contact';
import { InstagramIcon, TikTokIcon } from '../SocialIcons';
import WhatsAppIcon from '../WhatsAppIcon';
import { Heading } from '../ui/primitives';
import { delay } from '../ui/hooks';
import Icon from '../ui/Icon';

export default function Contact({ c, waText }: { c: GymContent['contact']; waText: string }) {
  const f = c.form;
  const [v, setV] = useState({ name: '', gym: '', country: '', members: '' });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    window.open(waLink(f.message(v)), '_blank', 'noopener');
  };

  return (
    <section className="gb-final" id="contacto">
      <div className="gb-hero-glow gb-hero-glow--final" aria-hidden="true" />
      <div className="gb-final-inner">
        <div className="gb-final-copy gb-rv">
          <Heading t={c} br />
          <p>{c.body}</p>
          <p className="gb-team">
            <Icon name="users" />
            {c.team}
          </p>
          <ul className="gb-channels">
            <li>
              <a href={waLink(waText)} target="_blank" rel="noreferrer">
                <span className="gb-channel-ico gb-channel-ico--wa">
                  <WhatsAppIcon />
                </span>
                <span>
                  <small>{c.channels.whatsapp}</small>
                  {WHATSAPP_DISPLAY}
                </span>
              </a>
            </li>
            <li>
              <a href={SOCIALS.instagram.url} target="_blank" rel="noreferrer">
                <span className="gb-channel-ico">
                  <InstagramIcon />
                </span>
                <span>
                  <small>{c.channels.instagram}</small>
                  {SOCIALS.instagram.handle}
                </span>
              </a>
            </li>
            <li>
              <a href={SOCIALS.tiktok.url} target="_blank" rel="noreferrer">
                <span className="gb-channel-ico">
                  <TikTokIcon />
                </span>
                <span>
                  <small>{c.channels.tiktok}</small>
                  {SOCIALS.tiktok.handle}
                </span>
              </a>
            </li>
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`}>
                <span className="gb-channel-ico">
                  <Icon name="mail" />
                </span>
                <span>
                  <small>{c.channels.email}</small>
                  {CONTACT_EMAIL}
                </span>
              </a>
            </li>
          </ul>
        </div>

        <form className="gb-form gb-rv" style={delay(0.1)} onSubmit={submit}>
          <div className="gb-form-head">
            <strong>{f.title}</strong>
            <span>{f.sub}</span>
          </div>
          <label>
            <span>{f.gym}</span>
            <input required value={v.gym} onChange={set('gym')} placeholder={f.gymPh} autoComplete="organization" />
          </label>
          <label>
            <span>{f.name}</span>
            <input value={v.name} onChange={set('name')} placeholder={f.namePh} autoComplete="name" />
          </label>
          <fieldset>
            <legend>{f.country}</legend>
            <div className="gb-seg">
              {f.countries.map((o) => (
                <label key={o} className={v.country === o ? 'is-on' : ''}>
                  <input type="radio" name="country" value={o} checked={v.country === o} onChange={set('country')} />
                  {o}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>{f.members}</legend>
            <div className="gb-seg">
              {f.memberOptions.map((o) => (
                <label key={o} className={v.members === o ? 'is-on' : ''}>
                  <input type="radio" name="members" value={o} checked={v.members === o} onChange={set('members')} />
                  {o}
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="gb-btn gb-btn--wa gb-btn--md">
            <WhatsAppIcon />
            {f.submit}
          </button>
          <p className="gb-form-note">{f.note}</p>
        </form>
      </div>
    </section>
  );
}
