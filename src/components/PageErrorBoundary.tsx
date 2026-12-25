import { Component, type ReactNode } from 'react';
import { PageTitle } from '@/components/PageTitle';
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
      <div role="alert" className="bleed">
        <PageTitle sticker="egg">Something went wrong on this page</PageTitle>
        <p className="max-w-xl text-lg">Your saved recipes aren't affected. Unsaved editor drafts are kept on this device.</p>
        <Button className="mt-5 h-12 justify-self-start px-8" onClick={() => location.reload()}>Reload</Button>
      </div>
    );
  }
}
