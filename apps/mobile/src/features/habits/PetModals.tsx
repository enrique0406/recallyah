import { useEffect } from "react";
import { Image } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import * as SecureStore from "expo-secure-store";
import type { GeckoType } from "@recallyah/schemas";
import { create } from "zustand";
import { CardModal, ModalButton, ModalPill, ModalText, ModalTitle } from "../../shell/CardModal";
import { playFx } from "../../lib/sound";
import { GECKO_SPAN, geckoName, geckoOrder, unlockedGeckoCount, withinGeckoPoints } from "../../domain/pet";
import { geckoFrames } from "./petFrames";

// Modales del personaje (spec Parte 7, filas 6 y 7):
//  · "Te falta muy poco para desbloquear a [personaje]" — una sola vez por
//    personaje, cuando quedan CERCA_XP o menos para completarlo.
//  · "¡Felicidades! Has desbloqueado a [personaje]" — al cruzar los 2700 puntos.
// Los dispara el completado (useSetCount) comparando los puntos del servidor
// antes y después.

/** "Muy poco" = menos de lo que se gana en un día normal (~45 XP). */
export const CERCA_XP = 50;

type PetModal = { tipo: "cerca"; gecko: GeckoType; faltan: number } | { tipo: "desbloqueado"; gecko: GeckoType };
const usePetModal = create<{ modal: PetModal | null }>(() => ({ modal: null }));

const cercaKey = (n: number) => `recallyah.pet-cerca-${n}`;

/** Compara los puntos antes/después de completar y abre el modal que toque. */
export async function checkPetMilestone(before: number, after: number, firstTipo: GeckoType | null): Promise<void> {
  if (!firstTipo || after <= before) return;
  const order = geckoOrder(firstTipo);
  const uBefore = unlockedGeckoCount(before);
  const uAfter = unlockedGeckoCount(after);
  if (uAfter > uBefore) {
    const gecko = order[uAfter - 1];
    if (gecko) usePetModal.setState({ modal: { tipo: "desbloqueado", gecko } });
    return;
  }
  // El siguiente que se va a desbloquear (si ya tiene los 3, no hay "cerca").
  const next = order[uAfter];
  if (!next) return;
  const faltan = GECKO_SPAN - withinGeckoPoints(after);
  const faltabanAntes = GECKO_SPAN - withinGeckoPoints(before);
  if (faltan > CERCA_XP || faltabanAntes <= CERCA_XP) return;
  try {
    if (await SecureStore.getItemAsync(cercaKey(uAfter))) return;
    await SecureStore.setItemAsync(cercaKey(uAfter), "1");
  } catch {
    // sin llavero: igual se muestra (a lo sumo, una vez por sesión)
  }
  usePetModal.setState({ modal: { tipo: "cerca", gecko: next, faltan } });
}

export function PetModals() {
  const modal = usePetModal((s) => s.modal);
  if (!modal) return null;
  return <PetModalView key={`${modal.tipo}:${modal.gecko}`} modal={modal} />;
}

function PetModalView({ modal }: { modal: PetModal }) {
  const { t } = useTranslation();
  const router = useRouter();
  const nombre = geckoName(modal.gecko);
  const frame = geckoFrames(modal.gecko, 1, "idle", "light")[0];
  const cerrar = () => {
    playFx("modal-cierra");
    usePetModal.setState({ modal: null });
  };

  useEffect(() => {
    playFx(modal.tipo === "desbloqueado" ? "personaje" : "modal-abre");
  }, [modal.tipo]);

  const art = frame ? (
    <Image
      source={frame}
      style={{ width: 84, height: 84 }}
      resizeMode="contain"
      // "Cerca": el personaje en silueta (todavía es sorpresa).
      tintColor={modal.tipo === "cerca" ? "#B9AFC2" : undefined}
    />
  ) : null;

  if (modal.tipo === "cerca") {
    return (
      <CardModal art={art}>
        <ModalTitle>{t("modales.cercaTitulo")}</ModalTitle>
        <ModalText>{t("modales.cercaMsg", { nombre })}</ModalText>
        <ModalPill>{t("modales.cercaXp", { n: modal.faltan })}</ModalPill>
        <ModalButton label={t("modales.seguir")} onPress={cerrar} />
      </CardModal>
    );
  }
  return (
    <CardModal art={art}>
      <ModalTitle>{t("modales.desbloqueadoTitulo")}</ModalTitle>
      <ModalText>{t("modales.desbloqueadoMsg", { nombre })}</ModalText>
      <ModalButton
        label={t("modales.verlo")}
        onPress={() => {
          cerrar();
          router.navigate("/habitos");
        }}
      />
    </CardModal>
  );
}
