// A cook's own video or photo, made small enough for the Sage. All of it happens on the device; the file itself is never sent.
import { compressImage } from '@/services/images';

export const MAX_SECONDS = 180;
const MAX_FILE = 200 * 1024 * 1024; // the sound is read from the whole file, in memory
const PICTURES = 8;
const LONGEST_EDGE = 768; // big enough to read words on the screen
const HERTZ = 16_000; // what the speech model listens at

export type MediaError = 'too_big' | 'unreadable';
export interface Media {
  /** JPEG data URLs, in order. */
  pictures: string[];
  /** WAV; null when there is no sound, or none that can be read. */
  sound: Blob | null;
}

export async function readMedia(file: File): Promise<Media | MediaError> {
  try {
    if (file.type.startsWith('image/')) return { pictures: [await dataUrl(await compressImage(file))], sound: null };
    if (file.size > MAX_FILE) return 'too_big';
    const pictures = await stills(file);
    return pictures ? { pictures, sound: await soundOf(file) } : 'too_big';
  } catch {
    return 'unreadable';
  }
}

const dataUrl = (b: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result as string);
  r.onerror = () => reject(r.error!);
  r.readAsDataURL(b);
});

/** Evenly spaced pictures of a video; null when it is too long. */
async function stills(file: File): Promise<string[] | null> {
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  const until = (event: string) => new Promise<void>((resolve, reject) => {
    video.addEventListener(event, () => resolve(), { once: true });
    video.addEventListener('error', () => reject(new Error('video')), { once: true });
    setTimeout(() => reject(new Error('slow video')), 20_000);
  });
  const seek = (t: number) => {
    const done = until('seeked');
    video.currentTime = t;
    return done;
  };
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const ready = until('loadeddata');
    video.src = url;
    await ready;
    if (!Number.isFinite(video.duration)) await seek(1e7); // browser recordings don't say how long they are until the end is reached
    if (video.duration > MAX_SECONDS + 1) return null;
    const scale = Math.min(1, LONGEST_EDGE / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d')!;
    const out: string[] = [];
    for (let i = 0; i < PICTURES; i++) {
      await seek((video.duration * (i + 0.5)) / PICTURES);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      out.push(canvas.toDataURL('image/jpeg', 0.7));
    }
    return out;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

async function soundOf(file: File): Promise<Blob | null> {
  try {
    const heard = await new OfflineAudioContext(1, 1, HERTZ).decodeAudioData(await file.arrayBuffer());
    const all = Array.from({ length: heard.numberOfChannels }, (_, c) => heard.getChannelData(c));
    const mono = all[0]!.slice(0, MAX_SECONDS * HERTZ).map((_, i) => all.reduce((sum, ch) => sum + ch[i]!, 0) / all.length);
    return mono.some((v) => Math.abs(v) > 0.01) ? toWav(mono) : null;
  } catch {
    return null; // no sound track, or a kind this browser can't read: the pictures still help
  }
}

/** 16-bit mono WAV at HERTZ. */
export function toWav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // one channel
  view.setUint32(24, HERTZ, true);
  view.setUint32(28, HERTZ * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true));
  return new Blob([view.buffer], { type: 'audio/wav' });
}
