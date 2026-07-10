import { useAuth } from "../../auth/AuthContext";
import { GeckoToaster } from "./GeckoToaster";
import { useGeckoFeed } from "./useGeckoFeed";

// Junta el feed (pull + polling) con la capa visual, para que el layout raíz
// monte una sola cosa. Solo tira del backend con sesión iniciada.
export function GeckoLayer() {
  const { status } = useAuth();
  useGeckoFeed(status === "authed");
  return <GeckoToaster />;
}
