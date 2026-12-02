import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_FILTER, type Group, type ProviderPrices } from "@isp-map/core";
import type { LookupAnswer, SatelliteOffer } from "@isp-map/validation";
import {
  type Answer,
  type Entry,
  judge,
  placeEntries,
} from "./compare-entries.ts";
import {
  hasBars,
  mergeRows,
  type Row,
  rankOf,
  rowsOf,
} from "./compare-rows.ts";

const isp = (id: number, name: string) => ({
  id,
  slug: name.toLowerCase().replaceAll(" ", "-"),
  name,
});

const FIBRE = isp(1, "Fibre Co");
const CABLE = isp(2, "Cable Co");
const WISP = isp(3, "Wisp");
const DSL = isp(4, "Slow DSL");
const STARLINK = isp(9, "Starlink");

const tiers = (group: Group, down: number, up: number, homes: number) => ({
  group,
  lowLatency: true,
  down,
  up,
  homes,
});

const STARLINK_OFFER: SatelliteOffer = {
  isp: STARLINK,
  tech: 61,
  group: "leoSatellite",
  maxDown: 220,
  maxUp: 25,
  lowLatency: true,
  share: 0.98,
};

const HEXAGON: Answer = {
  kind: "cell",
  data: {
    cell: { h3: "88", resolution: 8, homes: 100, matched: 60, boundary: [] },
    isps: [
      {
        isp: CABLE,
        homes: 80,
        matched: 60,
        offers: [tiers("cable", 5, 3, 80)],
      },
      {
        isp: WISP,
        homes: 20,
        matched: 0,
        offers: [tiers("fixedWireless", 2, 2, 20)],
      },
    ],
  },
};

const offer = (
  who: typeof FIBRE,
  tech: number,
  group: Group,
  maxDown: number,
  maxUp: number,
) => ({ isp: who, tech, group, maxDown, maxUp, lowLatency: true, homes: 12 });

const LOOKUP: LookupAnswer = {
  place: { kind: "block", homes: 12, block: "1", h3: "88", state: "NC" },
  offers: [
    offer(FIBRE, 50, "fiber", 1000, 1000),
    offer(DSL, 10, "dsl", 25, 3),
    offer(FIBRE, 10, "dsl", 10, 1),
  ],
  nearby: [{ isp: WISP, homes: 5, offers: [tiers("fixedWireless", 2, 2, 5)] }],
  satellite: [STARLINK_OFFER],
};

const ADDRESS: Answer = { kind: "place", data: LOOKUP };

const NO_PRICES = new Map<number, ProviderPrices>();

const weighed = (entries: Entry[] | null, prices = NO_PRICES) =>
  entries?.map((entry) => judge(entry, DEFAULT_FILTER, prices, null)) ?? null;

const names = (rows: Row[]) => rows.map((row) => row.isp.name);

describe("placeEntries", () => {
  it("gives an address one entry to each provider, its nearby ones without bars, and its satellite offers", () => {
    const entries = placeEntries(ADDRESS);
    assert.deepEqual(
      entries.ground.map((entry) => [
        entry.isp.name,
        entry.kind === "offers" ? entry.offers.map((o) => o.tech) : [],
      ]),
      [
        ["Fibre Co", [50, 10]],
        ["Slow DSL", [10]],
      ],
    );
    assert.deepEqual(
      entries.nearby?.map((entry) => [
        entry.isp.name,
        entry.kind === "cell" && entry.of,
      ]),
      [["Wisp", null]],
    );
    assert.deepEqual(
      entries.satellite?.map((entry) => entry.isp.name),
      ["Starlink"],
    );
  });

  it("gives a hexagon its providers with bars out of its homes, and its satellite offers once they're in", () => {
    const waiting = placeEntries(HEXAGON);
    assert.deepEqual(
      waiting.ground.map((entry) => [
        entry.isp.name,
        entry.kind === "cell" && entry.of,
      ]),
      [
        ["Cable Co", 100],
        ["Wisp", 100],
      ],
    );
    assert.equal(waiting.nearby, null);
    assert.equal(waiting.satellite, null);
    const satellite = placeEntries(HEXAGON, [STARLINK_OFFER]).satellite;
    assert.deepEqual(
      satellite?.map((entry) => entry.isp.name),
      ["Starlink"],
    );
  });

  it("gives an address answered for its hexagon the hexagon's providers as its own", () => {
    const area: Answer = {
      kind: "place",
      data: {
        ...LOOKUP,
        place: { kind: "cell", homes: 40, block: null, h3: "88", state: "NC" },
        offers: [],
      },
    };
    const entries = placeEntries(area);
    assert.deepEqual(
      entries.ground.map((entry) => [
        entry.isp.name,
        entry.kind === "cell" && entry.of,
      ]),
      [["Wisp", 40]],
    );
    assert.equal(entries.nearby, null);
  });
});

