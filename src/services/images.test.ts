import { afterEach, describe, expect, test, vi } from 'vitest';
import { MAX_BYTES, compressImage, uploadImage } from './images';

// Fake encoder: output bytes ∝ pixels × quality, so the search must trade quality, then size.
function stubCanvas(bytesPerPixel: number) {
  const encoded: { w: number; q: number }[] = [];
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 4000, height: 3000, close })));
  vi.stubGlobal('document', {
    createElement: () => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => ({ fillRect() {}, drawImage() {}, fillStyle: '' }),
        toBlob(cb: (b: Blob) => void, _type: string, q: number) {
          encoded.push({ w: canvas.width, q });
          cb(new Blob([new Uint8Array(Math.round(canvas.width * canvas.height * q * bytesPerPixel))]));
        },
      };
      return canvas;
    },
  });
  return { encoded, close };
}

const photo = new Blob([new Uint8Array(10)], { type: 'image/jpeg' });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('compressImage', () => {
  test('returns the first attempt under budget, without upscaling past 1600 px', async () => {
    const { encoded, close } = stubCanvas(0.1);
    const out = await compressImage(photo);
    expect(out.size).toBeLessThanOrEqual(MAX_BYTES);
    expect(encoded[0]!.w).toBe(1600);
    expect(close).toHaveBeenCalled();
  });

  test('lowers quality before shrinking dimensions', async () => {
    const { encoded } = stubCanvas(0.25);
    await compressImage(photo);
    expect(encoded.map((e) => e.w).slice(0, 4)).toEqual([1600, 1600, 1600, 1600]);
    expect(encoded.at(-1)!.w).toBeLessThan(1600);
  });

  test('stops at the 640 px floor and returns the smallest attempt', async () => {
    const { encoded } = stubCanvas(10);
    const out = await compressImage(photo);
    expect(encoded.at(-1)!.w).toBe(640);
    expect(out.size).toBe(Math.min(...encoded.map((e) => Math.round(e.w * e.w * 0.75 * e.q * 10))));
  });

  test('rejects non-images', async () => {
    await expect(compressImage(new Blob(['x'], { type: 'text/plain' }))).rejects.toThrow('Not an image');
  });
});

describe('uploadImage', () => {
  test('fails clearly when Cloudinary env vars are missing', async () => {
    vi.stubEnv('VITE_CLOUDINARY_CLOUD_NAME', '');
    await expect(uploadImage(photo)).rejects.toThrow('Cloudinary is not configured');
    vi.unstubAllEnvs();
  });

  test('posts the compressed file with the preset and returns secure_url', async () => {
    stubCanvas(0.1);
    vi.stubEnv('VITE_CLOUDINARY_CLOUD_NAME', 'demo');
    vi.stubEnv('VITE_CLOUDINARY_UPLOAD_PRESET', 'sagebook_fixed');
    const fetchMock = vi.fn(async () => Response.json({ secure_url: 'https://res.cloudinary.com/demo/x.jpg' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(uploadImage(photo)).resolves.toBe('https://res.cloudinary.com/demo/x.jpg');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
    expect((init.body as FormData).get('upload_preset')).toBe('sagebook_fixed');
    vi.unstubAllEnvs();
  });

  test('surfaces the Cloudinary error message', async () => {
    stubCanvas(0.1);
    vi.stubEnv('VITE_CLOUDINARY_CLOUD_NAME', 'demo');
    vi.stubEnv('VITE_CLOUDINARY_UPLOAD_PRESET', 'p');
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: { message: 'Upload preset not found' } }, { status: 400 })));
    await expect(uploadImage(photo)).rejects.toThrow('Upload preset not found');
    vi.unstubAllEnvs();
  });
});
