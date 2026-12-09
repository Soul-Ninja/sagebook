// Dish photos: compress in the browser, then upload to Cloudinary Free with an unsigned, fixed upload preset.
// Compressing before upload keeps us under the free credits; the preset (not URL transforms) fixes final size/format.

export const MAX_BYTES = 200 * 1024;
const START_DIM = 1600; // longest edge, px
const MIN_DIM = 640;
const QUALITIES = [0.82, 0.72, 0.62, 0.52];

function encode(bitmap: ImageBitmap, maxDim: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  ctx.fillStyle = '#fff'; // JPEG has no alpha: transparent PNGs would turn black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image encoding failed'))), 'image/jpeg', quality),
  );
}

/**
 * JPEG at most MAX_BYTES (~100–200 KB for typical phone photos): lowers quality first, then size, down to MIN_DIM.
 * Returns the smallest attempt if even that is over budget (e.g. very noisy images).
 */
export async function compressImage(file: Blob): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Not an image file');
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    let smallest: Blob | undefined;
    for (let dim = START_DIM; ; dim = Math.round(dim * 0.75)) {
      dim = Math.max(dim, MIN_DIM);
      for (const q of QUALITIES) {
        const blob = await encode(bitmap, dim, q);
        if (blob.size <= MAX_BYTES) return blob;
        if (!smallest || blob.size < smallest.size) smallest = blob;
      }
      if (dim === MIN_DIM) return smallest!;
    }
  } finally {
    bitmap.close();
  }
}

/** Compresses then uploads; resolves with the Cloudinary HTTPS URL. */
export async function uploadImage(file: Blob): Promise<string> {
  const cloud = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const preset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
  if (!cloud || !preset) throw new Error('Cloudinary is not configured (VITE_CLOUDINARY_* in .env.local)');

  const body = new FormData();
  body.append('file', await compressImage(file));
  body.append('upload_preset', preset);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, {
    method: 'POST',
    body,
  });
  const json = (await res.json().catch(() => ({}))) as { secure_url?: string; error?: { message?: string } };
  if (!res.ok || !json.secure_url) throw new Error(json.error?.message ?? `Upload failed (${res.status})`);
  return json.secure_url;
}
