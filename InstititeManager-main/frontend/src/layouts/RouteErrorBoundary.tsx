import * as React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-[360px] flex-col items-center justify-center rounded-card border border-border bg-white p-8 text-center shadow-card"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-control bg-danger-soft text-danger">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-text-primary">
            Unable to display this page
          </h2>
          <p className="mt-1.5 max-w-md text-[13px] text-text-secondary">{this.state.message}</p>
          <Button onClick={this.handleReset} variant="outline" size="sm" className="mt-5">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Reload section
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
