// What the tile drawings share (TileKitchen, TileGlobe): one lettered tile, and the clock that redraws them.
const MARKS = ['½', '¼', '¾', 'g', '°', '+', '×', '%']; // what a recipe is written with
export const hash = (a: number, b: number) => (((a * 73856093) ^ (b * 19349663)) >>> 0) % 997;
const FRAME_MS = 50; // tiles step rather than glide, so 20 frames a second is enough

export function setTileFont(ctx: CanvasRenderingContext2D, pitch: number) {
  ctx.font = `700 ${pitch - 3}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
}

/** One square of the grid, `size` 0 to 1 of it filled; a full one carries a mark that changes with `t` (seconds). */
export function drawTile(ctx: CanvasRenderingContext2D, pitch: number, col: number, row: number, [fill, mark]: readonly [string, string], size: number, t: number) {
  const side = (pitch - 1.5) * size;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(col * pitch + (pitch - side) / 2, row * pitch + (pitch - side) / 2, side, side, 1.5);
  ctx.fill();
  if (pitch < 10 || size < 1) return;
  ctx.fillStyle = mark;
  ctx.fillText(MARKS[(hash(col, row) + Math.floor(t * 1.5 + hash(row, col) / 100)) % MARKS.length]!, col * pitch + pitch / 2, row * pitch + pitch / 2 + 0.5);
}

/** Fits the canvas to w by h. Small flat tiles: finer than 1.5 can't be seen. */
export function sizeCanvas(el: HTMLCanvasElement, w: number, h: number) {
  const scale = Math.min(devicePixelRatio || 1, 1.5);
  const [cw, ch] = [Math.round(w * scale), Math.round(h * scale)];
  if (el.width !== cw || el.height !== ch) [el.width, el.height] = [cw, ch];
  el.getContext('2d')!.setTransform(cw / w, 0, 0, cw / w, 0, 0);
}

/**
 * Calls `draw` with the seconds since the last frame while the canvas is on screen; 0 = draw it at rest, which is all that
 * happens when `calm` or the system asks for less motion. `measure` runs when anything in `watch` changes size: asking for
 * the layout on every frame makes the browser lay the page out again. Returns the way to stop it.
 */
export function animateTiles(el: HTMLCanvasElement, { watch, measure, draw, calm }: { watch: Element[]; measure: () => void; draw: (dt: number) => void; calm: boolean }): () => void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let [last, frame, seen] = [0, 0, true];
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
    draw(still() ? 0 : 0.001); // a new size empties the canvas: fill it at once, or it blinks
  });
  const watchTheme = new MutationObserver(redraw);
  const watchView = new IntersectionObserver(([e]) => void (seen = e!.isIntersecting));
  measure();
  for (const w of watch) watchSize.observe(w);
  watchTheme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  watchView.observe(el);
  reduced.addEventListener('change', start);
  start();
  return () => {
    cancelAnimationFrame(frame);
    for (const w of [watchSize, watchTheme, watchView]) w.disconnect();
    reduced.removeEventListener('change', start);
  };
}
