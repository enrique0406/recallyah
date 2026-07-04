import { useProModal } from '@/data/proModal';

// Mini botón "Pro" en la barra superior (fijo, junto al asistente). Aparece en
// todas las secciones y abre el modal del plan Pro (muestra qué incluye y desde
// ahí se va al checkout). Antes llamaba al checkout directo: sin link de pago
// configurado solo tiraba un error y nunca se veía el plan.
export default function ProUpgradeButton() {
  const show = useProModal((s) => s.show);
  return (
    <button className="pro-fab" onClick={show} title="Mejorar a Pro" aria-label="Mejorar a Pro">
      Pro
    </button>
  );
}
