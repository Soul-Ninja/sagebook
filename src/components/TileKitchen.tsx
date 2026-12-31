import { useEffect, useRef } from 'react';
import { usePrefs } from '@/hooks/usePrefs';
import { ahead, spineOn, tilesOf, type Loop, type Swimmer, type Tone } from '@/lib/swim';

const MARKS = ['½', '¼', '¾', 'g', '°', '+', '×', '%']; // what a recipe is written with
const hash = (a: number, b: number) => (((a * 73856093) ^ (b * 19349663)) >>> 0) % 997;

// Tile colours per ground; a tile takes the ones of the ground it is over, so a carrot changes as it leaves the paint.
type Paint = Record<Tone, [tile: string, mark: string]>;
const ON_SUN: Paint = { main: ['#fffdf3', '#080808'], dark: ['#080808', '#ffc800'], soft: ['#d9d1ae', '#080808'] };
const ON_IVORY: Paint = { main: ['#ffc800', '#080808'], dark: ['#080808', '#fffdf3'], soft: ['#d9d1ae', '#6d6340'] };
const AT_NIGHT: Paint = { main: ['#ffc800', '#080808'], dark: ['#fffdf3', '#080808'], soft: ['#6f684f', '#fffdf3'] };

const CREW: { kind: Swimmer; start: number }[] = [
  { kind: 'carrot', start: 3.4 },
  { kind: 'fish', start: 3.5 },
  { kind: 'chilli', start: 6 },
  { kind: 'drumstick', start: 0.5 },
];
const FRAME_MS = 50; // tiles step rather than glide, so 20 frames a second is enough

/** `free`: where the title ends. One loop by the page's title, dipping out of the paint; with room beside the work, one down each side of it and one below. */
function loops(w: number, band: number, free: number, work: { left: number; right: number; bottom: number }): Loop[] {
  if (w < 900) return [{ x: w * 0.87, y: band * 0.58, rx: w * 0.13, ry: band * 0.5, turn: -1 }];
  const centred = work.right - work.left < 800; // only the Sage's box: the fourth swims under it
  const beside = Math.min(work.left, 300);
  const tall = work.bottom - band;
  return [
    { x: (free + w) / 2 + 20, y: band * 0.98, rx: Math.max(130, (w - free) / 2 - 50), ry: Math.min(150, band * 0.62), turn: -1 },
    { x: work.left - beside * 0.42, y: band + tall * 0.55, rx: beside * 0.36 + 30, ry: tall * 0.34, turn: 1 },
    { x: work.right + beside * 0.42, y: band + tall * 0.6, rx: beside * 0.36 + 30, ry: tall * 0.32, turn: 1 },
    centred ? { x: w / 2, y: work.bottom - 20, rx: (work.right - work.left) * 0.62, ry: 85, turn: -1 } : { x: work.right - 330, y: work.bottom - 110, rx: 210, ry: 80, turn: -1 },
  ];
}

/**
 * Ingredients made of tiles, swimming behind the page: all of them while the page is empty or the Sage is `busy`, one in
 * the title field otherwise. Each new `sent` drops a ring in the water. Decorative, and still when motion is unwelcome.
 * Sits in a positioned parent whose first child is the page's title field; `workId` is what they swim round.
 */
