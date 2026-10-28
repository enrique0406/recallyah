import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useAuth } from "../../auth/AuthContext";

// Membresía del gimnasio al que está vinculada la cuenta (Oscar, 26 oct): de
// qué gym es y hasta cuándo pagó la mensualidad (`dueDate`, "YYYY-MM-DD"). Si la
// cuenta no está vinculada a ningún gimnasio, `membership` viene null y Ajustes
// no muestra la sección.

export interface GymMembership {
  gym: string;
  /** Mensualidad del gym pagada hasta esta fecha ("YYYY-MM-DD"). */
  dueDate: string;
}

export const GYM_MEMBERSHIP_KEY = ["gym-membership"] as const;

export function useGymMembership() {
  const { status } = useAuth();
  return useQuery({
    queryKey: GYM_MEMBERSHIP_KEY,
    queryFn: () => api.request<{ membership: GymMembership | null }>("/gym-join/membership"),
    enabled: status === "authed",
    staleTime: 60_000,
    refetchOnMount: "always",
    retry: false,
  });
}
