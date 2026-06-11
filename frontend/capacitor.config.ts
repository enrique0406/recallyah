import type { CapacitorConfig } from '@capacitor/cli';

// Config base de Capacitor. Todavía NO se generaron los proyectos nativos
// (no se corrió `cap add android/ios`); esto deja todo listo para hacerlo.
//
// - appId: identificador reverse-DNS PERMANENTE una vez publicado en las tiendas.
//   Cambialo a tu dominio real antes de publicar (ej. 'cr.recallyah.app').
// - webDir: 'dist' es la salida de `vite build` que Capacitor empaqueta.
const config: CapacitorConfig = {
  appId: 'com.recallyah.app',
  appName: 'Recallyah',
  webDir: 'dist',
  // El esquema https en Android da un "secure context" (necesario para varias
  // APIs web). El origen nativo será https://localhost (Android) / capacitor://localhost
  // (iOS): por eso el build móvil DEBE apuntar al backend con VITE_API_URL absoluto
  // (ver CAPACITOR.md). La web no usa este archivo.
  server: {
    androidScheme: 'https',
  },
};

export default config;