export function TileKitchen({ lively, busy, sent, workId }: { lively: boolean; busy: boolean; sent: number; workId: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [{ calm }] = usePrefs();
  const now = useRef({ lively, busy, ring: 0 });
  useEffect(() => void Object.assign(now.current, { lively, busy }), [lively, busy]);
  useEffect(() => {
    if (sent) now.current.ring = 1;
  }, [sent]);

  useEffect(() => {
    const el = canvas.current!;
    const page = el.parentElement!;
    const ctx = el.getContext('2d')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const crew = CREW.map((c) => ({ ...c, a: c.start, shown: 0 }));
    let [t, last, frame, pace, seen] = [0, 0, 0, 1, true];
    const size = { w: 0, h: 0, band: 0, free: 0, left: 0, right: 0, bottom: 0 };

    // Read the layout only when it changes: asking on every frame makes the browser lay the page out again.
    const measure = () => {
      const box = page.getBoundingClientRect();
      const work = document.getElementById(workId)!.getBoundingClientRect();
      const title = page.querySelector('header h1 > *')!.getBoundingClientRect();
      const band = page.querySelector('header')!.offsetHeight;
      Object.assign(size, { w: Math.round(box.width), h: Math.round(box.height), band, free: title.right - box.left, left: work.left - box.left, right: work.right - box.left, bottom: Math.max(work.bottom - box.top, band + 420) });
      const scale = Math.min(devicePixelRatio || 1, 1.5); // small flat tiles: finer than this can't be seen
      const [cw, ch] = [Math.round(size.w * scale), Math.round(size.h * scale)];
      if (el.width !== cw || el.height !== ch) [el.width, el.height] = [cw, ch];
      ctx.setTransform(cw / size.w, 0, 0, cw / size.w, 0, 0);
    };

    const draw = (dt: number) => {
      const { w, h, band, free } = size;
      ctx.clearRect(0, 0, w, h);
      const pitch = w < 900 ? 6 : w < 1300 ? 10 : 12;
      const night = document.documentElement.dataset.theme === 'dark';
      const s = now.current;
      pace += ((s.busy ? 2.4 : 1) - pace) * Math.min(1, dt * 2);
      t += dt * pace;

      const tile = (col: number, row: number, tone: Tone, fill01: number) => {
        const [fill, mark] = (night ? AT_NIGHT : row * pitch < band ? ON_SUN : ON_IVORY)[tone];
        const side = (pitch - 1.5) * fill01;
        const [x, y] = [col * pitch + (pitch - side) / 2, row * pitch + (pitch - side) / 2];
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.roundRect(x, y, side, side, 1.5);
        ctx.fill();
        if (pitch < 10 || fill01 < 1) return;
        ctx.fillStyle = mark;
        ctx.fillText(MARKS[(hash(col, row) + Math.floor(t * 1.5 + hash(row, col) / 100)) % MARKS.length]!, col * pitch + pitch / 2, row * pitch + pitch / 2 + 0.5);
      };
      ctx.font = `700 ${pitch - 3}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const paths = loops(w, band, free, size);
      crew.forEach((c, i) => {
        const loop = paths[i];
        if (!loop) return;
        const wanted = i === 0 || s.lively || s.busy ? 1 : 0;
        c.shown = dt ? c.shown + (wanted - c.shown) * Math.min(1, dt * 2.5) : wanted;
        if (c.shown < 0.02) return;
        c.a = ahead(loop, c.a, 34 * dt * pace);
        for (const { col, row, tone, size: fill01 } of tilesOf(c.kind, spineOn(loop, c.a, pitch * 18, t), pitch)) {
          if (hash(col + i, row) / 997 < c.shown) tile(col, row, tone, fill01); // comes and goes tile by tile
        }
      });

      // The ring from the Sage's box when a question goes in.
      if (s.ring > 0 && dt) {
        const radius = (1 - s.ring) * Math.max(w, 700) * 0.6;
        const from = { x: (size.left + Math.min(size.right, size.left + 700)) / 2, y: band + 260 };
        for (let a = 0, n = Math.max(24, radius / 9); a < n; a++) {
          const col = Math.floor((from.x + Math.cos((a / n) * 2 * Math.PI) * radius) / pitch);
          const row = Math.floor((from.y + Math.sin((a / n) * 2 * Math.PI) * radius) / pitch);
          if (hash(col, row) / 997 < s.ring) tile(col, row, a % 3 ? 'soft' : 'main', 0.6);
        }
        s.ring = Math.max(0, s.ring - dt * 0.7);
      }
    };

    const still = () => calm || reduced.matches;
    const loop = (ms: number) => {
      frame = requestAnimationFrame(loop);
      if (!seen || ms - last < FRAME_MS) return;
      draw(last ? Math.min(0.1, (ms - last) / 1000) : 0);
      last = ms;
    };
    const start = () => {
      cancelAnimationFrame(frame);
      if (still()) draw(0);
      else frame = requestAnimationFrame(loop);
    };
    const redraw = () => still() && draw(0);
    const watchSize = new ResizeObserver(() => {
      measure();
      redraw();
    });
    const watchTheme = new MutationObserver(redraw);
    const watchView = new IntersectionObserver(([e]) => void (seen = e!.isIntersecting));
    measure();
    watchSize.observe(page);
    watchSize.observe(document.getElementById(workId)!);
    watchTheme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    watchView.observe(el);
    reduced.addEventListener('change', start);
    start();
    return () => {
      cancelAnimationFrame(frame);
      for (const w of [watchSize, watchTheme, watchView]) w.disconnect();
      reduced.removeEventListener('change', start);
    };
  }, [calm, workId]);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 z-10 size-full [grid-column:auto]" />;
}
