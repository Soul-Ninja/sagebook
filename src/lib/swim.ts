// Ingredients made of tiles, swimming round the Sage's box (components/TileKitchen.tsx). Each is a line of points from
// nose to tail with a thickness and a colour along it, so it bends wherever its path bends.
export type Swimmer = 'carrot' | 'chilli' | 'fish' | 'drumstick';
/** main colour, ink-like contrast, soft half-tone */
export type Tone = 'main' | 'dark' | 'soft';
export interface Point { x: number; y: number }
export interface Tile { col: number; row: number; tone: Tone; /** 0..1, smaller towards the edge */ size: number }

const between = (u: number, a: number, b: number) => u >= a && u < b;

/** `u` runs 0 (nose) to 1 (tail); `v` is the distance to the middle line in tiles, with a side. Null = outside. */
const BODY: Record<Swimmer, (u: number, v: number) => Tone | null> = {
  // Tip first, its leaves trailing like a tail.
  carrot: (u, v) => {
    if (u < 0.64) return Math.abs(v) > 0.7 + 2.1 * Math.sqrt(u / 0.64) ? null : v < 0 && (between(u, 0.2, 0.26) || between(u, 0.44, 0.5)) ? 'dark' : v > 1.5 ? 'soft' : 'main';
    const spread = (u - 0.64) * 8;
    return [-spread, 0, spread].some((leaf) => Math.abs(v - leaf) < 0.6) ? 'dark' : null;
  },
  chilli: (u, v) => {
    if (u < 0.1) return Math.abs(v) < 0.6 ? 'dark' : null;
    if (u < 0.22) return Math.abs(v) < 2.3 ? 'dark' : null;
    return Math.abs(v) > 0.5 + 2 * Math.pow(1 - (u - 0.22) / 0.78, 0.8) ? null : between(v, -1.7, -0.6) && u < 0.6 ? 'soft' : 'main';
  },
  fish: (u, v) => {
    if (u > 0.8) return Math.abs(v) < 0.6 + (u - 0.8) * 15 && Math.abs(v) > (u - 0.86) * 9 ? 'soft' : null;
    if (Math.abs(v) > 0.8 + 2.4 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.1))) return null;
    if (between(u, 0.08, 0.15) && between(v, -1.7, -0.5)) return 'dark'; // eye
    return between(u, 0.28, 0.44) || (between(u, 0.56, 0.7) && v > -0.8) ? 'dark' : 'main';
  },
  drumstick: (u, v) => {
    if (u < 0.58) return Math.abs(v) > 0.6 + 2.9 * Math.sin(Math.PI * (0.12 + 0.76 * (u / 0.58))) ? null : between(v, -2, -0.9) && between(u, 0.14, 0.34) ? 'soft' : 'main';
    if (u < 0.88) return Math.abs(v) < 0.8 ? 'dark' : null;
    return Math.abs(v) < 1.9 && Math.abs(v) > 0.2 ? 'dark' : null;
  },
};

/** The thickest body is under 4 tiles from its middle line. */
const REACH = 4;

/** The grid tiles a body covers. The tiles stay on the grid; only which of them are lit moves. */
export function tilesOf(kind: Swimmer, spine: Point[], pitch: number): Tile[] {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of spine) {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    top = Math.min(top, p.y);
    bottom = Math.max(bottom, p.y);
  }
  const [c0, r0] = [Math.floor(left / pitch) - REACH, Math.floor(top / pitch) - REACH];
  const [cols, rows] = [Math.floor(right / pitch) + REACH - c0 + 1, Math.floor(bottom / pitch) + REACH - r0 + 1];
  // Each point of the line claims the tiles around it, nearest wins: far fewer steps than asking every tile about every point.
  const dist = new Float32Array(cols * rows).fill(Infinity);
  const nearest = new Uint8Array(cols * rows);
  for (let i = 0; i < spine.length; i++) {
    const p = spine[i]!;
    const [pc, pr] = [Math.floor(p.x / pitch) - c0, Math.floor(p.y / pitch) - r0];
    for (let r = pr - REACH; r <= pr + REACH; r++) {
      for (let c = pc - REACH; c <= pc + REACH; c++) {
        const d = ((c + c0 + 0.5) * pitch - p.x) ** 2 + ((r + r0 + 0.5) * pitch - p.y) ** 2;
        if (d < dist[r * cols + c]!) {
          dist[r * cols + c] = d;
          nearest[r * cols + c] = i;
        }
      }
    }
  }
  const out: Tile[] = [];
  for (let row = r0; row < r0 + rows; row++) {
    for (let col = c0; col < c0 + cols; col++) {
      const best = dist[(row - r0) * cols + col - c0]!;
      if (best === Infinity) continue;
      const near = nearest[(row - r0) * cols + col - c0]!;
      const [x, y] = [(col + 0.5) * pitch, (row + 0.5) * pitch];
      const [a, b] = [spine[Math.max(0, near - 1)]!, spine[Math.min(spine.length - 1, near + 1)]!];
      const side = (b.x - a.x) * (y - spine[near]!.y) - (b.y - a.y) * (x - spine[near]!.x) < 0 ? -1 : 1;
      const v = (side * Math.sqrt(best)) / pitch;
      if ((near === 0 || near === spine.length - 1) && Math.abs(v) > 0.9 && best > pitch ** 2 && Math.abs((b.x - a.x) * (x - spine[near]!.x) + (b.y - a.y) * (y - spine[near]!.y)) > pitch * Math.hypot(b.x - a.x, b.y - a.y)) continue; // past the nose or the tail
      const u = near / (spine.length - 1);
      const tone = BODY[kind](u, v);
      if (tone) out.push({ col, row, tone, size: BODY[kind](u, v + side * 0.9) ? 1 : 0.72 });
    }
  }
  return out;
}

/** A loop to swim: an ellipse with a little wobble, so no lap looks drawn with a compass. */
export interface Loop { x: number; y: number; rx: number; ry: number; turn: 1 | -1 }
const at = (l: Loop, a: number): Point => ({ x: l.x + l.rx * Math.cos(a) + l.rx * 0.12 * Math.cos(3 * a + 1), y: l.y + l.ry * Math.sin(a) + l.ry * 0.14 * Math.sin(2 * a) });

const POINTS = 26;
/** Nose to tail for a body of `length` px whose nose is at angle `a`, tail wagging with `t`. */
export function spineOn(loop: Loop, a: number, length: number, t: number): Point[] {
  const out: Point[] = [];
  const step = length / (POINTS - 1);
  for (let i = 0; i < POINTS; i++) {
    const p = at(loop, a);
    const q = at(loop, a - 0.01 * loop.turn);
    const speed = Math.hypot(p.x - q.x, p.y - q.y) || 1;
    const wag = Math.sin(t * 3.2 - i * 0.28) * length * 0.035 * (i / POINTS);
    out.push({ x: p.x + ((q.y - p.y) / speed) * wag, y: p.y - ((q.x - p.x) / speed) * wag });
    a -= (step / speed) * 0.01 * loop.turn;
  }
  return out;
}
/** How far to turn along the loop to swim `px`. */
export const ahead = (loop: Loop, a: number, px: number) => {
  const [p, q] = [at(loop, a), at(loop, a + 0.01 * loop.turn)];
  return a + ((px * 0.01) / (Math.hypot(p.x - q.x, p.y - q.y) || 1)) * loop.turn;
};
