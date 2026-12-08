import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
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

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#111214] p-6 text-[#F4F3EF]">
          <div className="w-full max-w-md rounded-2xl border border-[#34363C] bg-[#1B1C20] p-6">
            <div className="flex items-center gap-3 text-[#E06D6D]">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h1 className="font-editorial text-xl font-medium text-[#F4F3EF]">
                Unable to render view
              </h1>
            </div>
            <p className="mt-3 text-sm text-[#AEAFB5] leading-relaxed">
              {this.state.message}
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => window.location.assign('/')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#8984D8] px-4 py-2 text-sm font-medium text-[#111214] hover:bg-[#9B96E3]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Return to AquaPulse
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
