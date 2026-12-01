import assert from "node:assert/strict";
import { test } from "node:test";
import { providerInitials, providerLogo } from "./provider-marks.ts";

test("a provider without a logo is marked with its initials", () => {
  assert.equal(providerInitials("Spectrum"), "S");
  assert.equal(providerInitials("Google Fiber"), "GF");
  assert.equal(providerInitials("T-Mobile"), "TM");
  assert.equal(providerInitials("HTC"), "HTC");
  assert.equal(providerInitials("WOW! Internet, Cable & Phone"), "WI");
  assert.equal(providerInitials("lumos"), "L");
  assert.equal(providerInitials(""), "");
});

test("a provider the site keeps no logo for has none", () => {
  assert.equal(providerLogo(-1), null);
});
