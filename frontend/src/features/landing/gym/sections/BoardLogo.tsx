import { Link } from 'react-router-dom';
import logoMark from '@/assets/landing/logo-mark.webp';
import { GYM_PAGE_PATH } from '../contact';

// Marca igual que la de Recallyah: el isotipo hace de "R", "ecall" y "yah" en
// azul, más la etiqueta BOARD.
export default function BoardLogo({ light = false }: { light?: boolean }) {
  return (
    <Link to={GYM_PAGE_PATH} className={`gb-logo${light ? ' gb-logo--light' : ''}`} aria-label="Recallyah Board">
      <img src={logoMark} alt="" width={44} height={53} aria-hidden="true" />
      <span className="gb-logo-word" aria-hidden="true">
        ecall<span>yah</span>
      </span>
      <b>Board</b>
    </Link>
  );
}
