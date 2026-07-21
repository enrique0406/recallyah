import geckcoinImg from '@/assets/coins/geckcoin.png';
import gcoinImg from '@/assets/coins/gcoin.png';
import { playCoinBurst } from '@/data/sound';

// Monedas que VUELAN del origen (la tarjeta del día) al HUD.
//
// Por qué existe: cobrar cambiaba un número y cerraba un modal. No se sentía un
// premio, se sentía un formulario. Que las monedas viajen y el contador suba
// CUANDO ATERRIZAN es lo que conecta la acción con la recompensa — es el truco
// más viejo de los juegos y funciona por algo.
//
// Se hace con DOM directo y la Web Animations API, no con estado de React: son
// hasta 12 nodos moviéndose a 60fps, y meterlos en el árbol de React haría
// re-renderizar el shell entero en cada cuadro para nada.

const IMGS = { geckcoin: geckcoinImg, gcoin: gcoinImg } as const;
export type Currency = keyof typeof IMGS;

// El HUD se registra a sí mismo al montarse. Si no hay HUD en pantalla (o el
// usuario está en una ruta sin shell), no hay a dónde volar y no se anima nada.
const targets = new Map<Currency, HTMLElement>();

export function registerCoinTarget(currency: Currency, el: HTMLElement | null): void {
  if (el) targets.set(currency, el);
  else targets.delete(currency);
}

/** Duración del vuelo de UNA moneda. El total suma el escalonado de abajo. */
const VUELO_MS = 620;
/** Separación entre monedas: lo que las vuelve un chorro y no un bloque. */
const STAGGER_MS = 45;

/** Cuánto tarda la última en aterrizar. El contador se sincroniza con esto. */
export function duracionTotal(cantidad: number): number {
  return VUELO_MS + monedasPara(cantidad) * STAGGER_MS;
}

// Ni una moneda por unidad (cobrar 300 no puede escupir 300 sprites) ni siempre
// las mismas: un puñado que crece con el premio y se planta en 12.
function monedasPara(cantidad: number): number {
  return Math.min(12, Math.max(5, Math.round(cantidad / 2)));
}

function centro(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * Lanza el chorro de monedas desde `desde` hasta el HUD de esa moneda.
 * No hace nada (y no falla) si no hay HUD montado o si el navegador no soporta
 * WAAPI: la app sigue funcionando, solo que sin adorno.
 */
export function flyCoins(desde: Element | null, currency: Currency, cantidad: number): void {
  const target = targets.get(currency);
  if (!desde || !target || typeof document === 'undefined') return;
  if (!('animate' in Element.prototype)) return;

  // Respeta a quien pidió menos movimiento: el saldo igual sube, sin el vuelo.
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const origen = centro(desde);
  const destino = centro(target);
  const total = monedasPara(cantidad);
  const tamaño = 24;

  // El sonido usa el MISMO escalonado que la animación y arranca cuando la
  // primera moneda ATERRIZA (94% del vuelo), no cuando sale. Se dispara una sola
  // vez para toda la tanda: se programa contra el reloj del audio, más preciso
  // que 12 setTimeout encadenados.
  playCoinBurst(total, STAGGER_MS, VUELO_MS * 0.94);

  for (let i = 0; i < total; i++) {
    const coin = document.createElement('img');
    coin.src = IMGS[currency];
    coin.alt = '';
    coin.ariaHidden = 'true';
    coin.className = 'coin-fly';
    coin.style.width = `${tamaño}px`;
    coin.style.height = `${tamaño}px`;
    document.body.appendChild(coin);

    // DOS FASES. La versión anterior mandaba cada moneda por un arco que subía
    // MUY por encima del destino y la hacía girar 540°: con 12 en pantalla eso
    // se leía como un revoleo desordenado, no como monedas yendo a un lugar.
    //
    //   1. ESTALLIDO — todas salen del mismo punto hacia afuera, en abanico.
    //      Reparto el círculo en partes iguales (no al azar) para que quede
    //      parejo; el azar solo desordena un poco el radio y el ángulo.
    //   2. SUCCIÓN — desde donde cada una quedó, todas convergen al HUD
    //      acelerando. Que compartan destino y easing es lo que las hace leer
    //      como un chorro dirigido.
    const angulo = (i / total) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const radio = 46 + Math.random() * 34;

    const x0 = origen.x - tamaño / 2;
    const y0 = origen.y - tamaño / 2;
    const bx = x0 + Math.cos(angulo) * radio;
    const by = y0 + Math.sin(angulo) * radio * 0.72; // achatado: la pantalla es ancha

    // Llegan a puntos apenas distintos de la cápsula; si convergieran al mismo
    // píxel exacto se vería una sola moneda gruesa.
    const x1 = destino.x + (Math.random() - 0.5) * 12 - tamaño / 2;
    const y1 = destino.y + (Math.random() - 0.5) * 12 - tamaño / 2;

    // Giro suave y en un solo sentido por moneda. 540° era un borrón.
    const giro = (i % 2 === 0 ? 1 : -1) * (140 + Math.random() * 100);

    const anim = coin.animate(
      [
        {
          transform: `translate(${x0}px, ${y0}px) scale(0.3) rotate(0deg)`,
          opacity: 0,
          // Sale disparada y frena: es un estallido, no un desplazamiento.
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        },
        {
          transform: `translate(${bx}px, ${by}px) scale(1) rotate(${giro * 0.25}deg)`,
          opacity: 1,
          offset: 0.34,
          // Arranca lento y ACELERA hacia el HUD: se siente atraída, imantada.
          easing: 'cubic-bezier(0.65, 0, 0.85, 0.4)',
        },
        {
          transform: `translate(${x1}px, ${y1}px) scale(0.4) rotate(${giro}deg)`,
          opacity: 1,
          offset: 0.94,
        },
        // El último 6% solo apaga la opacidad, ya encima del destino: antes se
        // desvanecía a mitad de camino y parecía que se perdían.
        {
          transform: `translate(${x1}px, ${y1}px) scale(0.32) rotate(${giro}deg)`,
          opacity: 0,
        },
      ],
      {
        duration: VUELO_MS,
        delay: i * STAGGER_MS,
        fill: 'both',
      },
    );

    anim.onfinish = () => coin.remove();
    // Si la animación se cancela (navegación, recarga), igual hay que limpiar:
    // si no, quedan <img> huérfanas pegadas al body.
    anim.oncancel = () => coin.remove();
  }
}
