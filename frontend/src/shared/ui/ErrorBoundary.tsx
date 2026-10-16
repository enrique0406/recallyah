import { Component, type ErrorInfo, type ReactNode } from 'react';
import i18n from '@/i18n/appI18n';

interface Props {
  children: ReactNode;
}
interface State {
  error: Error | null;
}

// Atrapa errores de render para que un fallo en una pantalla no deje la app en
// blanco. Muestra una pantalla mínima con "recargar".
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[recallyah] error de render:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '1rem',
            padding: '2rem',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{i18n.t('general.algoSalioMal')}</div>
          <div style={{ color: 'var(--ink-soft)', maxWidth: '22rem', lineHeight: 1.5 }}>
            {i18n.t('general.errorInesperado')}
          </div>
          <button
            className="btn-primary"
            style={{ width: 'auto' }}
            onClick={() => window.location.reload()}
          >
            {i18n.t('general.recargar')}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
