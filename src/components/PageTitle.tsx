import type { ReactNode } from 'react';

/** The page <h1>. tabIndex -1: the shell moves focus here on every route change. */
export function PageTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:mb-7">
      <h1 tabIndex={-1} className="min-w-0 font-cookbook text-3xl leading-tight font-normal tracking-tight wrap-anywhere outline-none sm:text-4xl">
        {children}
      </h1>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
