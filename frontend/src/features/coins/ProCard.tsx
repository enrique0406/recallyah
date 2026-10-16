import { useTranslation } from 'react-i18next';
import { Check, Sparkles } from '@/shared/ui/icons';
import { useProModal } from '@/data/proModal';
import { PRO_CHECKOUT_URL, isPro, openProCheckout } from '@/shared/pro';

// Tarjeta de Pro dentro de la tienda: el lugar donde uno espera encontrar lo que se
// compra. Reemplaza al botón flotante que vivía arriba a la derecha.
//
// Tres estados, y el tercero es el que evita prometer algo que no existe:
//   1. Ya sos Pro         → "Activo", sin CTA. No hay nada que venderte.
//   2. Hay checkout       → precio + "Conseguir Pro", que abre el pago real.
//   3. No hay checkout    → "Próximamente", SIN precio.
//
// El caso 3 no es pereza: `ProModal.tsx` documenta que mostrar "$3.99/mes" cuando no
// hay forma de cobrar es prometer un cobro que no existe, y que el botón que hubo
// antes activaba Pro GRATIS. En la web todavía no hay checkout; el precio real lo
// pone la tienda del móvil. Por eso el precio se muestra SOLO si hay a dónde pagar.
export default function ProCard() {
  const { t } = useTranslation();
  const verDetalle = useProModal((s) => s.show);
  const activo = isPro();
  const hayCheckout = PRO_CHECKOUT_URL.length > 0;

  return (
    <div className={`procard ${activo ? 'procard--activo' : ''}`}>
      <div className="procard__head">
        <span className="procard__badge">
          <Sparkles size={14} /> Pro
        </span>
        {activo && (
          <span className="procard__estado">
            <Check size={14} /> {t('store.proBanner.activo')}
          </span>
        )}
      </div>

      <div className="procard__title">Recallyah Pro</div>
      <div className="procard__sub">
        {activo
          ? t('store.proBanner.subEsPro')
          : t('store.proBanner.subNoPro')}
      </div>

      {!activo && (
        <div className="procard__cta">
          {hayCheckout ? (
            <button type="button" className="btn-primary" onClick={openProCheckout}>
              {t('general.tienda.conseguirPro')}
            </button>
          ) : (
            <button type="button" className="btn-primary" disabled>
              {t('store.proximamenteTitulo')}
            </button>
          )}
          <button type="button" className="procard__mas" onClick={verDetalle}>
            {t('store.proBanner.verQueIncluye')}
          </button>
        </div>
      )}
    </div>
  );
}
