// Punto de entrada de @recallyah/schemas: contrato compartido (Zod + tipos) que
// la app mobile valida contra el backend NestJS.

/** Tope de tags del plan gratis (espeja MAX_TAGS_FREE del backend). */
export const TAG_MAX = 5;

export * from "./onboarding";

// Contrato de auth (login/register/google/me…).
export * from "./auth";

// Dominio + snapshot de lectura de GET /api/data: items, completions, notes,
// pet, appDays y tags.
export * from "./data";
