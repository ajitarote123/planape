import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto mt-16 max-w-md rounded-2xl border border-border bg-bg-card p-6 text-center">
          <h1 className="text-lg font-extrabold">Something went off track</h1>
          <p className="mt-2 text-xs text-text-secondary">
            Your offline data is safe in IndexedDB. Reload to restore the view.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-accent-primary px-4 py-2 text-xs font-bold text-white"
          >
            Reload App
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
