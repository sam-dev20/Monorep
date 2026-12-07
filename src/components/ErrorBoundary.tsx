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
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-white p-6 text-[#0A0A0A]">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center">
            <h1 className="font-display text-[22px] font-semibold text-[#0A0A0A]">
              Something went wrong
            </h1>
            <p className="mt-2 text-[14px] font-normal text-neutral-600">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 min-h-[44px] rounded-lg bg-[#0A0A0A] px-5 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-neutral-800"
            >
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
