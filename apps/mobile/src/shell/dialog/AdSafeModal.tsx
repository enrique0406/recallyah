import { useEffect, useRef, type ComponentProps } from "react";
import { Modal, Platform } from "react-native";
import { releaseNativeOverlay, retainNativeOverlay } from "./dialogStore";

type Props = ComponentProps<typeof Modal>;

/**
 * `<Modal>` que avisa al contador de superficies nativas. AdMob no puede
 * presentarse encima: en iOS el video queda detrás de la app y todo se pega.
 *
 * En iOS el cierre real es `onDismiss` (el UIViewController ya se fue). En
 * Android el Dialog se va con `visible=false`, así que soltamos al toque.
 */
export function AdSafeModal({ visible = false, onDismiss, onShow, ...rest }: Props) {
  const held = useRef(false);

  const hold = () => {
    if (held.current) return;
    held.current = true;
    retainNativeOverlay();
  };

  const drop = () => {
    if (!held.current) return;
    held.current = false;
    releaseNativeOverlay();
  };

  useEffect(() => {
    if (visible) hold();
    else if (Platform.OS !== "ios") drop();
    // hold/drop son estables vía ref; no van en deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // iOS: si `onDismiss` no llega, no dejamos el overlay trabado para siempre.
  useEffect(() => {
    if (visible || Platform.OS !== "ios") return;
    const reloj = setTimeout(drop, 1_000);
    return () => clearTimeout(reloj);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => () => drop(), []);

  return (
    <Modal
      {...rest}
      visible={visible}
      onShow={(e) => {
        hold();
        onShow?.(e);
      }}
      onDismiss={() => {
        drop();
        onDismiss?.();
      }}
    />
  );
}
