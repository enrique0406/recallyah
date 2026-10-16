import { useTranslation } from 'react-i18next';
import type { Item } from '@/domain/types';
import { useStore } from '@/data/store';
import { stripTags } from '@/domain/tags';
import { playRemove } from '@/data/sound';
import Modal from '@/shared/ui/Modal';
import { Pencil, Archive, Trash } from '@/shared/ui/icons';

// Menú de mantener presionado sobre una tarjeta de Rutinas (igual que
// ItemOptionsSheet de la app): Editar · Archivar · Borrar definitivamente.
export default function ItemOptionsModal({
  item,
  onEdit,
  onClose,
}: {
  item: Item;
  onEdit: (item: Item) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const archiveItem = useStore((s) => s.archiveItem);
  const deleteItem = useStore((s) => s.deleteItem);
  const name = stripTags(item.text) || item.text;

  const archive = () => {
    onClose();
    if (
      !window.confirm(
        `${t('routines.opciones.archivarEventoTitulo')}\n\n${t('routines.opciones.archivarEventoMensaje')}`,
      )
    )
      return;
    playRemove();
    archiveItem(item.id);
  };

  const remove = () => {
    onClose();
    if (
      !window.confirm(
        `${t('routines.opciones.borrarTitulo', { label: name })}\n\n${t('routines.opciones.borrarMensaje')}`,
      )
    )
      return;
    playRemove();
    deleteItem(item.id);
  };

  return (
    <Modal title={name} onClose={onClose}>
      <div className="opt-list">
        <button
          type="button"
          className="opt"
          onClick={() => {
            onClose();
            onEdit(item);
          }}
        >
          <Pencil size={20} />
          <span>
            <strong>{t('common.editar')}</strong>
            <small>{t('routines.opciones.editarSub')}</small>
          </span>
        </button>
        <button type="button" className="opt" onClick={archive}>
          <Archive size={20} />
          <span>
            <strong>{t('routines.opciones.archivar')}</strong>
            <small>{t('routines.opciones.archivarSub')}</small>
          </span>
        </button>
        <button type="button" className="opt opt--danger" onClick={remove}>
          <Trash size={20} />
          <span>
            <strong>{t('routines.opciones.borrarDefinitivo')}</strong>
            <small>{t('routines.opciones.borrarDefinitivoSub')}</small>
          </span>
        </button>
      </div>
    </Modal>
  );
}
