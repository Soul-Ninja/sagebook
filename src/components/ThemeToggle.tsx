import { CroissantMoonIcon, YolkIcon } from '@/components/shell/icons';
import { useDark } from '@/hooks/usePrefs';
import { cn } from '@/lib/utils';
import { paintTheme } from '@/services/prefs';

/** Switches between light and dark. `label` writes it out; without it the icon carries a spoken name. */
export function ThemeToggle({ label = false, className }: { label?: boolean; className?: string }) {
  const dark = useDark();
  const next = dark ? 'Light mode' : 'Dark mode';
  const Icon = dark ? YolkIcon : CroissantMoonIcon;
  return (
    <button type="button" onClick={() => paintTheme(dark ? 'light' : 'dark')} aria-label={label ? undefined : next} className={cn('inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-3 font-bold', !label && 'justify-center', className)}>
      <Icon aria-hidden className="size-5.5 shrink-0" />
      {label && next}
    </button>
  );
}
