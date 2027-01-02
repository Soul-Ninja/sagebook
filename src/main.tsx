import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from '@/components/ui/sonner';
import { watchInstall } from '@/services/install';
import { openStartPage, watchPrefs } from '@/services/prefs';
import { watchUpdates } from '@/services/update';
import './index.css';

watchPrefs();
openStartPage();
watchInstall();
watchUpdates();

// Firebase throws at import without config, which would leave a blank page; explain instead.
const configured = Boolean(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID);
const Root = lazy(() => import('./Root'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {configured ? (
      <Suspense fallback={null}>
        <Root />
      </Suspense>
    ) : (
      <main className="p-6">
        <h1 className="text-xl font-semibold">Sagebook isn't configured</h1>
        <p className="mt-2">
          Copy <code>.env.example</code> to <code>.env.local</code> and fill in the Firebase settings (see
          docs/DEVELOPMENT.md).
        </p>
      </main>
    )}
    {/* Acknowledgement and undo only, never a decision. Sonner's region is aria-live="polite". */}
    {/* --toast-bottom (index.css) lifts toasts above the phone bottom chrome. Sonner switches to `offset` at
        600 px but the bottom nav shows until 1024 px, so both get the same value. */}
    <Toaster position="bottom-center" offset={{ bottom: 'var(--toast-bottom)' }} mobileOffset={{ bottom: 'var(--toast-bottom)' }} />
  </StrictMode>,
);
