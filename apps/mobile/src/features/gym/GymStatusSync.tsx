import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import { playFx, vibrar } from "../../lib/sound";
import { CardModal, ModalButton, ModalText, ModalTitle } from "../../shell/CardModal";

// Resultado de la solicitud al gimnasio (no estaba en la lista y el gym decidió
// en el panel): al entrar a la app se avisa UNA vez si lo aprobó (con el Pro y
// su vencimiento) o si no. Oscar, 15 oct.
type Resultado = { id: string; estado: "aprobado" | "rechazado"; gym: string; vence: string | null };

export function GymStatusSync() {
  const { status, setUser } = useAuth();
  const { t, i18n } = useTranslation();
  const [res, setRes] = useState<Resultado | null>(null);

  useEffect(() => {
    if (status !== "authed") return;
    let vivo = true;
    api
      .request<{ resultado: Resultado | null }>("/gym-join/status")
      .then(async ({ resultado }) => {
        if (!vivo || !resultado) return;
        if (resultado.estado === "aprobado") {
          // Ya es Pro: refrescar el usuario para que la app lo sepa.
          const me = await api.me().catch(() => null);
          if (me) setUser(me);
        }
        if (resultado.estado === "aprobado") vibrar("personaje");
        else playFx("aviso");
        setRes(resultado);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  if (!res) return null;
  const cerrar = () => {
    playFx("modal-cierra");
    void api.request(`/gym-join/status/${res.id}/seen`, { method: "POST" }).catch(() => undefined);
    setRes(null);
  };
  const fecha = (day: string) =>
    new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${day}T12:00:00`));

  return (
    <CardModal>
      {res.estado === "aprobado" ? (
        <>
          <ModalTitle>{t("modales.gymAprobadoTitulo")}</ModalTitle>
          <ModalText>{t("modales.gymProMsg", { fecha: res.vence ? fecha(res.vence) : "" })}</ModalText>
          <ModalButton label={t("modales.empezar")} onPress={cerrar} />
        </>
      ) : (
        <>
          <ModalTitle>{t("modales.gymNoSocioTitulo")}</ModalTitle>
          <ModalText>{t("modales.gymRechazadoMsg", { gym: res.gym })}</ModalText>
          <ModalButton label={t("racha.listo")} onPress={cerrar} />
        </>
      )}
    </CardModal>
  );
}
