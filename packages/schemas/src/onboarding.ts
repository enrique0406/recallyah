import { z } from "zod";

export const cicloDiasSchema = z.union([
  z.literal(7),
  z.literal(15),
  z.literal(30),
  z.literal(90),
  z.literal(180),
  z.literal(365),
]);

export const onboardingProfileSchema = z.object({
  categoria: z.string(),
  obstaculo: z.string(),
  metaTresMeses: z.string(),
  momentoDia: z.string(),
  diasPorSemana: z.number().int().min(1).max(7),
  insignia: z.string(),
  completadoEn: z.string(),
  /** Inicio del ciclo actual de la barra. Si falta, se usa completadoEn. */
  cicloInicio: z.string().optional(),
  /** Largo del ciclo en días (15, 30, 90, 180, 365). Default 90. */
  cicloDias: cicloDiasSchema.optional(),
});
export type OnboardingProfile = z.infer<typeof onboardingProfileSchema>;
