import { useAuth } from "../../auth/AuthContext";
import { useSkeletonWindowOpen } from "../boot/useSkeletonGate";
import { GeckoToaster } from "./GeckoToaster";
import { useGeckoFeed } from "./useGeckoFeed";

// Junta el feed (pull + polling) con la capa visual, para que el layout raíz
// monte una sola cosa. Solo tira del backend con sesión iniciada.
//
// Y NUNCA antes que el armazón de carga: el orden del arranque es
// splash → armazón → contenido → notificaciones. Mientras la ventana del
// armazón siga abierta, el gecko no habla — un toast encima del skeleton
// anunciaría algo sobre datos que el usuario todavía no puede ver.
//
// Espera el feed además del toaster: así el primer pull no se gasta tapado, y el
// aviso llega cuando hay una app abajo a la que volver.
export function GeckoLayer() {
  const { status } = useAuth();
  const skeletonOpen = useSkeletonWindowOpen();
  const ready = status === "authed" && !skeletonOpen;

  useGeckoFeed(ready);
  return ready ? <GeckoToaster /> : null;
}
