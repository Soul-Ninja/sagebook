import { useEffect, useState, type RefObject } from 'react';

/** True once the element has come well into view, for demos that play by themselves one time. */
export function useSeen(ref: RefObject<HTMLElement | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      setSeen(true);
      watch.disconnect();
    }, { rootMargin: '-30% 0px' });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, [ref]);
  return seen;
}
