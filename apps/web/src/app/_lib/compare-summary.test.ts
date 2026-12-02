import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_FILTER } from "@isp-map/core";
import type { CellAnswer, LookupAnswer } from "@isp-map/validation";
import {
  cellSummary,
  placeSummary,
  type Summary,
  summaryWords,
} from "./compare-summary.ts";

const isp = (id: number, name: string) => ({
  id,
  slug: name.toLowerCase(),
  name,
});

describe("placeSummary", () => {
  const answer: LookupAnswer = {
    place: { kind: "block", homes: 12, block: "1", h3: "88", state: "NC" },
    offers: [
      {
        isp: isp(1, "Fibre Co"),
        tech: 50,
        group: "fiber",
        maxDown: 1000,
        maxUp: 1000,
        lowLatency: true,
        homes: 12,
      },
      {
        isp: isp(2, "Slow DSL"),
        tech: 10,
        group: "dsl",
        maxDown: 25,
        maxUp: 3,
        lowLatency: true,
        homes: 12,
      },
      {
        isp: isp(1, "Fibre Co"),
        tech: 10,
        group: "dsl",
        maxDown: 10,
        maxUp: 1,
        lowLatency: true,
        homes: 12,
      },
    ],
    nearby: [],
    satellite: [],
  };

  it("lists each provider once, at its fastest, the fastest first", () => {
    const summary = placeSummary(answer, { ...DEFAULT_FILTER });
    assert.deepEqual(
      summary.providers.map((p) => [p.name, p.meets]),
      [
        ["Fibre Co", true],
        ["Slow DSL", false],
      ],
    );
    assert.equal(summary.homes, 12);
    assert.deepEqual(summary.reach, { by: "address", meets: true });
    assert.equal(summary.fastest, summary.providers[0]?.speed);
  });

  it("counts only the providers the filter names", () => {
    // Fibre Co is fast enough but not named; Slow DSL is named but too slow.
    const slowOnly = { ...DEFAULT_FILTER, isps: ["slow dsl"] };
    assert.deepEqual(placeSummary(answer, slowOnly).reach, {
      by: "address",
      meets: false,
    });
    const fibreOnly = { ...DEFAULT_FILTER, isps: ["fibre co"] };
    assert.deepEqual(placeSummary(answer, fibreOnly).reach, {
      by: "address",
      meets: true,
    });
  });

  it("answers an address on no block with homes from its hexagon's providers", () => {
    const area: LookupAnswer = {
      place: { kind: "cell", homes: 40, block: null, h3: "88", state: "NC" },
      offers: [],
      nearby: [
        {
          isp: isp(3, "Wisp"),
          homes: 20,
          offers: [
            {
              group: "fixedWireless",
              lowLatency: true,
              down: 2,
              up: 2,
              homes: 20,
            },
          ],
        },
        {
          isp: isp(4, "Area Fiber"),
          homes: 40,
          offers: [
            { group: "fiber", lowLatency: true, down: 6, up: 5, homes: 40 },
          ],
        },
      ],
      satellite: [],
    };
    const summary = placeSummary(area, { ...DEFAULT_FILTER });
    assert.deepEqual(summary.reach, { by: "address", meets: true });
    assert.deepEqual(
      summary.providers.map((p) => [p.name, p.meets]),
      [
        ["Area Fiber", true],
        ["Wisp", false],
      ],
    );
    assert.equal(summary.fastest, summary.providers[0]?.speed);
    const wispOnly = { ...DEFAULT_FILTER, isps: ["wisp"] };
    assert.deepEqual(placeSummary(area, wispOnly).reach, {
      by: "address",
      meets: false,
    });
  });

  it("says no provider meets the filter where none does", () => {
    const slow = { ...answer, offers: answer.offers.slice(1, 2) };
    assert.deepEqual(placeSummary(slow, { ...DEFAULT_FILTER }).reach, {
      by: "address",
      meets: false,
    });
  });

  it("says No for an address on no block with homes where no home there gets the filter's download and upload together", () => {
    const split: LookupAnswer = {
      place: { kind: "cell", homes: 30, block: null, h3: "88", state: "NC" },
      offers: [],
      nearby: [
        {
          isp: isp(3, "Wisp"),
          homes: 30,
          offers: [
            {
              group: "fixedWireless",
              lowLatency: true,
              down: 3,
              up: 3,
              homes: 30,
              fastest: { down: 3, up: 2, homes: 10 },
              slower: [{ down: 2, up: 3, homes: 20 }],
            },
          ],
        },
      ],
      satellite: [],
    };
    const summary = placeSummary(split, { ...DEFAULT_FILTER });
    assert.deepEqual(summary.reach, { by: "address", meets: false });
    assert.equal(summaryWords(summary), "No · 100+");
  });
});

describe("cellSummary", () => {
  const offer = (down: number, up: number) => ({
    group: "fiber" as const,
    lowLatency: true,
    down,
    up,
    homes: 10,
  });
  const answer: CellAnswer = {
    cell: { h3: "88", resolution: 8, homes: 100, matched: 40, boundary: [] },
    isps: [
      {
        isp: isp(2, "Cable Co"),
        homes: 80,
        matched: 30,
        offers: [offer(4, 3)],
      },
      {
        isp: isp(1, "Fibre Co"),
        homes: 40,
        matched: 40,
        offers: [offer(6, 5), offer(3, 3)],
      },
      { isp: isp(3, "Wisp"), homes: 20, matched: 0, offers: [offer(2, 2)] },
    ],
  };

  it("ranks the providers by their best download, then upload", () => {
    const summary = cellSummary(answer, { ...DEFAULT_FILTER });
    assert.deepEqual(
      summary.providers.map((p) => [p.name, p.meets]),
      [
        ["Fibre Co", true],
        ["Cable Co", true],
        ["Wisp", false],
      ],
    );
    assert.deepEqual(summary.reach, { by: "share", matched: 40 });
    assert.equal(summary.fastest, summary.providers[0]?.speed);
  });

  it("has no fastest in a hexagon with no ground provider", () => {
    const empty = { ...answer, isps: [] };
    assert.equal(cellSummary(empty, { ...DEFAULT_FILTER }).fastest, null);
  });
});

describe("summaryWords", () => {
  const summary = (reach: Summary["reach"], fastest: string | null) => ({
    homes: 100,
    reach,
    fastest,
    providers: [],
  });

  it("gives a hexagon's share and an address's yes or no, then the fastest download", () => {
    assert.equal(
      summaryWords(summary({ by: "share", matched: 96 }, "2 Gig+ / 500+")),
      "96% · 2 Gig+",
    );
    assert.equal(
      summaryWords(summary({ by: "address", meets: true }, "5 Gbps / 5 Gbps")),
      "Yes · 5 Gbps",
    );
    assert.equal(
      summaryWords(summary({ by: "address", meets: false }, null)),
      "No",
    );
  });
});
