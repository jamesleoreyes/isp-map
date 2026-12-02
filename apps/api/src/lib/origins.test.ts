import assert from "node:assert/strict";
import { test } from "node:test";
import { originMatcher } from "./origins.ts";

const allow = originMatcher([
  "https://ispmapus.com",
  "https://isp-map-*-jameslreyes.vercel.app",
]);

test("a site named is allowed as it is written", () => {
  assert.equal(allow("https://ispmapus.com"), "https://ispmapus.com");
  assert.equal(allow("http://ispmapus.com"), null);
  assert.equal(allow("https://www.ispmapus.com"), null);
});

test("a * stands for a project's previews, within one part of the name", () => {
  for (const origin of [
    "https://isp-map-abc123-jameslreyes.vercel.app",
    "https://isp-map-git-feat-production-jameslreyes.vercel.app",
  ]) {
    assert.equal(allow(origin), origin);
  }
  for (const origin of [
    "https://isp-map--jameslreyes.vercel.app",
    "https://isp-map-x.evil.com-jameslreyes.vercel.app",
    "https://isp-map-x-jameslreyes.vercel.app.evil.com",
    "https://other-x-jameslreyes.vercel.app",
    "https://isp-map-X-jameslreyes.vercel.app:8443",
  ]) {
    assert.equal(allow(origin), null, origin);
  }
});

test("no sites, no lookups from a browser", () => {
  assert.equal(originMatcher([])("https://ispmapus.com"), null);
});
