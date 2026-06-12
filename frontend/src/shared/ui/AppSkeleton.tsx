// Skeleton de carga de toda la app (mientras hidrata los datos del backend).
// Imita el armazón: sidebar de íconos (escritorio) + cabecera + tarjetas, con un
// shimmer. Usa los tokens del tema, así respeta claro/oscuro.
export default function AppSkeleton() {
  return (
    <div className="app-skeleton" aria-busy="true" aria-label="Cargando">
      <aside className="sk-sidebar">
        <span className="sk sk-logo" />
        <div className="sk-navgroup">
          {Array.from({ length: 4 }).map((_, i) => (
            <span key={i} className="sk sk-navico" />
          ))}
        </div>
        <span className="sk sk-navico sk-navico--bottom" />
      </aside>

      <main className="sk-main">
        <span className="sk sk-title" />
        <span className="sk sk-sub" />
        <div className="sk-pills">
          {Array.from({ length: 4 }).map((_, i) => (
            <span key={i} className="sk sk-pill" />
          ))}
        </div>
        <div className="sk-cards">
          {Array.from({ length: 5 }).map((_, i) => (
            <span key={i} className="sk sk-card" />
          ))}
        </div>
      </main>
    </div>
  );
}
