import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected UI error.' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SpendWise ErrorBoundary:', error, info.componentStack);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h1 className="text-[18px] font-bold text-[#0B1F3A]">Something went wrong</h1>
            <p className="text-[13px] text-slate-600 break-words">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-[13px] font-medium cursor-pointer"
            >
              Reload SpendWise AI
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
