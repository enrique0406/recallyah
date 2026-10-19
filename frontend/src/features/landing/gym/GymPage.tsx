import { useEffect, useRef } from 'react';
import es from './content/es';
import { waLink } from './contact';
import WhatsAppIcon from './WhatsAppIcon';
import { useReveal } from './ui/hooks';
import Header from './sections/Header';
import Hero from './sections/Hero';
import TrialBanner from './sections/TrialBanner';
import Band from './sections/Band';
import Overview from './sections/Overview';
import Replace from './sections/Replace';
import Pain from './sections/Pain';
import Benefits from './sections/Benefits';
import Tour from './sections/Tour';
import Segments from './sections/Segments';
import Steps from './sections/Steps';
import Faq from './sections/Faq';
import Contact from './sections/Contact';
import Footer from './sections/Footer';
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
        <Band c={c.band} />
        <Overview c={c.overview} />
        <Replace c={c.replace} />
        <TrialBanner c={c.trial} waText={c.waQuick} />
        <Pain c={c.pain} />
        <Benefits c={c.benefits} />
        <Tour c={c.tour} />
        <Segments c={c.segments} />
        <Steps c={c.steps} />
        <Faq c={c.faq} waText={c.waQuick} />
        <Contact c={c.contact} waText={c.waQuick} />
      </main>
      <Footer c={c.footer} />
      <a className="gb-wa-float" href={waLink(c.waQuick)} target="_blank" rel="noreferrer" aria-label="WhatsApp">
        <WhatsAppIcon />
      </a>
    </div>
  );
}
