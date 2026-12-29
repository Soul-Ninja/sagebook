// "Install Sagebook": Chromium browsers offer the prompt once, early, so it is caught at start and kept for Settings.
interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let offered: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const set = (p: InstallPrompt | null) => {
  offered = p;
  listeners.forEach((l) => l());
};

export function watchInstall(): void {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // Settings offers it instead of a browser banner mid-cook
    set(e as InstallPrompt);
  });
  addEventListener('appinstalled', () => set(null));
}

export const canInstall = () => offered !== null;
export const subscribeInstall = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** The browser's prompt works once; afterwards Settings falls back to the written steps. */
export async function install(): Promise<void> {
  const p = offered;
  set(null);
  await p?.prompt();
}
