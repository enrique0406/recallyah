import { QueryClient } from "@tanstack/react-query";

// Cliente de react-query único para la app. Defaults conservadores para móvil:
// - staleTime 30s: evita refetches en cada foco durante navegación rápida.
// - retry 1: una reintento ante fallo de red transitorio (el api-client ya
//   distingue 401 y limpia el token).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
