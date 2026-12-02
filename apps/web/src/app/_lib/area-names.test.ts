import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  type AreaNames,
  areaNamesOf,
  areaShort,
  areaTitle,
  cellDetail,
  type Found,
} from "./area-names.ts";

const DILWORTH: Found = {
  type: "neighborhood",
  name: "Dilworth",
  town: "Charlotte",
  postcode: null,
  state: "NC",
};

const ZIP: Found = {
  type: "postcode",
  name: "28209",
  town: "Charlotte",
  postcode: null,
  state: "NC",
};

const names = (more: Partial<AreaNames>): AreaNames => ({
  neighborhood: null,
  town: "Charlotte",
  postcode: "28209",
  state: "NC",
  ...more,
});

describe("areaNamesOf", () => {
  it("takes the neighborhood from one place found, and the postcode from the other", () => {
    assert.deepEqual(areaNamesOf([ZIP, DILWORTH]), {
      neighborhood: "Dilworth",
      town: "Charlotte",
      postcode: "28209",
      state: "NC",
    });
  });

  it("goes by the postcode alone outside a neighborhood", () => {
    assert.deepEqual(areaNamesOf([ZIP]), names({}));
  });

  it("reads the town and the postcode from a neighborhood with no postcode found", () => {
    const found = { ...DILWORTH, postcode: "28203" };
    assert.deepEqual(
      areaNamesOf([found]),
      names({ neighborhood: "Dilworth", postcode: "28203" }),
    );
  });

  it("is null when the geocoder found neither", () => {
    assert.equal(areaNamesOf([]), null);
    assert.equal(areaNamesOf([{ ...ZIP, type: "place" }]), null);
  });
});

describe("areaTitle", () => {
  it("says a hexagon is an area in its neighborhood and town", () => {
    const named = names({ neighborhood: "Dilworth" });
    assert.equal(areaTitle(named, 8), "Area in Dilworth, Charlotte");
    assert.equal(areaTitle(named, 7), "Area in Dilworth, Charlotte");
  });

  it("names the town once where the neighborhood goes by it", () => {
    const named = names({ neighborhood: "Charlotte" });
    assert.equal(areaTitle(named, 8), "Area in Charlotte");
  });

  it("goes by the town and state outside a neighborhood, or by the postcode with no town", () => {
    assert.equal(areaTitle(names({}), 8), "Area in Charlotte, NC");
    assert.equal(areaTitle(names({ town: null }), 8), "Area in 28209");
  });

  it("says a coarse hexagon is around the town at its middle", () => {
    const named = names({ neighborhood: "Dilworth" });
    assert.equal(areaTitle(named, 6), "Area around Charlotte, NC");
    assert.equal(areaTitle(names({ town: null }), 5), "This area");
  });

  it("is this area until Mapbox names it", () => {
    assert.equal(areaTitle(null, 8), "This area");
  });
});

describe("areaShort", () => {
  it("is a hexagon's neighborhood, or else its postcode, or else its town", () => {
    assert.equal(areaShort(names({ neighborhood: "Dilworth" }), 8), "Dilworth");
    assert.equal(areaShort(names({}), 8), "28209");
    assert.equal(areaShort(names({ postcode: null }), 8), "Charlotte");
    assert.equal(areaShort(null, 8), "This area");
  });

  it("is a coarse hexagon's town", () => {
    assert.equal(
      areaShort(names({ neighborhood: "Dilworth" }), 5),
      "Charlotte",
    );
    assert.equal(areaShort(names({ town: null }), 5), "This area");
  });
});

describe("cellDetail", () => {
  const cell = { homes: 422, resolution: 8 };

  it("gives a hexagon's homes, size and postcode", () => {
    assert.equal(
      cellDetail(cell, names({ neighborhood: "Dilworth" })),
      "422 homes · about 0.3 sq mi · in 28209",
    );
    assert.equal(cellDetail(cell, null), "422 homes · about 0.3 sq mi");
  });

  it("leaves the postcode out where the title is that postcode", () => {
    assert.equal(
      cellDetail(cell, names({ town: null })),
      "422 homes · about 0.3 sq mi",
    );
  });

  it("leaves the postcode out of a coarse hexagon's, which spans many", () => {
    assert.equal(
      cellDetail({ homes: 1, resolution: 5 }, names({})),
      "1 home · about 98 sq mi",
    );
  });
});
