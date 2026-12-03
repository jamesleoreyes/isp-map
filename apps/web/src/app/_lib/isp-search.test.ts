import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchesName, searchKey } from "./isp-search.ts";

describe("searchKey", () => {
  it("keeps letters and digits alone, unaccented, in lower case", () => {
    assert.equal(searchKey("AT&T"), "att");
    assert.equal(searchKey("T-Mobile"), "tmobile");
    assert.equal(searchKey("Telefónica"), "telefonica");
    assert.equal(searchKey("  Point Broadband 2 "), "pointbroadband2");
  });
});

describe("matchesName", () => {
  it("finds AT&T however its name is typed", () => {
    for (const typed of ["att", "AT&T", "at&t", "at and t", "AT T", "at"]) {
      assert.equal(matchesName("AT&T", typed), true, typed);
    }
  });

  it("finds a name with its accents left out", () => {
    assert.equal(matchesName("Telefónica", "telefonica"), true);
    assert.equal(matchesName("Telefónica", "TELEFÓNICA"), true);
  });

  it("finds a name with its punctuation and spaces left out", () => {
    for (const typed of ["tmobile", "t-mobile", "T Mobile", "mobile"]) {
      assert.equal(matchesName("T-Mobile", typed), true, typed);
    }
  });

  it("reads an & typed as the and in a name", () => {
    assert.equal(matchesName("Smith and Sons", "smith & sons"), true);
    assert.equal(matchesName("Smith and Sons", "smith and sons"), true);
  });

  it("matches every name when nothing is typed", () => {
    for (const typed of ["", "   ", "-", "."]) {
      assert.equal(matchesName("Comcast", typed), true, JSON.stringify(typed));
    }
  });

  it("leaves out a name that doesn't hold what's typed", () => {
    assert.equal(matchesName("AT&T", "comcast"), false);
    assert.equal(matchesName("T-Mobile", "tmobil e2"), false);
    assert.equal(matchesName("Telefónica", "telefonicas"), false);
  });

  it("answers each search afresh, whatever came before it", () => {
    assert.equal(matchesName("Verizon", "veri"), true);
    assert.equal(matchesName("Verizon", "spectrum"), false);
    assert.equal(matchesName("Verizon", "veri"), true);
  });
});
