// How a finished timer reaches the cook: in-app beep + vibration always, plus a system notification
// when the app is in the background and alerts are allowed (docs/UI-PLAN.md §5).
// Honest limit: no push server, so a notification only fires while this page is still running.
import { getPrefs } from '@/services/prefs';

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

function beep(): void {
  if (!audio) return;
  for (const start of [0, 0.35, 0.7]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.2, audio.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + start + 0.25);
    osc.connect(gain).connect(audio.destination);
    osc.start(audio.currentTime + start);
    osc.stop(audio.currentTime + start + 0.25);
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
