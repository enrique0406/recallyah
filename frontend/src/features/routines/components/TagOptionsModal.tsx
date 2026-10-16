import { useTranslation } from 'react-i18next';
import { useTags } from '@/data/tagStore';
import { useStore } from '@/data/store';
import Modal from '@/shared/ui/Modal';
import { Unlink } from 'lucide-react';
import { Trash } from '@/shared/ui/icons';

// Menú de mantener presionada una etiqueta (TagOptionsSheet de la app):
// quitar solo la etiqueta, o borrarla junto con sus eventos.
export default function TagOptionsModal({ name, itemCount, onClose }: { name: string; itemCount: number; onClose: () => void }) {
  const { t } = useTranslation();
  const deleteTag = useTags((s) => s.deleteTag);
  const deleteTagWithItems = useStore((s) => s.deleteTagWithItems);
  const count = itemCount;

  const soloEtiqueta = () => {
    onClose();
    const msg = count > 0 ? t('routines.tagOpciones.quitarMensajeConEventos', { count }) : t('routines.tagOpciones.quitarMensajeSinEventos');
    if (window.confirm(`${t('routines.tagOpciones.quitarTitulo', { label: name })}\n\n${msg}`)) deleteTag(name);
  };
  const conEventos = () => {
    onClose();
    if (window.confirm(`${t('routines.tagOpciones.borrarTitulo', { label: name, count })}\n\n${t('routines.tagOpciones.borrarMensaje', { count })}`)) {
      deleteTagWithItems(name);
    }
  };

  return (
    <Modal title={`#${name}`} onClose={onClose}>
      <p className="cfg-text cfg-muted">{t('routines.tagOpciones.enEventos', { count })}</p>
      <div className="opt-list">
        <button type="button" className="opt" onClick={soloEtiqueta}>
          <Unlink size={20} />
          <span>
            <strong>{t('routines.tagOpciones.quitarEtiqueta')}</strong>
            <small>{count > 0 ? t('routines.tagOpciones.quitarSubConEventos', { count }) : t('routines.tagOpciones.quitarSubSinEventos')}</small>
          </span>
        </button>
        <button type="button" className="opt opt--danger" onClick={conEventos} disabled={count === 0}>
          <Trash size={20} />
          <span>
            <strong>{t('routines.tagOpciones.borrarEtiquetaYEventos')}</strong>
            <small>{count > 0 ? t('routines.tagOpciones.borrarSubConEventos', { count }) : t('routines.tagOpciones.borrarSubSinEventos')}</small>
          </span>
        </button>
      </div>
    </Modal>
  );
}
