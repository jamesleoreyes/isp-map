import { CARD } from "./share-colors.ts";

/** One color's hexagons, drawn as one path. */
export type FieldLayer = { color: string; d: string };

/** Where homes gather: a town's middle, how far it spreads, and how well served it is. */
type Town = { x: number; y: number; spread: number; served: number };

/** A hexagon's radius, from its middle to a corner, and the white left between neighbors. */
const RADIUS = 20;
const GAP = 2.5;
const WIDTH = Math.sqrt(3) * RADIUS;
const ROW = 1.5 * RADIUS;

/** Made-up towns on the card's right, each served best at its middle. */
const TOWNS: Town[] = [
  { x: 1010, y: 290, spread: 170, served: 1 },
  { x: 860, y: 610, spread: 90, served: 0.85 },
  { x: 1150, y: 30, spread: 110, served: 0.7 },
  { x: 1190, y: 560, spread: 80, served: 0.55 },
  { x: 840, y: 70, spread: 60, served: 0.5 },
];

/**
 * Where the field thins out into the white the words sit on: no hexagon
 * left of CLEAR, and more of them kept the further right they are, and the
 * nearer the card's middle row.
 */
const CLEAR = 740;
const THIN_FROM = 660;
const THIN_TO = 900;

/** A fixed number in [0, 1) for each hexagon, so the card is drawn the same every time. */
function noise(col: number, row: number, salt: number): number {
  let h = Math.imul(col + 101, 374761393) ^ Math.imul(row + 7, 668265263);
  h = Math.imul(h ^ salt ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(from: number, to: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** How settled a point is, 0 to 1, and how well the town it belongs to is served. */
function settled(x: number, y: number): { homes: number; served: number } {
  let homes = 0;
  let served = 0;
  for (const town of TOWNS) {
    const d2 = (x - town.x) ** 2 + (y - town.y) ** 2;
    const near = Math.exp(-d2 / town.spread ** 2);
    if (near > homes) {
      homes = near;
      served = town.served;
    }
  }
  return { homes, served };
}

/** Whether the hexagon at a column and row is drawn: it has homes, and the field hasn't thinned it out. */
function drawn(col: number, row: number, x: number, y: number): boolean {
  if (x < CLEAR) return false;
  const edge = x - 0.3 * Math.abs(y - 315);
  if (noise(col, row, 1) > smoothstep(THIN_FROM, THIN_TO, edge)) return false;
  const lone = noise(col, row, 4) < 0.06;
  return lone || settled(x, y).homes + 0.4 * noise(col, row, 2) >= 0.3;
}

/** The hexagon's color: the share of its homes that can get the service, as the map draws it. */
function colorAt(col: number, row: number, x: number, y: number): string {
  const { homes, served } = settled(x, y);
  const share = homes * served + 0.28 * (noise(col, row, 3) - 0.5);
  if (share < 0.1) return CARD.none;
  const tier = Math.floor(share * CARD.ramp.length);
  return CARD.ramp[Math.min(CARD.ramp.length - 1, tier)];
}

function hexagon(x: number, y: number): string {
  const r = RADIUS - GAP / Math.sqrt(3);
  const corners = [-90, -30, 30, 90, 150, 210].map((degrees) => {
    const a = (degrees * Math.PI) / 180;
    return `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
  });
  return `M${corners.join("L")}Z`;
}

/** The card's field of hexagons, colored as the map colors them, one path for each color. */
export function shareField(width: number, height: number): FieldLayer[] {
  const paths = new Map<string, string[]>();
  for (let row = 0; row * ROW <= height + RADIUS; row++) {
    const y = row * ROW;
    const offset = row % 2 ? WIDTH / 2 : 0;
    for (let col = 0; col * WIDTH + offset <= width + WIDTH; col++) {
      const x = col * WIDTH + offset;
      if (!drawn(col, row, x, y)) continue;
      const color = colorAt(col, row, x, y);
      paths.set(color, [...(paths.get(color) ?? []), hexagon(x, y)]);
    }
  }
  return [CARD.none, ...CARD.ramp].flatMap((color) => {
    const cells = paths.get(color);
    return cells ? [{ color, d: cells.join("") }] : [];
  });
}

/** A river winding down through the field, drawn over it as the map draws water over its cells. */
export function shareRiver(height: number): string {
  const points: string[] = [];
  for (let y = -20; y <= height + 20; y += 10) {
    const x = 905 + 0.36 * y + 28 * Math.sin(y / 58) + 9 * Math.sin(y / 21 + 1);
    points.push(`${x.toFixed(1)} ${y}`);
  }
  return `M${points.join("L")}`;
}
