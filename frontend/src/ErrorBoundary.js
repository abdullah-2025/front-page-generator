import React from 'react';
import { trackError } from './trackingApi';

/**
 * Top-level error boundary.
 *
 * Catches unhandled React runtime errors, logs them to the backend via
 * trackError (fire-and-forget), and shows a simple fallback UI instead
 * of a white screen.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    trackError(
      error?.message || 'Unknown React error',
      error?.stack || null,
      { componentStack: errorInfo?.componentStack?.slice(0, 1000) || null }
    );
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '40px 20px',
          textAlign: 'center',
          color: '#ffffff',
        }}>
          <h1 style={{ fontSize: '28px', marginBottom: '12px' }}>
            Something went wrong
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '24px', maxWidth: '400px' }}>
            An unexpected error occurred. Please try refreshing the page.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '12px 28px',
              borderRadius: '12px',
              border: '1px solid rgba(255,255,255,0.3)',
              background: 'rgba(255,255,255,0.15)',
              color: '#ffffff',
              fontSize: '15px',
              fontWeight: '600',
              cursor: 'pointer',
              backdropFilter: 'blur(10px)',
            }}
          >
            Refresh Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
