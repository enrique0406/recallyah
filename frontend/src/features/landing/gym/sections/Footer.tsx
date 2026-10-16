import { Link } from 'react-router-dom';
import type { GymContent } from '../content/types';
import { SOCIALS } from '../contact';
import { InstagramIcon, TikTokIcon } from '../SocialIcons';
import BoardLogo from './BoardLogo';

export default function Footer({ c }: { c: GymContent['footer'] }) {
  return (
    <footer className="gb-footer">
      <div className="gb-footer-inner">
        <BoardLogo light />
        <nav aria-label="Enlaces">
          {c.links.map((l) => (
            <Link key={l.to} to={l.to}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="gb-footer-social">
          <span>{c.follow}</span>
          <a href={SOCIALS.instagram.url} target="_blank" rel="noreferrer" aria-label="Instagram">
            <InstagramIcon />
          </a>
          <a href={SOCIALS.tiktok.url} target="_blank" rel="noreferrer" aria-label="TikTok">
            <TikTokIcon />
          </a>
        </div>
        <p>{c.copyright}</p>
      </div>
    </footer>
  );
}
