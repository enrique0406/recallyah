import { useEffect, useRef } from "react";
import { useAuth } from "../../auth/AuthContext";
import {
  addCustomerInfoListener,
  getCustomerInfoSafe,
  identifyRevenueCatUser,
  logOutRevenueCatUser,
  reconcileProFromEntitlement,
} from "./RevenueCatService";

/**
 * Mantiene RevenueCat pegado a la sesión de Recallyah:
 *
 *  · **appUserID**: identifica al loguear (o si ya había sesión al arrancar),
 *    desidentifica al desloguear, y reidentifica si cambia el usuario (dos
 *    cuentas en el mismo dispositivo). Usa el `id` estable de `AuthUser`, no el
 *    email. RevenueCat se configura antes, en el boot de `RootLayout`
 *    (`initRevenueCat()`); acá solo se sigue el `id`.
 *
 *  · **Pro**: refleja el entitlement `pro` de RevenueCat en `user.isPro`. SOLO
 *    lo ENCIENDE — apagar el Pro es del backend (una cuenta con Pro regalado no
 *    tiene entitlement y no debe perderlo acá). Es lo que hace que una compra
 *    (o una renovación, o una compra hecha en otro dispositivo) se refleje en la
 *    app mientras el backend no consuma el estado de RevenueCat.
 */
export function RevenueCatSync() {
  const { user, status, setUser } = useAuth();
  // Último `id` ya sincronizado, para no repetir logIn/logOut en cada render.
  const sincronizado = useRef<string | null>(null);
  // El listener de CustomerInfo se registra UNA vez: lee el user/setUser
  // actuales por ref para no re-suscribirse en cada cambio de sesión.
  const userRef = useRef(user);
  userRef.current = user;
  const setUserRef = useRef(setUser);
  setUserRef.current = setUser;

  useEffect(() => {
    if (status === "loading") return;
    const actual = user?.id ?? null;
    if (actual === sincronizado.current) return;
    sincronizado.current = actual;
    void (async () => {
      if (actual) await identifyRevenueCatUser(actual);
      else await logOutRevenueCatUser();
      // Tras (des)identificar, el CustomerInfo puede haber cambiado de dueño:
      // reflejamos el entitlement de la cuenta que quedó activa.
      const info = await getCustomerInfoSafe();
      reconcileProFromEntitlement(info, userRef.current, setUserRef.current);
    })();
  }, [status, user]);

  useEffect(() => {
    return addCustomerInfoListener((info) => {
      reconcileProFromEntitlement(info, userRef.current, setUserRef.current);
    });
  }, []);

  return null;
}
