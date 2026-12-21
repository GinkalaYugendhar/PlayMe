import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Last line of defence: a render error shows a friendly screen instead of a blank page. */
interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  failed: boolean;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('Unhandled UI error', error, info?.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page-center fatal">
        <img src="/logo.png" alt="" width="56" height="56" />
        <h1>Something went wrong</h1>
        <p className="muted">An unexpected error occurred. Reloading usually fixes it.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.assign('/')}>Reload PlayMe</button>
      </div>
    );
  }
}
