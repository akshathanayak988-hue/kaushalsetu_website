import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '@/lib/report';

export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { reportError(error.message, `${error.stack ?? ''}\n${info.componentStack ?? ''}`); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Something went wrong</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">The page hit an error. It has been recorded. Please reload; your saved data is safe.</p>
        <button className="btn-primary" onClick={() => location.reload()}>Reload page</button>
      </div>
    );
  }
}
