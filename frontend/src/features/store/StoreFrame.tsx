import { Fragment, useState, type ReactNode, type UIEvent } from 'react';

// Vitrina de la tienda: por cada sección, un LETRERO de madera (tabla con
// tornillos) y un CARRUSEL horizontal de tarjetas grandes (una por vista, se
// pasa con swipe, con puntitos debajo). El mueble de madera que envuelve todo
// vive en StoreScreen; acá solo van las secciones que van sobre el panel.

export interface StoreSection {
  title: string;
  items: ReactNode[];
}

// Carrusel de una sección: scroll-snap horizontal + puntitos que siguen la
// posición. Cada slide ocupa el ancho del carrusel (una tarjeta por vista).
function Carousel({ items }: { items: ReactNode[] }) {
  const [active, setActive] = useState(0);

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.clientWidth > 0) setActive(Math.round(el.scrollLeft / el.clientWidth));
  };

  return (
    <div className="store-carousel-wrap">
      <div className="store-carousel" onScroll={onScroll}>
        {items.map((it, i) => (
          <div className="store-carousel__slide" key={i}>
            {it}
          </div>
        ))}
      </div>
      {items.length > 1 && (
        <div className="store-dots" aria-hidden="true">
          {items.map((_, i) => (
            <span key={i} className={`store-dot${i === active ? ' is-on' : ''}`} />
          ))}
        </div>
      )}
    </div>
  );
}

export function StoreFrame({ sections }: { sections: StoreSection[] }) {
  return (
    <div className="store-sections">
      {sections.map((sec, si) =>
        sec.items.length > 0 ? (
          <Fragment key={si}>
            <div className="store-sign">
              <span className="store-sign__screw is-left" aria-hidden="true" />
              {sec.title}
              <span className="store-sign__screw is-right" aria-hidden="true" />
            </div>
            <Carousel items={sec.items} />
          </Fragment>
        ) : null,
      )}
    </div>
  );
}
