import { useEffect, useRef } from 'react';
import { usePrefs } from '@/hooks/usePrefs';
import { isLand, onGlobe } from '@/lib/globe';
import { animateTiles, drawTile, setTileFont, sizeCanvas } from '@/lib/tile-canvas';

const LAND = ['#ffc800', '#080808'] as const;
const SHADE = ['#b98f00', '#080808'] as const;
const SEA = ['#6f684f', '#080808'] as const;
const DEGREES_A_SECOND = 7;

/** The world in lettered tiles, rising behind the lower edge of an ink title field and turning. Decorative; still when motion is unwelcome. */
export function TileGlobe() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [{ calm }] = usePrefs();
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const pitch = 12;
    let [w, h, t] = [0, 0, 0];
    let tiles: { col: number; row: number; lat: number; lon: number; z: number }[] = []; // the grid never moves, only the land under it
    const measure = () => {
      [w, h] = [el.clientWidth, el.clientHeight];
      if (!w || !h) return;
      sizeCanvas(el, w, h);
      const r = Math.min(w * 0.26, h * 0.98);
      const [x, y] = [w - r * 1.12, h * 1.08];
      tiles = [];
      for (let row = Math.floor((y - r) / pitch); row * pitch < h; row++) {
        for (let col = Math.floor((x - r) / pitch); col * pitch < x + r; col++) {
          const at = onGlobe(((col + 0.5) * pitch - x) / r, ((row + 0.5) * pitch - y) / r);
          if (at) tiles.push({ col, row, ...at });
        }
      }
    };
    const draw = (dt: number) => {
      if (!w || !h) return;
      t += dt;
      ctx.clearRect(0, 0, w, h);
      setTileFont(ctx, pitch);
      const facing = 60 - t * DEGREES_A_SECOND; // opens on Asia and Africa; the land moves east, as it does from space
      for (const { col, row, lat, lon, z } of tiles) {
        if (isLand(lat, lon + facing)) drawTile(ctx, pitch, col, row, z > 0.5 ? LAND : SHADE, z > 0.3 ? 1 : 0.72, t);
        else drawTile(ctx, pitch, col, row, SEA, 0.3, t);
      }
    };
    return animateTiles(el, { watch: [el], measure, draw, calm });
  }, [calm]);
  return <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full [grid-column:auto]" />;
}
