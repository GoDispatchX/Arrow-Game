import React from 'react';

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
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFFFF] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#1E2438]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#565D72] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#1E2438] text-[#FFFFFF] text-sm font-medium rounded-lg hover:opacity-90 cursor-pointer"
            >
              Reload VeloDrift
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
