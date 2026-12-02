/**
 * ISP Map's mark, on a 256 grid: an antenna in one of the map's hexagons.
 * The shell is the hexagon, the glyph the antenna and its waves, and the
 * mark is both in one path, the glyph cut out by the even-odd rule. The
 * icons draw the same paths, and mark.test.ts holds them together.
 */
export const MARK_VIEWBOX = "0 0 256 256";

export const MARK_SHELL =
  "M117 8.35A22 22 0 0 1 139 8.35L226.12 58.65A22 22 0 0 1 237.12 77.7L237.12 178.3A22 22 0 0 1 226.12 197.35L139 247.65A22 22 0 0 1 117 247.65L29.88 197.35A22 22 0 0 1 18.88 178.3L18.88 77.7A22 22 0 0 1 29.88 58.65Z";

export const MARK_GLYPH =
  "M136 132.12A18 18 0 1 0 120 132.12V202A8 8 0 0 0 136 202ZM87.13 152.8A55 55 0 0 1 87.13 79.2A10 10 0 0 1 101.99 92.58A35 35 0 0 0 101.99 139.42A10 10 0 0 1 87.13 152.8ZM168.87 79.2A55 55 0 0 1 168.87 152.8A10 10 0 0 1 154.01 139.42A35 35 0 0 0 154.01 92.58A10 10 0 0 1 168.87 79.2ZM52.56 166.89A91 91 0 0 1 52.56 65.11A10 10 0 0 1 69.14 76.3A71 71 0 0 0 69.14 155.7A10 10 0 0 1 52.56 166.89ZM203.44 65.11A91 91 0 0 1 203.44 166.89A10 10 0 0 1 186.86 155.7A71 71 0 0 0 186.86 76.3A10 10 0 0 1 203.44 65.11Z";

export const MARK_PATH = MARK_SHELL + MARK_GLYPH;
