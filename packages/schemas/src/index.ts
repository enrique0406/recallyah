import { z } from "zod";

/** Plan free: tope de tags por usuario (colores fijos, definidos en core). */
export const TAG_MAX = 5;

/**
 * Schema de dominio de un hábito.
 * Es el ejemplo "real" que une el monorepo: lo consume la app mobile para
 * probar la resolución del paquete del workspace.
 */
export const habitSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(60),
  tags: z.array(z.string()).max(TAG_MAX),
  streak: z.number().int().min(0),
});

export type Habit = z.infer<typeof habitSchema>;

// Contrato de auth contra el backend NestJS (login/register/google/me…).
export * from "./auth";
