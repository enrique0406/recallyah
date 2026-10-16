import { useProModal } from '@/data/proModal';
import { isPro } from '@/shared/pro';
import i18n from '@/i18n/appI18n';

// Mini botón "Pro" en la barra superior (fijo, junto al asistente). Aparece en
// todas las secciones y abre el modal del plan Pro. Si el usuario YA es Pro, no
// se muestra (nada que ofrecer).
export default function ProUpgradeButton() {
  const show = useProModal((s) => s.show);
  if (isPro()) return null;
  return (
    <button className="pro-fab" onClick={show} title={i18n.t('ajustes.plan.mejorar')} aria-label={i18n.t('ajustes.plan.mejorar')}>
      Pro
    </button>
  );
}
