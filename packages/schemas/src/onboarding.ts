import { z } from "zod";

export const onboardingProfileSchema = z.object({
  categoria: z.string(),
  obstaculo: z.string(),
  metaTresMeses: z.string(),
  momentoDia: z.string(),
  diasPorSemana: z.number().int().min(1).max(7),
  insignia: z.string(),
  completadoEn: z.string(),
});
export type OnboardingProfile = z.infer<typeof onboardingProfileSchema>;
