import { Component, lazy, Suspense, type ReactNode, useState } from 'react';
import { diagnosticEvent } from '../data/sessionLog';
import { t } from '../i18n';
import type { CinemaProps } from './contracts';

// Keep every 3D dependency behind the explicit click. A chunk or render failure
// must leave the existing party, voice connection and media element mounted.
class CinemaBoundary extends Component<{ children: ReactNode; onFailure(): void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    diagnosticEvent('cinema.view', { state: 'failed' });
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function CinemaGate(props: CinemaProps) {
  const [View] = useState(() => lazy(() => import('./CinemaView')));
  return (
    <CinemaBoundary
      onFailure={() => {
        props.close();
        props.notify(t('Couldn’t open 3D. You’re still in the party.'));
      }}
    >
      <Suspense
        fallback={
          <div className="cinema-loading" role="status">
            <span>{t('Opening cinema…')}</span>
            <button className="md-button md-button--tonal" onClick={props.close}>
              {t('Back to Classic')}
            </button>
          </div>
        }
      >
        <View {...props} />
      </Suspense>
    </CinemaBoundary>
  );
}
