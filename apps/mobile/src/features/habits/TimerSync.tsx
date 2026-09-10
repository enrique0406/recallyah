import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot, Item } from "@recallyah/schemas";
import { useAuth } from "../../auth/AuthContext";
import { fetchSnapshot, SNAPSHOT_KEY } from "./api";
import { useSetCount } from "./useSetCount";
import { timesPerDayOf } from "../../domain/lens";
import { clearRepTimer, finishDueTimer } from "./sessionTimer";
import { habitTimerNotificationStatus } from "../../../modules/timer-foreground";
import { celebrate } from "../celebration/confetti";
import { successHaptic } from "../../lib/haptics";

export function TimerSync() {
  const { status } = useAuth();
  const authed = status === "authed";
  const qc = useQueryClient();
  const setCount = useSetCount();
  const busy = useRef(false);

  const { data } = useQuery({
    queryKey: SNAPSHOT_KEY,
    queryFn: fetchSnapshot,
    enabled: authed,
  });

  useEffect(() => {
    if (!authed) return;

    const reconcile = async () => {
      if (busy.current) return;
      const snap = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY) ?? data;
      if (!snap) return;

      const native = habitTimerNotificationStatus();
      const active = snap.completions.filter((c) => c.timerEndsAt);
      if (active.length === 0 && native.status !== "cancelled") return;

      busy.current = true;
      try {
        for (const c of active) {
          const item = snap.items.find((it: Item) => it.id === c.itemId);
          if (!item) continue;
          if (native.status === "cancelled" && native.itemId === c.itemId) {
            await clearRepTimer(c.itemId, c.day, c.count ?? 0, setCount);
            continue;
          }
          const added = await finishDueTimer(
            item,
            c.day,
            c.count ?? 0,
            c.timerEndsAt ?? undefined,
            setCount,
          );
          if (added && (c.count ?? 0) + 1 >= timesPerDayOf(item)) {
            successHaptic();
            celebrate();
          }
        }
      } finally {
        busy.current = false;
      }
    };

    void reconcile();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void reconcile();
    });
    const id = setInterval(() => void reconcile(), 1000);
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, [authed, data, qc, setCount]);

  return null;
}
