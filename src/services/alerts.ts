// How a finished timer reaches the cook: in-app beep + vibration always, plus a system notification
// when the app is in the background and alerts are allowed (docs/UI-PLAN.md §5).
// Honest limit: no push server, so a notification only fires while this page is still running.
import { getPrefs, type Prefs } from '@/services/prefs';

export type AlertPermission = NotificationPermission | 'unsupported';

export const alertPermission = (): AlertPermission =>
  'Notification' in globalThis ? Notification.permission : 'unsupported';

/** Only call from a user gesture (the "Turn on alerts" button). */
export async function requestAlertPermission(): Promise<AlertPermission> {
  return 'Notification' in globalThis ? Notification.requestPermission() : 'unsupported';
}

let audio: AudioContext | null = null;

/** Browsers only allow sound after a user gesture: call this from the tap that starts a timer. */
export function unlockAudio(): void {
  audio ??= new AudioContext();
  void audio.resume();
}

/** When each note starts, how high it is and how long it rings, in seconds and hertz. */
const TONES: Record<Prefs['tone'], [start: number, hertz: number, length: number][]> = {
  beep: [[0, 880, 0.25], [0.35, 880, 0.25], [0.7, 880, 0.25]],
  bell: [[0, 1319, 1.2], [0.45, 1047, 1.6], [1.5, 1319, 1.2], [1.95, 1047, 1.8]],
  ring: Array.from({ length: 24 }, (_, i) => [i * 0.07 + (i >= 12 ? 0.35 : 0), i % 2 ? 1568 : 1760, 0.09]),
};

function beep(): void {
  if (!audio) return;
  for (const [start, hertz, length] of TONES[getPrefs().tone] ?? TONES.beep) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = hertz;
    gain.gain.setValueAtTime(0.2, audio.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + start + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(audio.currentTime + start);
    osc.stop(audio.currentTime + start + length);
  }
}

async function systemNotification(title: string, tag: string): Promise<void> {
  const options = { body: 'Timer finished — tap to open Sagebook.', tag, icon: '/pwa-192x192.png' };
  // Android only shows notifications through the service worker; `new Notification` throws there.
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) await reg.showNotification(title, options);
  else new Notification(title, options);
}

export function alertTimerFinished(label: string, timerId: string): void {
  const { sound, vibrate } = getPrefs();
  if (sound) beep();
  if (vibrate) navigator.vibrate?.([300, 150, 300]);
  if (document.visibilityState === 'hidden' && alertPermission() === 'granted') {
    systemNotification(`${label} is done`, timerId).catch(console.error);
  }
}

/** Settings: hear and feel what a finished timer does. Call from a tap. */
export function tryAlert(): void {
  unlockAudio();
  beep();
  if (getPrefs().vibrate) navigator.vibrate?.([300, 150, 300]);
}
