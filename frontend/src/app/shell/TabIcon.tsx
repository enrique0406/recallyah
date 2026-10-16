// Íconos de Oscar para la navegación (03-assets/iconos/tab-*.png): la sección
// activa a todo color y las demás en gris claro, igual que en la app.
export type TabName = 'rutinas' | 'habitos' | 'notas' | 'ligas' | 'ajustes';

export default function TabIcon({ name, active, className }: { name: TabName; active: boolean; className?: string }) {
  return <img src={`/tabs/${name}${active ? '' : '-off'}.png`} alt="" aria-hidden className={className} width={28} height={28} />;
}
