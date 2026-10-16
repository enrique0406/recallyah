import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import { useAuth } from "../../src/auth/AuthContext";
import { useTheme } from "../../src/theme/useTheme";
import { playFx } from "../../src/lib/sound";
import { CardModal, ModalButton, ModalText, ModalTitle } from "../../src/shell/CardModal";
import { FRIENDS_KEY, acceptFriend } from "../../src/features/friends/api";
import { setPendingFriend } from "../../src/features/friends/pendingFriend";

// Enlace de amigo: recallyah://amigo/<código> (la web recallyah.com/amigo/<código>
// abre la app). Sin sesión: guarda el código y manda a entrar; al volver, acepta.
export default function AmigoLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { status } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const t = useTheme();
  const { t: tr } = useTranslation();
  const [res, setRes] = useState<{ ok: true; name: string } | { ok: false; msg: string } | null>(null);
  const done = useRef(false);

  useEffect(() => {
    if (!code) return;
    if (status === "guest") {
      setPendingFriend(code);
      router.replace("/login" as unknown as Href);
      return;
    }
    if (status !== "authed" || done.current) return;
    done.current = true;
    setPendingFriend(null);
    acceptFriend(code)
      .then((f) => {
        void qc.invalidateQueries({ queryKey: FRIENDS_KEY });
        playFx("reto-gana");
        setRes({ ok: true, name: f.name ?? "" });
      })
      .catch((e) => {
        playFx("aviso");
        setRes({ ok: false, msg: e instanceof ApiError && e.status === 400 ? tr("amigos.propio") : tr("amigos.enlaceInvalido") });
      });
  }, [code, status, router, qc, tr]);

  const salir = () => router.replace("/racha" as unknown as Href);

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      {!res ? <ActivityIndicator style={{ flex: 1 }} color={t.colors.accent} /> : null}
      {res ? (
        <CardModal>
          {res.ok ? (
            <>
              <ModalTitle>{tr("amigos.agregado")}</ModalTitle>
              <ModalText>{tr("amigos.agregadoMsg", { nombre: res.name })}</ModalText>
            </>
          ) : (
            <>
              <ModalTitle>{tr("common.ups")}</ModalTitle>
              <ModalText>{res.msg}</ModalText>
            </>
          )}
          <ModalButton label={tr("racha.listo")} onPress={salir} />
        </CardModal>
      ) : null}
    </View>
  );
}
