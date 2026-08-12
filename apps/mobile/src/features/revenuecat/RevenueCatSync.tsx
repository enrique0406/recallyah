import { useEffect, useRef } from "react";
import { useAuth } from "../../auth/AuthContext";
import { identifyRevenueCatUser, logOutRevenueCatUser } from "./RevenueCatService";

/**
 * Mantiene el `appUserID` de RevenueCat sincronizado con la sesión de
 * Recallyah: identifica al loguear (o si ya había sesión al arrancar),
 * desidentifica al desloguear, y reidentifica si cambia el usuario (dos
 * cuentas en el mismo dispositivo). RevenueCat en sí se configura antes, en el
 * boot de `RootLayout` (`initRevenueCat()`) — acá solo se sigue el `id`.
 */
export function RevenueCatSync() {
  const { user, status } = useAuth();
  // Último `id` ya sincronizado, para no repetir logIn/logOut en cada render.
  const sincronizado = useRef<string | null>(null);

  useEffect(() => {
    if (status === "loading") return;
    const actual = user?.id ?? null;
    if (actual === sincronizado.current) return;
    sincronizado.current = actual;
    if (actual) void identifyRevenueCatUser(actual);
    else void logOutRevenueCatUser();
  }, [status, user]);

  return null;
}
