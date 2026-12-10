import type { ComponentProps, MouseEvent } from 'react';
import { navigate } from '@/hooks/useRoute';

/** A real <a href> (open in new tab, copy link and Back all work) that navigates in-app on a plain click. */
export function Link({ href, onClick, ...props }: ComponentProps<'a'> & { href: string }) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(href);
  };
  return <a href={href} onClick={handleClick} {...props} />;
}
