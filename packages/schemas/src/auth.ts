import { z } from "zod";
import { onboardingProfileSchema } from "./onboarding";

// --- Respuestas del backend (auth) ---

// Usuario público que devuelve el backend (PublicUser de auth.service).
// `email` puede venir null en sesiones legacy; el cliente web ya lo trata así,
// y al validar respuestas preferimos ser tolerantes con el formato (el backend
// ya validó el correo al registrar/loguear).
export const authUserSchema = z.object({
  id: z.string(),
  email: z.string().nullable(),
  name: z.string().nullable(),
  // Si el backend no lo manda (respuestas legacy), asumimos no verificado.
  emailVerified: z.boolean().optional().default(false),
  // Plan Pro (self-serve por ahora). Default false si el backend no lo manda.
  isPro: z.boolean().optional().default(false),
  // Consentimiento para mandar texto/voz al proveedor externo de IA. El default
  // false es deliberado: ante un backend viejo que no mande el campo, la app
  // vuelve a pedir el consentimiento en vez de asumir que ya lo dio.
  aiConsent: z.boolean().optional().default(false),
  // Perfil del cuestionario. Ausente = backend viejo (no forzar onboarding).
  // null = todavía no lo completó. Objeto = ya lo completó.
  onboardingProfile: onboardingProfileSchema.nullable().optional(),
  onboardingCompletado: z.boolean().optional(),
});
export type AuthUser = z.infer<typeof authUserSchema>;

// Respuesta de login/register/google. En modo nativo (header `X-Auth-Mode: token`)
// el backend incluye `token` en el body; en web (cookie httpOnly) no viene.
export const authResponseSchema = authUserSchema.extend({
  token: z.string().optional(),
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

// `GET /auth/me` devuelve el usuario o null (sin sesión / usuario borrado).
export const meResponseSchema = authUserSchema.nullable();

// Confirmaciones planas.
export const okSchema = z.object({ ok: z.literal(true) });
export type Ok = z.infer<typeof okSchema>;

// `POST /auth/logout-all` rota el token; en modo nativo devuelve el nuevo.
export const logoutAllResponseSchema = z.object({
  ok: z.literal(true),
  token: z.string().optional(),
});

// --- Entradas (validación del lado del cliente, espejo de los DTO del backend) ---

export const loginInputSchema = z.object({
  email: z.email().max(254),
  password: z.string().max(72),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

// bcrypt trunca a 72 bytes y el backend exige >= 8 (ver RegisterDto).
export const registerInputSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(8).max(72),
  name: z.string().max(80).optional(),
});
export type RegisterInput = z.infer<typeof registerInputSchema>;
