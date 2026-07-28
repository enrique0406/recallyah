import { createApiClient } from "@recallyah/api-client";
import { secureStoreTokenStorage } from "./secure-store-storage";

// Base absoluta del backend NestJS. La cookie httpOnly no viaja desde el cliente
// nativo, así que mobile siempre va por Bearer (authMode "token").
//
// En dev apuntá a la IP de tu LAN (no `localhost`: en un dispositivo físico eso
// es el propio teléfono). Definí `EXPO_PUBLIC_API_URL` en `.env` o al lanzar:
//   EXPO_PUBLIC_API_URL=http://192.168.0.10:8787/api
const baseUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8787/api";

// SOLO DESARROLLO. Traza cada request para verificar que sale con el Bearer del
// llavero y con qué responde el backend. Se engancha por el `fetch` inyectable
// del cliente, así que no toca el paquete compartido. En release, `__DEV__` es
// false y se usa el `fetch` global tal cual.
//
// Formato:  🌐 → GET /data  auth: Bearer eyJhbGciOiJI…(211)
//           🌐 ← 200 GET /data  (312ms)
//
// Poné esto en true SOLO si necesitás copiar el JWT entero para curl. Imprime la
// credencial completa en el log de Metro: volvelo a false apenas termines.
const MOSTRAR_TOKEN_COMPLETO = false;

const devFetch: typeof fetch = async (input, init) => {
  const url = typeof input === "string" ? input : String(input);
  const ruta = url.startsWith(baseUrl) ? url.slice(baseUrl.length) : url;
  const metodo = init?.method ?? "GET";

  const headers = new Headers(init?.headers as HeadersInit | undefined);
  const auth = headers.get("Authorization");
  const authInfo = !auth
    ? "auth: (SIN header Authorization)"
    : MOSTRAR_TOKEN_COMPLETO
      ? `auth: ${auth}`
      : `auth: Bearer ${auth.slice(7, 27)}…(${auth.length - 7})`;

  console.log(`🌐 → ${metodo} ${ruta}  ${authInfo}`);
  const desde = Date.now();
  try {
    const res = await fetch(input, init);
    const ms = Date.now() - desde;
    // El cuerpo solo se lee (sobre una copia) cuando falla: clonar el snapshot
    // entero en cada GET sería tirar memoria a la basura.
    const detalle = res.ok ? "" : `  ${await res.clone().text()}`;
    console.log(`🌐 ← ${res.status} ${metodo} ${ruta}  (${ms}ms)${detalle}`);
    return res;
  } catch (err) {
    console.log(`🌐 ✖ ${metodo} ${ruta}  (${Date.now() - desde}ms)  ${String(err)}`);
    throw err;
  }
};

export const api = createApiClient({
  baseUrl,
  authMode: "token",
  storage: secureStoreTokenStorage,
  fetch: __DEV__ ? devFetch : undefined,
  onUnauthorized: () => {
    // El token murió (401). Cuando exista la pantalla de login con expo-router,
    // acá se redirige a `/login`. Por ahora el cliente ya olvidó el token.
  },
});
