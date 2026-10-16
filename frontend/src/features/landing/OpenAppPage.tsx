import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

// Enlaces que se comparten fuera de la app (Oscar, 15 oct): el de AMIGO
// (recallyah.com/amigo/<código>) y el QR del GIMNASIO (recallyah.com/gym/<token>).
// Si la persona tiene la app, se abre ahí (recallyah://…); si no, queda en esta
// página con los botones para descargarla. Al instalarla, vuelve a abrir el enlace.
const APP_STORE_URL = 'https://apps.apple.com/app/id6794951200';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.recallyah.app';

export default function OpenAppPage({ kind }: { kind: 'amigo' | 'gym' }) {
  const { t } = useTranslation();
  const code = window.location.pathname.split('/').filter(Boolean)[1] ?? '';
  const deepLink = `recallyah://${kind}/${encodeURIComponent(code)}`;
  const [intentado, setIntentado] = useState(false);

  useEffect(() => {
    if (!code) return;
    // Intento automático de abrir la app; si no está instalada, no pasa nada y
    // a los 1,5 s se muestran las tiendas.
    window.location.href = deepLink;
    const id = setTimeout(() => setIntentado(true), 1500);
    return () => clearTimeout(id);
  }, [code, deepLink]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      <img src="/logo192.png" alt="" width={96} height={96} className="rounded-3xl" />
      <h1 className="text-2xl font-extrabold">{kind === 'amigo' ? t('modales.webAmigo') : t('modales.webGym')}</h1>
      {!intentado ? (
        <p className="opacity-80">{t('modales.webAbriendo')}</p>
      ) : (
        <>
          <a href={deepLink} className="w-full rounded-full bg-yellow-400 px-6 py-4 font-extrabold text-neutral-900">
            {t('modales.webAbrir')}
          </a>
          <p className="opacity-80">{t('modales.webDescargar')}</p>
          <div className="flex w-full flex-col gap-3">
            <a href={APP_STORE_URL} className="w-full rounded-full border-2 px-6 py-3 font-bold">
              App Store
            </a>
            <a href={PLAY_STORE_URL} className="w-full rounded-full border-2 px-6 py-3 font-bold">
              Google Play
            </a>
          </div>
        </>
      )}
    </main>
  );
}
