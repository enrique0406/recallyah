import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from '@/shared/ui/icons';

const SEEN_KEY = 'recallyah:tutorial-gestos-visto';

// Mini tutorial de primera vez (solo en Rutinas, Oscar): un hábito de ejemplo se
// mueve SOLO y enseña los tres gestos que ya existen en las tarjetas:
//   deslizar a la derecha = listo · a la izquierda = pausar ·
//   mantener presionado = editar, archivar o borrar.
// Se ve una sola vez (indicador en localStorage, como el tutorial de widgets).
export default function GestureTutorial() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(SEEN_KEY) !== '1';
    } catch {
      return false;
    }
  });
  if (!open) return null;

  const close = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      // sin storage: igual se cierra
    }
    setOpen(false);
  };

  return (
    <div className="gtut" role="dialog" aria-modal="true" aria-labelledby="gtut-title">
      <div className="gtut__panel">
        <h2 id="gtut-title" className="gtut__title">
          {t('rutina.tutorial.titulo')}
        </h2>

        <div className="gtut__stage" aria-hidden="true">
          <div className="gtut__bg gtut__bg--done">{t('rutina.tutorial.listo')}</div>
          <div className="gtut__bg gtut__bg--pause">{t('rutina.tutorial.pausar')}</div>
          <div className="gtut__card">
            <span className="gtut__check" />
            <span className="gtut__text">{t('rutina.tutorial.ejemplo')}</span>
          </div>
          <div className="gtut__menu">
            <span>{t('rutina.tutorial.editar')}</span>
            <span>{t('rutina.tutorial.archivar')}</span>
            <span>{t('rutina.tutorial.borrar')}</span>
          </div>
        </div>

        <ul className="gtut__steps">
          <li className="gtut__step gtut__step--1">{t('rutina.tutorial.paso1')}</li>
          <li className="gtut__step gtut__step--2">{t('rutina.tutorial.paso2')}</li>
          <li className="gtut__step gtut__step--3">{t('rutina.tutorial.paso3')}</li>
        </ul>

        <button type="button" className="gtut__ok" onClick={close}>
          <Check size={16} /> {t('dialog.entendido')}
        </button>
      </div>
    </div>
  );
}
