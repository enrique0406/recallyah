// Splash de arranque estilo "app nativa": el ícono de Recallyah entra grande y
// protagonista (escala + fade), respira mientras carga, y al estar lista la app
// hace un "bloom" (zoom out + fade) que revela la app detrás — la animación de
// entrada. Reemplaza al skeleton (que casi no se notaba).
//
// El montaje/desmontaje y los tiempos los controla BootGate (en main.tsx): este
// componente solo pinta y reacciona a `leaving`.
import i18n from '@/i18n/appI18n';
export default function SplashScreen({ leaving }: { leaving: boolean }) {
  return (
    <div
      className={`splash${leaving ? ' is-leaving' : ''}`}
      role="status"
      aria-label={i18n.t('common.cargando')}
    >
      <div className="splash-stage">
        <div className="splash-icon">
          <img src="/logo.png" alt="" draggable={false} />
        </div>
        <div className="splash-word">
          recall<b>yah</b>
        </div>
      </div>
    </div>
  );
}
