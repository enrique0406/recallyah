import { useEffect, useRef } from 'react';
import es from './content/es';
import { waLink } from './contact';
import WhatsAppIcon from './WhatsAppIcon';
import { useReveal } from './ui/hooks';
import Header from './sections/Header';
import Hero from './sections/Hero';
import Benefits from './sections/Benefits';
import Steps from './sections/Steps';
import Login from './sections/Login';
import Faq from './sections/Faq';
import Contact from './sections/Contact';
import Footer from './sections/Footer';
import { EnterOverlay } from './EnterPanel';
import './gym.css';

// /board/gimnasios — página de Recallyah Board para dueños de gimnasios.
// Contenido en ./content (hoy solo español), secciones en ./sections, piezas
// compartidas en ./ui y estilos con tokens en ./gym.css.
export default function GymPage() {
  const c = es;
  const rootRef = useRef<HTMLDivElement>(null);
  useReveal(rootRef);

  useEffect(() => {
    const prev = document.title;
    document.title = c.meta.title;
    document.body.classList.add('gb-theme');
    window.scrollTo(0, 0);
    return () => {
      document.title = prev;
      document.body.classList.remove('gb-theme');
    };
  }, [c.meta.title]);

  return (
    <div className="gb" ref={rootRef}>
      <Header c={c.nav} waText={c.waQuick} />
      <main>
        <Hero c={c.hero} waText={c.waQuick} demoText={c.waDemo} />
        <Benefits c={c.benefits} />
        <Steps c={c.steps} />
        <Login c={c.login} />
        <Faq c={c.faq} waText={c.waQuick} />
        <Contact c={c.contact} waText={c.waQuick} />
      </main>
      <Footer c={c.footer} />
      <EnterOverlay />
      <a className="gb-wa-float" href={waLink(c.waQuick)} target="_blank" rel="noreferrer" aria-label="WhatsApp">
        <WhatsAppIcon />
      </a>
    </div>
  );
}
