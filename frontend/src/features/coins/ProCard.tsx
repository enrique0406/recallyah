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
            <Check size={14} /> Activo
          </span>
        )}
      </div>

      <div className="procard__title">Recallyah Pro</div>
      <div className="procard__sub">
        {activo
          ? 'Eventos, etiquetas e IA sin límites. Gracias por el apoyo.'
          : 'Eventos ilimitados, todos los colores de etiqueta e IA sin tope diario.'}
      </div>

      {!activo && (
        <div className="procard__cta">
          {hayCheckout ? (
            <button type="button" className="btn-primary" onClick={openProCheckout}>
              Conseguir Pro
            </button>
          ) : (
            <button type="button" className="btn-primary" disabled>
              Próximamente
            </button>
          )}
          <button type="button" className="procard__mas" onClick={verDetalle}>
            Ver qué incluye
          </button>
        </div>
      )}
    </div>
  );
}
