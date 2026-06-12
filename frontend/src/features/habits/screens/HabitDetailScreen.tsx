import { useNavigate, useParams } from 'react-router-dom';
import { useStore } from '@/data/store';
import { Back } from '@/shared/ui/icons';
import HabitDetailContent from '@/features/habits/components/HabitDetailContent';

// Pantalla completa del detalle (deep-link / URL directa). En la app, tocar un
// hábito abre el panel lateral (HabitDrawer); esto queda para enlaces directos.
export default function HabitDetailScreen() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const item = useStore((s) => s.items.find((it) => it.id === id));

  return (
    <div className="screen">
      <div className="detail-bar">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Volver">
          <Back />
        </button>
        <div className="spacer" />
      </div>
      {item ? (
        <HabitDetailContent item={item} onClose={() => navigate(-1)} />
      ) : (
        <div className="empty-mini">Este hábito ya no existe.</div>
      )}
    </div>
  );
}
