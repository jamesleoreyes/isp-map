import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanProviderName, providerName, slugify } from "./providers.ts";

test("legal suffixes come off a reported name", () => {
  assert.equal(cleanProviderName("Viasat Inc"), "Viasat");
  assert.equal(
    cleanProviderName("Windstream North Carolina, LLC"),
    "Windstream North Carolina",
  );
  assert.equal(
    cleanProviderName("Hargray Telephone Co, Inc."),
    "Hargray Telephone",
  );
  assert.equal(
    cleanProviderName("Fusion Cloud Services, Inc."),
    "Fusion Cloud Services",
  );
});

test("a name in capitals is tidied, keeping short acronyms", () => {
  assert.equal(
    cleanProviderName("UNITED STATES CELLULAR CORPORATION"),
    "United States Cellular",
  );
  assert.equal(cleanProviderName("FOCUS BROADBAND"), "Focus Broadband");
  assert.equal(cleanProviderName("HTC"), "HTC");
  assert.equal(cleanProviderName("AT&T"), "AT&T");
});

test("a name that is all suffix stays as reported", () => {
  assert.equal(cleanProviderName("Company"), "Company");
});

test("a curated name wins over the reported one", () => {
  assert.equal(
    providerName(131413, "Windstream North Carolina, LLC"),
    "Kinetic by Windstream",
  );
  assert.equal(providerName(1, "Cox Communications"), "Cox Communications");
});

test("slugs are lower case with single hyphens", () => {
  assert.equal(slugify("AT&T"), "at-t");
  assert.equal(slugify("  Kinetic by Windstream "), "kinetic-by-windstream");
  assert.equal(slugify("T-Mobile"), "t-mobile");
});
