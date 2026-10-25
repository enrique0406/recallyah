import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useAuth } from "../../auth/AuthContext";

// Clases que el GIMNASIO le envió a esta persona (Oscar, 17 oct). Si no le envió
// ninguna, la lista viene vacía y la app no muestra la sección "Clases".

export type FieldMode = "off" | "optional" | "required";

export interface ClassFields {
  cedula: FieldMode;
  telefono: FieldMode;
  nivel: FieldMode;
  nota: FieldMode;
  acompanante: boolean;
  custom: { id: string; label: string; mode: "optional" | "required" }[];
}

export interface ClassAnswers {
  cedula?: string;
  telefono?: string;
  nivel?: string;
  nota?: string;
  custom?: Record<string, string>;
}

export interface GymClassItem {
  id: string;
  title: string;
  description: string | null;
  instructor: string | null;
  location: string | null;
  startsAt: string;
  durationMin: number;
  capacity: number | null;
  gym: string;
  fields: ClassFields;
  seatsTaken: number;
  full: boolean;
  /** Rutina que se trabaja en la clase (la elige el gimnasio); null si no tiene. */
  routine: { name: string; exercises: { name: string; sets: number; reps: number; restSec: number; note: string | null }[] } | null;
  response: { status: "going" | "declined"; answers: ClassAnswers; companion: boolean; reminderMin: number | null } | null;
}

export interface GymClassesData {
  classes: GymClassItem[];
  pending: number;
  prefill: { cedula?: string; telefono?: string };
}

export const GYM_CLASSES_KEY = ["gym-classes"] as const;

export function useGymClasses() {
  const { status } = useAuth();
  return useQuery({
    queryKey: GYM_CLASSES_KEY,
    queryFn: () => api.request<GymClassesData>("/gym-classes"),
    enabled: status === "authed",
    staleTime: 30_000,
    refetchOnMount: "always",
    // Igual que desafíos/ligas: sin esto, una clase nueva del gym no aparece
    // hasta que la app se vuelva a abrir de cero (el componente de Inicio no
    // se desmonta solo por mandar la app a segundo plano).
    refetchInterval: 60_000,
    retry: false,
  });
}

export async function respondToClass(
  id: string,
  body: { status: "going" | "declined"; answers?: ClassAnswers; companion?: boolean; reminderMin?: number | null },
) {
  return api.request<{ ok: true }>(`/gym-classes/${id}/respond`, { method: "POST", body });
}
