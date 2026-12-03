import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Solo Leveling System ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'A system error interrupted the interface. Your local progress is safely preserved.';
      if (this.state.errorMessage.includes('Quota exceeded')) {
        friendlyMessage =
          'Cloud database daily free-tier quota was reached. Quota resets tomorrow, and your local progress remains safe on this device.';
      } else if (
        this.state.errorMessage.includes('Missing or insufficient permissions')
      ) {
        friendlyMessage =
          'Cloud sync access was denied by security rules. Please sign out and sign in again with a verified Google account.';
      }

      return (
        <div className="min-h-screen bg-[#050811] text-slate-100 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-2xl bg-slate-950 border border-rose-500/50 p-6 space-y-4">
            <div className="flex items-center gap-2 text-rose-400 text-xs font-bold uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4" />
              <span>System Protection Alert</span>
            </div>
            <h1 className="text-xl font-bold text-white">
              Cloud Sync Encountered an Error
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload System</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
