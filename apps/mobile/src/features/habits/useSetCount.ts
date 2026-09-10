import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot } from "@recallyah/schemas";
import { SNAPSHOT_KEY, setCompletionCount } from "./api";
import { scheduleSnapshotRefresh } from "../data/refresh";

interface Vars {
  itemId: string;
  day: string;
  count: number;
  timerEndsAt?: string | null;
}

export function useSetCount(): (
  itemId: string,
  day: string,
  count: number,
  timerEndsAt?: string | null,
) => void {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ itemId, day, count, timerEndsAt }: Vars) =>
      setCompletionCount(itemId, day, count, timerEndsAt),
    onMutate: async ({ itemId, day, count, timerEndsAt }: Vars) => {
      const wasFetching = qc.getQueryState(SNAPSHOT_KEY)?.fetchStatus === "fetching";
      await qc.cancelQueries({ queryKey: SNAPSHOT_KEY });
      const previous = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
      const next = Math.max(0, Math.round(count));
      qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, (curr) => {
        if (!curr) return curr;
        const others = curr.completions.filter(
          (c) => !(c.itemId === itemId && c.day === day),
        );
        const existing = curr.completions.find(
          (c) => c.itemId === itemId && c.day === day,
        );
        const ends =
          timerEndsAt === undefined
            ? existing?.timerEndsAt || undefined
            : timerEndsAt || undefined;
        if (next <= 0 && !ends) return { ...curr, completions: others };
        const c = existing
          ? { ...existing, count: Math.max(next, 0), timerEndsAt: ends }
          : {
              id: `optimistic-${itemId}-${day}`,
              itemId,
              day,
              count: Math.max(next, 0),
              timerEndsAt: ends,
            };
        return { ...curr, completions: [...others, c] };
      });
      return { previous, wasFetching };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) qc.setQueryData(SNAPSHOT_KEY, context.previous);
    },
    onSettled: (_data, _err, _vars, context) => {
      if (context?.wasFetching) void qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
      else scheduleSnapshotRefresh(qc);
    },
  });
  return (itemId, day, count, timerEndsAt) =>
    mutation.mutate({ itemId, day, count, timerEndsAt });
}