describe("judge", () => {
  it("meets the filter where any of a provider's offers does, and says why one misses", () => {
    const [fibre, dsl] = weighed(placeEntries(ADDRESS).ground) ?? [];
    assert.equal(fibre?.miss, null);
    assert.equal(dsl?.miss, "speed");
    const [cable, wisp] = weighed(placeEntries(HEXAGON).ground) ?? [];
    assert.equal(cable?.miss, null);
    assert.equal(wisp?.miss, "speed");
  });

  it("weighs an address's offers one at a time, each against its own plans", () => {
    // Fibre Co's fiber here is fast but dear, and its DSL too slow, though
    // its DSL label lists a plan fast enough and cheap enough.
    const labels = new Map<number, ProviderPrices>([
      [
        FIBRE.id,
        {
          ispId: FIBRE.id,
          source: "https://example.com/labels",
          checked: "2026-11-30",
          plans: [
            {
              name: "Fiber 300",
              group: "fiber",
              down: 300,
              up: 300,
              monthly: 80,
            },
            { name: "DSL 100", group: "dsl", down: 100, up: 20, monthly: 45 },
          ],
        },
      ],
    ]);
    const [fibre] = placeEntries(ADDRESS).ground;
    assert.ok(fibre);
    const capped = judge(fibre, DEFAULT_FILTER, labels, 50);
    assert.equal(capped.miss, "price");
    assert.equal(capped.quote?.plan.name, "Fiber 300");
    const open = judge(fibre, DEFAULT_FILTER, labels, null);
    assert.equal(open.miss, null);
    assert.equal(open.quote?.plan.name, "Fiber 300");
  });

  it("reads a provider's best speed, a hexagon's tiers as their slowest", () => {
    const [fibre] = weighed(placeEntries(ADDRESS).ground) ?? [];
    assert.deepEqual(fibre?.best, { down: 1000, up: 1000 });
    const [cable] = weighed(placeEntries(HEXAGON).ground) ?? [];
    assert.deepEqual(cable?.best, { down: 1000, up: 20 });
  });
});

const price = (ispId: number, group: Group, monthly: number) =>
  [
    ispId,
    {
      ispId,
      source: "https://example.com/labels",
      checked: "2026-11-30",
      plans: [{ name: "Plan", group, down: 1000, up: 1000, monthly }],
    },
  ] as const;

describe("mergeRows", () => {
  const places = [
    weighed(placeEntries(ADDRESS).ground),
    weighed(placeEntries(HEXAGON).ground),
  ];

  it("gives each provider one row across the places, the fastest first, with those that meet the filters nowhere last", () => {
    const part = mergeRows(places, false);
    assert.deepEqual(names(part.met), ["Fibre Co", "Cable Co"]);
    assert.deepEqual(
      part.met.map((row) => row.cells.map((cell) => cell !== null)),
      [
        [true, false],
        [false, true],
      ],
    );
    // Even at the same tiers' floors, the names settle the order.
    assert.deepEqual(names(part.short), ["Slow DSL", "Wisp"]);
    assert.deepEqual([...part.why], ["speed"]);
    assert.deepEqual(part.has, [true, true]);
  });

  it("orders by the lowest price at any place, with no price last", () => {
    const prices = new Map([price(2, "cable", 50), price(1, "fiber", 80)]);
    const part = mergeRows(
      [
        weighed(placeEntries(ADDRESS).ground, prices),
        weighed(placeEntries(HEXAGON).ground, prices),
      ],
      true,
    );
    assert.deepEqual(names(part.met), ["Cable Co", "Fibre Co"]);
    assert.deepEqual(
      part.met.map((row) => row.price),
      [50, 80],
    );
    assert.deepEqual(names(part.short), ["Slow DSL", "Wisp"]);
  });

  it("says which places have no list yet, and leaves their cells empty", () => {
    const part = mergeRows([places[0] ?? null, null], false);
    assert.deepEqual(part.has, [true, false]);
    assert.deepEqual(names(part.met), ["Fibre Co"]);
    assert.ok(part.met.every((row) => row.cells[1] === null));
  });

  it("counts a provider among those that meet where it meets at any place", () => {
    const slow: Answer = {
      kind: "place",
      data: { ...LOOKUP, offers: [offer(CABLE, 40, "cable", 50, 5)] },
    };
    const part = mergeRows(
      [
        weighed(placeEntries(slow).ground),
        weighed(placeEntries(HEXAGON).ground),
      ],
      false,
    );
    assert.deepEqual(names(part.met), ["Cable Co"]);
    assert.deepEqual(
      part.met[0]?.cells.map((cell) => cell?.miss),
      ["speed", null],
    );
    assert.deepEqual(names(part.short), ["Wisp"]);
  });
});

describe("rowsOf and hasBars", () => {
  it("count a part's providers, and find bars only where a hexagon's homes are", () => {
    const address = mergeRows([weighed(placeEntries(ADDRESS).ground)], false);
    assert.equal(rowsOf(address), 2);
    assert.equal(hasBars(address), false);
    // An address's nearby providers count their homes plainly, without bars.
    const nearby = mergeRows([weighed(placeEntries(ADDRESS).nearby)], false);
    assert.equal(hasBars(nearby), false);
    const both = mergeRows(
      [
        weighed(placeEntries(ADDRESS).ground),
        weighed(placeEntries(HEXAGON).ground),
      ],
      false,
    );
    assert.equal(rowsOf(both), 4);
    assert.equal(hasBars(both), true);
    assert.equal(rowsOf(mergeRows([null], false)), 0);
  });
});

describe("rankOf", () => {
  it("ranks each provider by its first place in the parts, in order", () => {
    const ground = mergeRows(
      [
        weighed(placeEntries(ADDRESS).ground),
        weighed(placeEntries(HEXAGON).ground),
      ],
      false,
    );
    const nearby = mergeRows([weighed(placeEntries(ADDRESS).nearby)], false);
    const rank = rankOf([ground, nearby]);
    assert.deepEqual(
      [FIBRE, CABLE, DSL, WISP, STARLINK].map((who) => rank(who.id)),
      [0, 1, 2, 3, 4],
    );
  });
});
