// Carga de Google Identity Services (GIS) para el login con Google. El cliente
// obtiene un ID token y el backend lo verifica (ver AuthService.loginWithGoogle).

export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string) ?? '';

export interface GoogleCredentialResponse {
  credential: string; // ID token (JWT)
}

interface GoogleIdApi {
  initialize(config: {
    client_id: string;
    callback: (res: GoogleCredentialResponse) => void;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
  prompt(): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

const SRC = 'https://accounts.google.com/gsi/client';
let loader: Promise<GoogleIdApi> | null = null;

export function loadGoogleIdentity(): Promise<GoogleIdApi> {
  if (loader) return loader;
  loader = new Promise<GoogleIdApi>((resolve, reject) => {
    const ready = window.google?.accounts?.id;
    if (ready) return resolve(ready);

    const script = document.createElement('script');
    script.src = SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const api = window.google?.accounts?.id;
      if (api) resolve(api);
      else reject(new Error('Google Identity no se inicializó'));
    };
    script.onerror = () => reject(new Error('No se pudo cargar Google Identity'));
    document.head.appendChild(script);
  });
  return loader;
}
