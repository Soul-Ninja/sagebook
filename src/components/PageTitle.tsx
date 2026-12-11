import type { ReactNode } from 'react';

/** The page <h1>. tabIndex -1: the shell moves focus here on every route change. */
export function PageTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <h1 tabIndex={-1} className="min-w-0 text-2xl font-semibold break-words outline-none">
        {children}
      </h1>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
