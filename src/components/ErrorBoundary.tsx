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
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F7FC] text-[#0B1F3A] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white border border-[#DCE4F2] shadow-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">
              Something interrupted your session
            </h2>
            <p className="text-sm text-[#4A5F7D] leading-relaxed">
              Your saved plans and offline cache remain safe. Reload to resume Coach Wendy.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-sm font-medium transition-colors"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
