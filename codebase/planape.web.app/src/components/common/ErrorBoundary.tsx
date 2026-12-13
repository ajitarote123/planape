import { Component, type ErrorInfo, type ReactNode } from 'react';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Something unexpected went wrong.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('PlanApe ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-bg-primary p-4">
          <div className="card-tactile max-w-md p-6 text-center">
            <div className="mx-auto mb-3 flex justify-center">
              <PlanApeMascot mood="exhausted" size="lg" />
            </div>
            <h1 className="text-xl font-extrabold text-text-primary">PlanApe tripped on a branch</h1>
            <p className="mt-2 text-sm text-text-secondary">
              Your local data is safe in IndexedDB. Reload to get back on track.
            </p>
            <p className="mt-2 rounded-xl bg-bg-secondary px-3 py-2 font-mono text-xs text-text-muted">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-tactile-primary mt-5 w-full"
            >
              Reload PlanApe
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
