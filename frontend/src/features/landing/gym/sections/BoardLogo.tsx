import { Link } from 'react-router-dom';
import logoMark from '@/assets/landing/logo-mark.webp';
import { GYM_PAGE_PATH } from '../contact';

// Marca igual que en el panel: isotipo + "Recallyah" + etiqueta BOARD.
export default function BoardLogo({ light = false }: { light?: boolean }) {
  return (
    <Link to={GYM_PAGE_PATH} className={`gb-logo${light ? ' gb-logo--light' : ''}`} aria-label="Recallyah Board">
      <img src={logoMark} alt="" width={28} height={34} />
      <span>Recallyah</span>
      <b>Board</b>
    </Link>
  );
}
