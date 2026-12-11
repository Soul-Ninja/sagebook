import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from '@/components/ui/sonner';
import './index.css';

// Firebase throws at import without config, which would leave a blank page; explain instead.
const configured = Boolean(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID);
const App = lazy(() => import('./App'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {configured ? (
      <Suspense fallback={null}>
        <App />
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
    {/* shortcut: toasts can briefly cover the phone timer chip; sonner positions the toast relative to its list
        unexpectedly with the shadcn wrapper (top-center rendered off-screen), investigate before changing the offset. */}
    <Toaster position="bottom-center" mobileOffset={{ bottom: 'calc(5rem + env(safe-area-inset-bottom))' }} />
  </StrictMode>,
);
