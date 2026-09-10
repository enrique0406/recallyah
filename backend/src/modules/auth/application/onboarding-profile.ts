import type { Prisma } from '@prisma/client';

export interface OnboardingProfile {
  categoria: string;
  obstaculo: string;
  metaTresMeses: string;
  momentoDia: string;
  diasPorSemana: number;
  insignia: string;
  completadoEn: string;
  cicloInicio?: string;
  cicloDias?: 15 | 30 | 90 | 180 | 365;
}

// Cuentas viejas (columna JSON null) y payloads rotos → null.
// El cliente trata `onboardingProfile === null` como “mostrar cuestionario”
// y no toca items/completions.
export function parseOnboardingProfile(
  value: Prisma.JsonValue | null | undefined,
): OnboardingProfile | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.categoria !== 'string' ||
    !v.categoria.trim() ||
    typeof v.obstaculo !== 'string' ||
    !v.obstaculo.trim() ||
    typeof v.metaTresMeses !== 'string' ||
    !v.metaTresMeses.trim() ||
    typeof v.momentoDia !== 'string' ||
    !v.momentoDia.trim() ||
    typeof v.diasPorSemana !== 'number' ||
    !Number.isInteger(v.diasPorSemana) ||
    v.diasPorSemana < 1 ||
    v.diasPorSemana > 7 ||
    typeof v.insignia !== 'string' ||
    !v.insignia.trim() ||
    typeof v.completadoEn !== 'string' ||
    !v.completadoEn.trim()
  ) {
    return null;
  }
  return {
    categoria: v.categoria,
    obstaculo: v.obstaculo,
    metaTresMeses: v.metaTresMeses,
    momentoDia: v.momentoDia,
    diasPorSemana: v.diasPorSemana,
    insignia: v.insignia,
    completadoEn: v.completadoEn,
    ...(typeof v.cicloInicio === 'string' && v.cicloInicio.trim()
      ? { cicloInicio: v.cicloInicio }
      : {}),
    ...(v.cicloDias === 15 ||
    v.cicloDias === 30 ||
    v.cicloDias === 90 ||
    v.cicloDias === 180 ||
    v.cicloDias === 365
      ? { cicloDias: v.cicloDias }
      : {}),
  };
}

export function onboardingCompletado(profile: OnboardingProfile | null): boolean {
  return profile !== null;
}
