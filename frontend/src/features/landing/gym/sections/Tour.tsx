import { useEffect, useRef, useState } from 'react';
import type { GymContent } from '../content/types';
import { Heading, Shot } from '../ui/primitives';
import { delay } from '../ui/hooks';
import Icon from '../ui/Icon';

const AUTO_MS = 5000;

// Recorrido del panel: acordeón a la derecha, captura a la izquierda. Avanza
// solo mientras se ve, hasta que la persona toca un ítem.
export default function Tour({ c }: { c: GymContent['tour'] }) {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!auto || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.35 });
    if (ref.current) io.observe(ref.current);
    const id = window.setInterval(() => visible && setActive((a) => (a + 1) % c.items.length), AUTO_MS);
    return () => {
      window.clearInterval(id);
      io.disconnect();
    };
  }, [auto, c.items.length]);

  return (
    <section className="gb-section gb-section--sand" id="panel">
      <div className="gb-wrap">
        <Heading t={c} className="gb-h-left gb-rv" />
        <div className="gb-tour gb-rv" style={delay(0.1)} ref={ref}>
          <div className="gb-tour-shot">
            <div className="gb-frame gb-frame--stack">
              {c.items.map((t, i) => (
                <div key={t.id} className={`gb-tour-img${i === active ? ' is-on' : ''}`} aria-hidden={i !== active}>
                  <Shot shot={t.shot} alt={i === active ? t.alt : ''} />
                </div>
              ))}
            </div>
            <span className="gb-tour-tag">{c.sampleTag}</span>
          </div>
          <div className="gb-tour-list">
            {c.items.map((t, i) => {
              const on = i === active;
              return (
                <div key={t.id} className={`gb-tour-item${on ? ' is-on' : ''}`}>
                  <button
                    type="button"
                    aria-expanded={on}
                    onClick={() => {
                      setAuto(false);
                      setActive(i);
                    }}
                  >
                    <span className="gb-tour-ico">
                      <Icon name={t.icon} />
                    </span>
                    <span className="gb-tour-title">{t.title}</span>
                    <Icon name="chevron" className="gb-tour-chev" />
                  </button>
                  <div className="gb-tour-body">
                    <div>
                      <p>{t.text}</p>
                      {on && auto && <span className="gb-tour-progress" key={active} />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
