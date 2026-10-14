import { onboardingCompletado, parseOnboardingProfile } from './onboarding-profile';

describe('parseOnboardingProfile', () => {
  it('cuenta vieja: JSON null → no completó (ven el cuestionario)', () => {
    expect(parseOnboardingProfile(null)).toBeNull();
    expect(onboardingCompletado(null)).toBe(false);
  });

  it('no trata un array como perfil completo', () => {
    expect(parseOnboardingProfile([])).toBeNull();
  });

  it('rechaza strings vacíos (payload “completo” en blanco)', () => {
    expect(
      parseOnboardingProfile({
        categoria: '  ',
        obstaculo: 'x',
        metaTresMeses: 'x',
        momentoDia: 'x',
        diasPorSemana: 3,
        insignia: 'x',
        completadoEn: '2026-09-10T00:00:00.000Z',
      }),
    ).toBeNull();
  });

  it('acepta un perfil válido y el ciclo opcional', () => {
    const profile = parseOnboardingProfile({
      categoria: 'Estudios',
      obstaculo: 'Procrastinación',
      metaTresMeses: 'Rendir',
      momentoDia: 'Mañana',
      diasPorSemana: 4,
      insignia: 'Estudiante matutino',
      completadoEn: '2026-09-10T00:00:00.000Z',
      cicloInicio: '2026-09-10T00:00:00.000Z',
      cicloDias: 90,
    });
    expect(profile).toMatchObject({
      categoria: 'Estudios',
      cicloDias: 90,
    });
    expect(onboardingCompletado(profile)).toBe(true);
  });
});
