import type { SVGProps } from 'react';

// Sagebook's own icons, on lucide's 24px grid and stroke so they sit beside its icons. Colour = currentColor.
const Icon = ({ strokeWidth = 2.2, children, ...props }: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...props}>{children}</svg>
);

/** The Sage: a leaf of sage with a spark at its tip. */
export const SageIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M12.6 6.3C6 6.4 2.7 10.6 4.7 18.9c7.900.6 13.100-2.300 13.200-8.400" />
    <path d="M3 21c2.100-4.200 4.900-7.200 8.600-9.300" />
    <path fill="currentColor" stroke="none" d="M18.500 1.200c.5 2.700 1.400 3.600 4.300 4.200-2.900.6-3.800 1.500-4.300 4.200-.5-2.700-1.400-3.600-4.300-4.200 2.900-.6 3.800-1.500 4.300-4.200z" />
  </Icon>
);

/** The World: a globe with a bite taken out of it. */
export const WorldIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M15.1 3.5A9 9 0 1 0 20.9 10.4A3 3 0 0 1 16.2 8.2A3 3 0 0 1 15.1 3.5z" />
    <path fill="currentColor" stroke="none" d="M6.6 8.1c1.5-1 3.5-.7 4.2.7.7 1.3-.4 2.2-1.5 2.8-.9.5-.5 1.7-1.4 2.2-1.4.7-2.8-1-2.8-2.9 0-1.1.5-2.1 1.5-2.8z" />
    <path fill="currentColor" stroke="none" d="M13.5 12.8c1.4-.7 3.5 0 4 1.4.5 1.5-.9 3.6-2.5 4-1.3.3-1.7-.9-1.4-2 .2-.8-1-1.1-1-1.9 0-.7.3-1.2.9-1.5z" />
  </Icon>
);

/** Light: a yolk with short, uneven rays. */
export const YolkIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="4.6" fill="currentColor" />
    <path d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6" />
  </Icon>
);

/** Dark: a croissant moon, scored across its back. */
export const CroissantMoonIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M20.5 14.6A9 9 0 1 1 10 3.3a7.2 7.2 0 0 0 10.5 11.3z" />
    <path d="M6.3 6.1l3 2.6M3.4 11.2l5.7.6M5.2 17.2l5.3-2.3M11.1 20.9l2.3-4.3" />
  </Icon>
);
