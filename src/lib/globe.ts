/** Land on a grid of 4 by 4 degrees, 90 across and 45 down from 180°W, 90°N; six squares to a character. */
const MAP = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD5/4AAAAAAAAAAAAD/8AAAgPAAAAAHng/8AABP//8AD///8f4A/P/////H//+GfgB//////+B3/8OeADv////+8AB//fAAJv////wgAAf//gA7/////wAAAP/+AAP/////wAAAP/+AAP8f///oAAAP/4AAYv///+AAAAH/wAAfB///6QAAAD/gAAfg///4AAAAB8gAA/////4AAAAA4AAB//+P/wAAAAAaIAB//+HvAAAAAAOAAB//8HHEAAAAABAAB//wCDEAAAAAA/AA//4AAEAAAAAAfwAB/4AAQAAAAAAf4AB/wAA8AAAAAAf+AA/gAAE4AAAAAf/AA/gABgMAAAAAP/AA/gAAAAAAAAAH+AA/oAADoAAAAAH+AA/IAAP8AAAAAH8AA/IAAP+AAAAAH4AAeAAAP+AAAAAHwAAcAAAP+AAAAAHgAAAAAAAOCAAAAPAAAAAAAAACAAAAOAAAAAAAAAGAAAAMAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAAB//4AAAAAAHAAf///////Af///+P/////////////////////////////////////////////////////';
const SYMBOLS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LAND = [...MAP].flatMap((c) => [5, 4, 3, 2, 1, 0].map((bit) => ((SYMBOLS.indexOf(c) >> bit) & 1) === 1));

/** Both in degrees; any longitude, so a turning globe never has to wrap it. */
export function isLand(lat: number, lon: number): boolean {
  const row = Math.min(44, Math.max(0, Math.floor((90 - lat) / 4)));
  const col = Math.floor(((((lon + 180) % 360) + 360) % 360) / 4);
  return LAND[row * 90 + col]!;
}

/** Where on a globe a point of its disc lies, in degrees, seen from a little north of the equator. x and y run -1 to 1, y down; null = off the disc. */
export function onGlobe(x: number, y: number): { lat: number; lon: number; z: number } | null {
  const z2 = 1 - x * x - y * y;
  if (z2 < 0) return null;
  const z = Math.sqrt(z2);
  const [sin, cos] = [Math.sin(TILT), Math.cos(TILT)];
  const up = -y * cos + z * sin;
  const near = z * cos + y * sin;
  return { lat: (Math.asin(Math.max(-1, Math.min(1, up))) * 180) / Math.PI, lon: (Math.atan2(x, near) * 180) / Math.PI, z };
}
const TILT = 0.38;
