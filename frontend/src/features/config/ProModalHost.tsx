import { useProModal } from '@/data/proModal';
import ProModal from '@/features/config/ProModal';

// Monta el modal de Pro una sola vez (en App) y lo muestra según el store global
// useProModal. Cualquier lugar que llame show() lo abre.
export default function ProModalHost() {
  const open = useProModal((s) => s.open);
  const hide = useProModal((s) => s.hide);
  return open ? <ProModal onClose={hide} /> : null;
}
