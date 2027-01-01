// POST /api/sage/look — a recipe from pictures (stills of a cook's own video, or a photo) and what was heard. Contract: docs/ARCHITECTURE.md §5.
import { answer, VIDEO_CAP, WATCH_PROMPT, type SageEnv } from '../../lib/sage';

export const MAX_PICTURES = 8;
/** All pictures together, as text. Reading this much JSON takes about a millisecond. */
export const MAX_PICTURE_CHARS = 1_600_000;
const MAX_HEARD = 8000;

const isPicture = (p: unknown): p is string => typeof p === 'string' && p.startsWith('data:image/jpeg;base64,');

export const onRequestPost = (ctx: { request: Request; env: SageEnv }): Promise<Response> =>
  answer(ctx, {
    name: 'video',
    cap: VIDEO_CAP,
    maxTokens: 3000,
    read: ({ pictures, heard = '' }) => {
      if (!Array.isArray(pictures) || !pictures.length || !pictures.every(isPicture) || typeof heard !== 'string') return 'bad_request';
      if (pictures.length > MAX_PICTURES || pictures.reduce((n, p) => n + p.length, 0) > MAX_PICTURE_CHARS) return 'too_long';
      const about = pictures.length === 1 ? 'The picture is a photo.' : `The ${pictures.length} pictures are stills from one video, in order.`;
      return [
        { role: 'system', content: WATCH_PROMPT },
        { role: 'user', content: [
          { type: 'text', text: `${about}\n\nTRANSCRIPT OF THE SOUND:\n${heard.trim().slice(0, MAX_HEARD) || '(nothing was said)'}` },
          ...pictures.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
        ] },
      ];
    },
  });
