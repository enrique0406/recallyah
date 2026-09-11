import { Crown, Medal, Users } from "lucide-react-native";
import type { LigaBoard } from "./api";

// Un trazo, un color. Nada de ilustraciones por tier: escala sin assets.
const TIER_INK: Record<number, string> = {
  1: "#b08d57",
  2: "#8a9cb0",
  3: "#c9a227",
  4: "#6a8a9a",
  5: "#5a4a7a",
};

export function LeagueMark({ board, size = 28 }: { board: LigaBoard; size?: number }) {
  if (board.group.type === "private") {
    return <Users size={size} color="#22334a" strokeWidth={2.2} />;
  }
  const tier = board.league?.tier ?? 1;
  const color = TIER_INK[tier] ?? TIER_INK[1];
  if (tier >= 5) return <Crown size={size} color={color} strokeWidth={2.2} />;
  return <Medal size={size} color={color} strokeWidth={2.2} />;
}
