import { openProCheckout } from '@/shared/pro';

// Mini botón "Pro" en la barra superior (fijo, junto al asistente). Aparece en
// todas las secciones y lleva al checkout del plan Pro.
export default function ProUpgradeButton() {
  return (
    <button
      className="pro-fab"
      onClick={openProCheckout}
      title="Mejorar a Pro"
      aria-label="Mejorar a Pro"
    >
      Pro
    </button>
  );
}
