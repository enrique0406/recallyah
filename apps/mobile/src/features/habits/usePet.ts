import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { GeckoType, Pet } from "@recallyah/schemas";
import { api } from "../../lib/api";
import { SNAPSHOT_KEY, fetchSnapshot } from "./api";
import {
  connectionStreak,
  EMPTY_PET,
  geckoOrder,
  geckoPhase,
  incubationDayCount,
  INCUBATION_DAYS,
  petPoints,
  phaseProgress,
  phaseTarget,
  unlockedGeckoCount,
  withinGeckoPoints,
} from "../../domain/pet";

export interface PetView {
  phase: "egg" | "hatching" | "born";
  pet: Pet;
  incubated: number; // días distintos con la app abierta (0..3)
  connStreak: number; // racha de conexión
  currentType: GeckoType | null; // gecko activo
  order: GeckoType[]; // los 3 tipos en orden desde el eclosionado
  unlocked: number; // cuántos geckos desbloqueados (1..3)
  viewedPhase: number; // 1..3
  points: number; // puntos totales (1 por completion) — para detectar avances
  within: number; // puntos dentro del gecko actual (0..270)
  target: number; // meta de la fase (80/160/270)
  progress: number; // 0..1 de la fase actual
  hatch: () => void;
}

// Estado y progreso de la mascota, derivado del snapshot (pet/appDays/completions).
export function usePet(): PetView {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const pet = data?.pet ?? EMPTY_PET;
  const appDays = data?.appDays ?? [];
  const completions = data?.completions ?? [];

  const incubated = incubationDayCount(appDays);
  const connStreak = connectionStreak(appDays);
  const points = petPoints(completions);
  const order = geckoOrder(pet.tipo);
  const unlocked = unlockedGeckoCount(points);
  const currentType = order[unlocked - 1] ?? pet.tipo;
  const within = withinGeckoPoints(points);
  const viewedPhase = geckoPhase(within);

  const phase: PetView["phase"] = pet.eclosionado
    ? "born"
    : incubated >= INCUBATION_DAYS
      ? "hatching"
      : "egg";

  const hatchMut = useMutation({
    mutationFn: () => api.request("/pet/hatch", { method: "POST", body: {} }),
    onSettled: () => qc.invalidateQueries({ queryKey: SNAPSHOT_KEY }),
  });

  return {
    phase,
    pet,
    incubated,
    connStreak,
    currentType,
    order,
    unlocked,
    viewedPhase,
    points,
    within,
    target: phaseTarget(within),
    progress: phaseProgress(within),
    hatch: () => {
      if (!pet.eclosionado) hatchMut.mutate();
    },
  };
}
