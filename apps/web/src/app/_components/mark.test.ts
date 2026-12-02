import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MARK_GLYPH, MARK_PATH, MARK_SHELL } from "./mark.ts";

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");
const paths = (svg: string) =>
  [...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]);

const theme = readFileSync(
  new URL(import.meta.resolve("@isp-map/ui/theme.css")),
  "utf8",
);
/** A variable's first value in theme.css, which is its light one. */
const token = (name: string) =>
  new RegExp(`${name}:\\s*(#[\\da-f]+);`, "i").exec(theme)?.[1];

test("the favicon draws the page's mark, in theme.css's blues", () => {
  const icon = read("../icon.svg");
  assert.deepEqual(paths(icon), [MARK_PATH]);
  assert.ok(icon.includes(`fill="${token("--color-signal")}"`));
  assert.ok(icon.includes(`fill: ${token("--color-glow")}`));
});

test("the icons' sources draw the same mark", () => {
  assert.deepEqual(paths(read("../../../brand/mark.svg")), [
    MARK_SHELL,
    MARK_GLYPH,
  ]);
  assert.deepEqual(paths(read("../../../brand/apple-icon.svg")), [MARK_PATH]);
  assert.deepEqual(paths(read("../../../brand/maskable-icon.svg")), [
    MARK_PATH,
  ]);
  // The 16 px cut redraws the glyph, in the same hexagon.
  assert.equal(paths(read("../../../brand/mark-16.svg"))[0], MARK_SHELL);
});
