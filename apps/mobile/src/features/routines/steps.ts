import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { DataSnapshot, RoutineStep } from "@recallyah/schemas";
import { SNAPSHOT_KEY } from "../habits/api";
import { api } from "../../lib/api";
import { uuidv4 } from "../../lib/uuid";
import { dialogError } from "../../shell/dialog";
import i18n from "../../i18n/config";
import { showPro } from "../config/pro";
import { showMiniToast } from "../../shell/MiniToast";

// Mini hábitos de las rutinas (igual que el store de la web): ejercicios tipo
// gimnasio que se marcan serie por serie. Escritura optimista sobre el snapshot y
// sync al servidor; si falla, se re-pide el snapshot.
export type StepFields = Partial<Omit<RoutineStep, "id" | "itemId" | "order">>;

/** Mini hábitos por rutina en el plan gratis (Oscar). Pro: sin tope. */
export const FREE_STEPS_PER_ROUTINE = 3;

// Las series de un mismo mini hábito se mandan EN ORDEN (si no, un toque rápido
// 1→2→3 podía llegar desordenado y quedar en 2).
const queue = new Map<string, Promise<unknown>>();
function enqueue(id: string, run: () => Promise<unknown>): void {
  const next = (queue.get(id) ?? Promise.resolve()).catch(() => undefined).then(run);
  queue.set(id, next);
}

/**
 * Series hechas ese día (0 = borra). Fuera del hook para que el completado de la
 * rutina (useSetCount) también pueda marcar/desmarcar sus mini hábitos.
 */
export function writeStepCount(qc: QueryClient, id: string, day: string, count: number): void {
  const next = Math.max(0, Math.round(count));
  qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, (s) => {
    if (!s) return s;
    const others = (s.stepCompletions ?? []).filter((c) => !(c.stepId === id && c.day === day));
    return { ...s, stepCompletions: next > 0 ? [...others, { stepId: id, day, count: next }] : others };
  });
  enqueue(id, () =>
    api.request(`/steps/${id}/count`, { method: "PUT", body: { day, count: next } }).catch(() => {
      void qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
      dialogError(i18n.t("common.ups"), i18n.t("common.errorReintentar"));
    }),
  );
}

/** ¿Todos los mini hábitos de la rutina tienen sus series hechas ese día? */
export function allStepsDone(snap: DataSnapshot | undefined, itemId: string, day: string): boolean {
  const steps = (snap?.steps ?? []).filter((s) => s.itemId === itemId);
  if (!steps.length) return false;
  const done = snap?.stepCompletions ?? [];
  return steps.every((s) => (done.find((c) => c.stepId === s.id && c.day === day)?.count ?? 0) >= s.sets);
}

export function useStepMutations(isPro: boolean) {
  const qc = useQueryClient();
  const patch = (fn: (s: DataSnapshot) => DataSnapshot) =>
    qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, (curr) => (curr ? fn(curr) : curr));
  const fail = () => {
    void qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
    dialogError(i18n.t("common.ups"), i18n.t("common.errorReintentar"));
  };

  // Los ejercicios de una rutina de gimnasio solo los cambia el gimnasio.
  const gymItem = (itemId: string | undefined): boolean => {
    const it = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY)?.items.find((x) => x.id === itemId);
    if (!it?.fromGym) return false;
    showMiniToast(i18n.t("rutina.gym.bloqueada"));
    return true;
  };
  const itemOfStep = (id: string) => qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY)?.steps?.find((s) => s.id === id)?.itemId;

  const addStep = (itemId: string, fields: StepFields & { text: string }): boolean => {
    if (gymItem(itemId)) return false;
    const text = fields.text.trim();
    if (!text) return false;
    const snap = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
    const own = (snap?.steps ?? []).filter((s) => s.itemId === itemId);
    if (!isPro && own.length >= FREE_STEPS_PER_ROUTINE) {
      showPro("steps");
      return false;
    }
    const step: RoutineStep = {
      id: uuidv4(),
      itemId,
      text,
      order: own.length,
      sets: fields.sets ?? 1,
      reps: fields.reps ?? null,
      durationSec: fields.durationSec ?? null,
      weightKg: fields.weightKg ?? null,
      restSec: fields.restSec ?? null,
      note: fields.note ?? null,
    };
    patch((s) => ({ ...s, steps: [...(s.steps ?? []), step] }));
    const { itemId: _i, order: _o, ...body } = step;
    enqueue(step.id, () => api.request(`/items/${itemId}/steps`, { method: "POST", body }).catch(fail));
    return true;
  };

  const updateStep = (id: string, fields: StepFields) => {
    if (gymItem(itemOfStep(id))) return;
    patch((s) => ({ ...s, steps: (s.steps ?? []).map((st) => (st.id === id ? { ...st, ...fields } : st)) }));
    enqueue(id, () => api.request(`/steps/${id}`, { method: "PATCH", body: fields }).catch(fail));
  };

  const deleteStep = (id: string) => {
    if (gymItem(itemOfStep(id))) return;
    patch((s) => ({
      ...s,
      steps: (s.steps ?? []).filter((st) => st.id !== id),
      stepCompletions: (s.stepCompletions ?? []).filter((c) => c.stepId !== id),
    }));
    enqueue(id, () => api.request(`/steps/${id}`, { method: "DELETE" }).catch(fail));
  };

  /** Series hechas ese día (0 = borra). */
  const setStepCount = (id: string, day: string, count: number) => writeStepCount(qc, id, day, count);

  return { addStep, updateStep, deleteStep, setStepCount };
}
