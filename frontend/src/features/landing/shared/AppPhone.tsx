import { APP_SHOTS, type AppShotKey } from './appShots';
import './app-phone.css';

// Marco de teléfono (CSS) con una captura real de la app adentro.
export default function AppPhone({
  shot,
  alt,
  className = '',
}: {
  shot: AppShotKey;
  alt: string;
  className?: string;
}) {
  return (
    <div className={`app-phone ${className}`}>
      <div className="app-phone-screen">
        <span className="app-phone-island" aria-hidden="true" />
        <img src={APP_SHOTS[shot]} alt={alt} width={600} height={1127} loading="lazy" decoding="async" />
      </div>
    </div>
  );
}
