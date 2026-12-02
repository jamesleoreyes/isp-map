import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { namedIsps } from "./names.ts";

/** A row of a build's isps table. */
const row = (isp_id: number, reported_name: string) => ({
  isp_id,
  reported_name,
  homes: 10,
  group_mask: 1,
  is_satellite: false,
});

const NONE = new Map<number, string>();
const slugs = (rows: ReturnType<typeof row>[], kept = NONE) =>
  namedIsps(rows, kept).map((isp) => [isp.ispId, isp.slug]);

describe("namedIsps", () => {
  it("names each ISP and takes its slug from the name, with nothing live", () => {
    const [isp] = namedIsps([row(1, "Viasat Inc")], NONE);
    assert.equal(isp?.name, "Viasat");
    assert.equal(isp?.slug, "viasat");
    assert.equal(isp?.reportedName, "Viasat Inc");
  });

  it("keeps the slug a provider has in the live vintage, though its name changes", () => {
    const kept = new Map([[131480, "wow-internet-cable-phone"]]);
    assert.deepEqual(slugs([row(131480, "WOW!")], kept), [
      [131480, "wow-internet-cable-phone"],
    ]);
  });

  it("gives a new provider its id where a kept slug is its name's", () => {
    const kept = new Map([[1, "acme"]]);
    assert.deepEqual(slugs([row(1, "Acme West"), row(2, "Acme")], kept), [
      [1, "acme"],
      [2, "acme-2"],
    ]);
  });

  it("gives new providers that share a slug their ids", () => {
    assert.deepEqual(slugs([row(1, "Glo Fiber"), row(2, "Glo Fiber")]), [
      [1, "glo-fiber-1"],
      [2, "glo-fiber-2"],
    ]);
  });

  it("frees the slug of a provider that's gone", () => {
    const kept = new Map([[1, "acme"]]);
    assert.deepEqual(slugs([row(2, "Acme")], kept), [[2, "acme"]]);
  });

  it("names a provider whose name has no letters by its id", () => {
    assert.deepEqual(slugs([row(7, "!!!")]), [[7, "isp-7"]]);
  });
});
