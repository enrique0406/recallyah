import { QueryClient } from "@tanstack/react-query";

// Cliente de react-query único para la app. Defaults conservadores para móvil:
// - staleTime 30s: evita refetches en cada foco durante navegación rápida.
// - retry 1: una reintento ante fallo de red transitorio (el api-client ya
//   distingue 401 y limpia el token).
// - gcTime 24h: el snapshot NO se tira de memoria al desmontar una pantalla. Con
//   el default (5 min), volver a una tab tras un rato re-fetcheaba y re-parseaba
//   todo (~950 completions) mostrando el spinner de nuevo.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 24 * 60 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
