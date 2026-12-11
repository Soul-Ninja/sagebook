import { Component, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/** A crash in one page shows a recoverable message instead of blanking the whole app (nav stays usable). */
export class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert">
        <h1 tabIndex={-1} className="text-2xl font-semibold outline-none">Something went wrong on this page</h1>
        <p className="mt-2 text-muted-foreground">Your saved recipes aren't affected. Unsaved editor drafts are kept on this device.</p>
        <Button className="mt-4 h-11" onClick={() => location.reload()}>Reload</Button>
      </div>
    );
  }
}
