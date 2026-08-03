import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import type { Tag } from "@recallyah/schemas";
import { dialogError } from "../../shell/dialog";
import { useItemMutations } from "../routines/mutations";
import { StylePickerSheet } from "./StylePickerSheet";

// Host GLOBAL del picker de estilo. Vive UNA sola vez en la raíz y se abre por
// contexto. Motivo: el picker es un BottomSheet (Modal de RN), y montarlo DENTRO
// de otro Modal (el sheet de crear/editar evento) hace que en Android no aparezca
// —el Modal anidado no se muestra—. Montado en la raíz, cuando se abre queda como
// HERMANO del sheet del evento (no anidado) y se ve por encima. Mismo patrón que
// `CounterSheetProvider`.

type OpenFn = (tag: Tag, tags: Tag[]) => void;
const Ctx = createContext<OpenFn>(() => {});

/** Abre el picker de color/estilo para un tag. `tags` = todos (para colores tomados). */
export function useStylePicker(): OpenFn {
  return useContext(Ctx);
}

export function StylePickerProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { t: tr } = useTranslation();
  const { updateTagColor, updateTagSkin } = useItemMutations();
  const [state, setState] = useState<{ tag: Tag; tags: Tag[] } | null>(null);

  const open = useCallback<OpenFn>((tag, tags) => setState({ tag, tags }), []);
  const close = useCallback(() => setState(null), []);

  return (
    <Ctx.Provider value={open}>
      {children}
      <StylePickerSheet
        tag={state?.tag ?? null}
        tags={state?.tags ?? []}
        onClose={close}
        onGoStore={() => {
          close();
          router.push("/tienda");
        }}
        onEquipSkin={(skinId) => {
          const id = state?.tag.id;
          if (!id) return;
          updateTagSkin(id, skinId).catch((e: unknown) => {
            const msg = e instanceof ApiError ? e.message : tr("store.stylePicker.errorSkin");
            void dialogError(tr("common.ups"), msg);
          });
        }}
        onApply={(color) => {
          const id = state?.tag.id;
          close();
          if (!id) return;
          updateTagColor(id, color).catch((e: unknown) => {
            const msg = e instanceof ApiError ? e.message : tr("store.stylePicker.errorEstilo");
            void dialogError(tr("common.ups"), msg);
          });
        }}
      />
    </Ctx.Provider>
  );
}
