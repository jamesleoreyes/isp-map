import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, it, test } from "node:test";
import {
  LOGOS,
  providerInitials,
  providerLogo,
  providerTint,
} from "./provider-marks.ts";

describe("providerInitials", () => {
  it("takes the first letters of the first two words", () => {
    assert.equal(providerInitials("Spectrum"), "S");
    assert.equal(providerInitials("Mediacom Xtream"), "MX");
    assert.equal(providerInitials("T-Mobile"), "TM");
    assert.equal(providerInitials("C Spire Wireless"), "CS");
    assert.equal(providerInitials("Bug Tussel Wireless"), "BT");
    assert.equal(providerInitials("lumos"), "L");
    assert.equal(providerInitials(""), "");
  });

  it("leaves out the words any provider might be called", () => {
    assert.equal(providerInitials("Rise Broadband"), "R");
    assert.equal(providerInitials("Ziply Fiber"), "Z");
    assert.equal(providerInitials("Kinetic by Windstream"), "KW");
    assert.equal(providerInitials("Cal.net"), "C");
  });

  it("counts the first word whatever it is, past a leading The", () => {
    assert.equal(providerInitials("Service Electric Cable TV"), "SE");
    assert.equal(providerInitials("The Fiber Company"), "FC");
    assert.equal(providerInitials("Cable One"), "CO");
    assert.equal(providerInitials("Internet Services"), "I");
  });

  it("keeps an acronym whole", () => {
    assert.equal(providerInitials("HTC"), "HTC");
    assert.equal(providerInitials("TDS Telecom"), "TDS");
    assert.equal(providerInitials("GCI Communication"), "GCI");
    assert.equal(providerInitials("PA.net"), "PA");
    assert.equal(providerInitials("IT&E"), "IT&E");
    assert.equal(providerInitials("WOW! Internet, Cable & Phone"), "WOW");
    // A word in capitals longer than three letters is a word.
    assert.equal(providerInitials("WATCH TV"), "W");
  });
});

describe("providerTint", () => {
  it("gives a provider the same tint every time", () => {
    assert.equal(providerTint(130228), providerTint(130228));
    assert.match(providerTint(130228), /^bg-mark-\d text-mark-\d-ink$/);
  });

  it("spreads providers whose ids are close across the tints", () => {
    const ids = Array.from({ length: 40 }, (_, i) => 130000 + i);
    assert.ok(new Set(ids.map(providerTint)).size >= 7);
  });
});

// The logos, in the site's public folder.
const FOLDER = new URL("../../../public/providers/", import.meta.url);

test("each logo the site keeps is on disk, named by its id, with a row in SOURCES.md", () => {
  const sources = readFileSync(new URL("SOURCES.md", FOLDER), "utf8");
  for (const [id, file] of Object.entries(LOGOS)) {
    assert.match(file, new RegExp(`^${id}\\.(png|svg)$`));
    assert.ok(existsSync(new URL(file, FOLDER)), `${file} is missing`);
    assert.match(sources, new RegExp(`^\\| ${id} +\\|`, "m"), `${id}'s row`);
  }
});

test("every file in the logos' folder is a logo the site keeps", () => {
  const kept = new Set(Object.values(LOGOS));
  // A dotfile, such as Finder's .DS_Store, is no logo and never committed.
  const files = readdirSync(FOLDER).filter((file) => !file.startsWith("."));
  for (const file of files) {
    if (file !== "SOURCES.md") assert.ok(kept.has(file), `${file} is unused`);
  }
});

test("a provider the site keeps no logo for has none", () => {
  assert.equal(providerLogo(-1), null);
  assert.equal(providerLogo(130077), "/providers/130077.png");
});
