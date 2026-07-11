import { useProModal } from '@/data/proModal';
import { isPro } from '@/shared/pro';

// Mini botón "Pro" en la barra superior (fijo, junto al asistente). Aparece en
// todas las secciones y abre el modal del plan Pro. Si el usuario YA es Pro, no
// se muestra (nada que ofrecer).
export default function ProUpgradeButton() {
  const show = useProModal((s) => s.show);
  if (isPro()) return null;
  return (
    <button className="pro-fab" onClick={show} title="Mejorar a Pro" aria-label="Mejorar a Pro">
      Pro
    </button>
  );
}
