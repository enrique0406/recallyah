/* Recallyah store slides — device mockup + i18n boot */
(function () {
  const params = new URLSearchParams(location.search);
  const device = ['iphone', 'android', 'ipad'].includes(params.get('device'))
    ? params.get('device')
    : 'android';
  const lang = params.get('lang') === 'en' ? 'en' : 'es';

  document.documentElement.lang = lang;
  document.body.dataset.device = device;
  document.body.dataset.lang = lang;

  const IPHONE_SIZES = {
    '1284x2778': [1284, 2778],
    '1242x2688': [1242, 2688],
  };
  const IPAD_SIZES = {
    '2048x2732': [2048, 2732],
    '2064x2752': [2064, 2752],
  };
  let slideW = 1080;
  let slideH = 1920;
  if (device === 'iphone') {
    const pair = IPHONE_SIZES[params.get('size')] || IPHONE_SIZES['1284x2778'];
    slideW = pair[0];
    slideH = pair[1];
  } else if (device === 'ipad') {
    const pair = IPAD_SIZES[params.get('size')] || IPAD_SIZES['2048x2732'];
    slideW = pair[0];
    slideH = pair[1];
  }
  document.body.style.setProperty('--slide-w', slideW + 'px');
  document.body.style.setProperty('--slide-h', slideH + 'px');
  document.body.style.setProperty('--slide-scale', String(slideW / 1080));
  document.body.style.setProperty('--ipad-scale-x', String(slideW / 2048));
  document.body.style.setProperty('--ipad-scale-y', String(slideH / 2732));

  const COPY = {
    hoy: {
      es: { kicker: 'Agenda', headline: 'Tu día,<br>en <b>orden</b>' },
      en: { kicker: 'Agenda', headline: 'Your day,<br>in <b>order</b>' },
    },
    asistente: {
      es: { kicker: 'Solo hablá', headline: 'Decilo.<br>La <b>IA</b> lo crea.', badge: '★ Asistente IA' },
      en: { kicker: 'Just speak', headline: 'Say it.<br><b>AI</b> builds it.', badge: '★ AI assistant' },
    },
    gecko: {
      es: { kicker: 'Tu mascota', headline: 'Crece con tu<br><b>constancia</b>' },
      en: { kicker: 'Your pet', headline: 'Grows with your<br><b>streak</b>' },
    },
    agua: {
      es: { kicker: 'Hábitos', headline: 'Seguí cada hábito,<br><b>vaso por vaso</b>' },
      en: { kicker: 'Habits', headline: 'Track every habit,<br><b>sip by sip</b>' },
    },
    ligas: {
      es: { kicker: 'Ligas', headline: 'Recuperá el tiempo<br>del <b>scroll</b>' },
      en: { kicker: 'Leagues', headline: 'Take back time<br>from <b>scrolling</b>' },
    },
    notas: {
      es: { kicker: 'Notas rápidas', headline: 'Tus ideas,<br><b>siempre a mano</b>' },
      en: { kicker: 'Quick notes', headline: 'Your ideas,<br><b>always at hand</b>' },
    },
  };

  const CHIPS = {
    asistente: {
      es: {
        vcmd: '<span class="cs">Dijiste</span>tomar agua a las 8',
        result: 'Listo<span class="cs">Hábito en tu agenda</span>',
      },
      en: {
        vcmd: '<span class="cs">You said</span>drink water at 8',
        result: 'Done<span class="cs">Habit on your agenda</span>',
      },
    },
    gecko: {
      es: {
        streak: '13 días<span class="cs">de racha</span>',
        level: 'Fase 1 de 3<span class="cs">Nivel actual</span>',
        pts: '+80 pts',
      },
      en: {
        streak: '13 days<span class="cs">streak</span>',
        level: 'Phase 1 of 3<span class="cs">Current level</span>',
        pts: '+80 pts',
      },
    },
    agua: {
      es: {
        agua: 'Tomar agua<span class="cs">Hábito · hoy</span>',
        plus: '¡Día marcado! +1',
      },
      en: {
        agua: 'Drink water<span class="cs">Habit · today</span>',
        plus: 'Day logged! +1',
      },
    },
    ligas: {
      es: {
        place: '15.º lugar<span class="cs">Liga Bronce</span>',
        time: 'Tiempo salvado<span class="cs">del scroll</span>',
      },
      en: {
        place: '15th place<span class="cs">Bronze league</span>',
        time: 'Time saved<span class="cs">from scrolling</span>',
      },
    },
    notas: {
      es: {
        n1t: 'Meta del mes', n1s: 'Correr 5k',
        n2t: 'Lista del súper', n2s: 'Frutas, avena…',
        n3t: 'Ideas del finde', n3s: 'hace 3 h',
      },
      en: {
        n1t: 'Monthly goal', n1s: 'Run 5k',
        n2t: 'Grocery list', n2s: 'Fruit, oats…',
        n3t: 'Weekend ideas', n3s: '3h ago',
      },
    },
  };

  const section = document.querySelector('.slide[data-key]');
  const key = section ? section.dataset.key : 'hoy';
  const copy = (COPY[key] && COPY[key][lang]) || COPY.hoy.es;

  const kicker = document.querySelector('[data-copy="kicker"]');
  if (kicker) kicker.innerHTML = copy.kicker;
  const headline = document.querySelector('[data-copy="headline"]');
  if (headline) headline.innerHTML = copy.headline;
  const badge = document.querySelector('[data-copy="badge"]');
  if (badge && copy.badge) badge.textContent = copy.badge;

  const chipset = CHIPS[key] && CHIPS[key][lang];
  if (chipset) {
    for (const [id, html] of Object.entries(chipset)) {
      const el = document.querySelector(`[data-chip="${id}"]`);
      if (!el) continue;
      if (el.classList.contains('ct') || el.tagName === 'SPAN' && el.classList.contains('ct')) {
        el.innerHTML = html;
      } else if (el.dataset.chipField === 'text') {
        el.innerHTML = html;
      } else {
        const label = el.querySelector('.chip-label');
      const ct = el.querySelector('.ct');
      if (label) label.innerHTML = html;
      else if (ct) ct.innerHTML = html;
      else el.innerHTML = html;
      }
    }
    const n1t = document.querySelector('[data-chip="n1t"]');
    const n1s = document.querySelector('[data-chip="n1s"]');
    if (n1t) n1t.textContent = chipset.n1t;
    if (n1s) n1s.textContent = chipset.n1s;
    const n2t = document.querySelector('[data-chip="n2t"]');
    const n2s = document.querySelector('[data-chip="n2s"]');
    if (n2t) n2t.textContent = chipset.n2t;
    if (n2s) n2s.textContent = chipset.n2s;
    const n3t = document.querySelector('[data-chip="n3t"]');
    const n3s = document.querySelector('[data-chip="n3s"]');
    if (n3t) n3t.textContent = chipset.n3t;
    if (n3s) n3s.textContent = chipset.n3s;
  }

  const shotFolder = device === 'ipad' ? 'ipad' : 'iphone';
  const src = `./screens/${shotFolder}/${lang}/${key}.png`;

  const logo = lang && document.querySelector('.brand img');
  // cream logo on coral slides already set in HTML

  function frameHTML(extraClass, shotKey) {
    const shot = `./screens/${shotFolder}/${lang}/${shotKey}.png`;
    const btns = {
      iphone: `
        <span class="device__btn device__btn--silent"></span>
        <span class="device__btn device__btn--vol-up"></span>
        <span class="device__btn device__btn--vol-down"></span>
        <span class="device__btn device__btn--power"></span>`,
      android: `
        <span class="device__btn device__btn--power"></span>
        <span class="device__btn device__btn--vol-up"></span>
        <span class="device__btn device__btn--vol-down"></span>`,
      ipad: `<span class="device__btn device__btn--power"></span>`,
    };
    const chrome = {
      iphone: `<div class="island"><i></i></div><div class="home-ind"></div>`,
      android: `
        <div class="android-status">
          <span>9:41</span>
          <span class="sb-r">
            <svg width="18" height="12" viewBox="0 0 24 16" fill="currentColor"><rect x="0" y="10" width="4" height="6" rx="1"/><rect x="6" y="7" width="4" height="9" rx="1"/><rect x="12" y="4" width="4" height="12" rx="1"/><rect x="18" y="0" width="4" height="16" rx="1" opacity=".35"/></svg>
            <svg width="22" height="12" viewBox="0 0 30 16" fill="none"><rect x="1" y="2.6" width="24" height="10.8" rx="3" stroke="currentColor" stroke-width="2"/><rect x="3.8" y="5.2" width="15" height="5.6" rx="1.4" fill="currentColor"/><rect x="26.4" y="6" width="2.6" height="4" rx="1.2" fill="currentColor"/></svg>
          </span>
        </div>
        <div class="camerabar"><i></i><i></i></div>
        <div class="navpill"></div>`,
      ipad: `<span class="device__cam"></span>`,
    };
    return `
      <div class="${extraClass} device device--${device}">
        ${btns[device]}
        ${device === 'ipad' ? '<div class="device__body">' : ''}
        <div class="device__shell">
          ${device === 'ipad' ? '<span class="device__cam"></span>' : ''}
          <div class="device__screen">
            <img src="${shot}" alt="">
            ${device === 'iphone' ? '<div class="island"><i></i></div><div class="home-ind"></div>' : ''}
            ${device === 'android' ? '<div class="camerabar"><i></i><i></i></div><div class="navpill"></div>' : ''}
            ${device === 'ipad' ? '<div class="home-ind"></div>' : ''}
          </div>
        </div>
        ${device === 'ipad' ? '</div>' : ''}
      </div>`;
  }

  for (const el of document.querySelectorAll('[data-shot]')) {
    const shotKey = el.dataset.shot || key;
    const extra = el.className;
    const wrap = document.createElement('div');
    wrap.innerHTML = frameHTML(extra, shotKey).trim();
    el.replaceWith(wrap.firstElementChild);
  }
})();
