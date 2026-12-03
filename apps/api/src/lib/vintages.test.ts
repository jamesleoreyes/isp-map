import assert from "node:assert/strict";
import { test } from "node:test";
import { createTestDb, createTestVintage } from "@isp-map/db/testing";
import { createVintageCache } from "./vintages.ts";

test("the live vintage answers from memory while it's asked for again", async () => {
  const { db, close } = await createTestDb();
  try {
    await createTestVintage(db, "2025-06", {});
    let time = 0;
    const vintages = createVintageCache(db, () => time);
    assert.equal((await vintages.active())?.id, "2025-06");
    await createTestVintage(db, "2025-12", {});
    time = 30_000;
    assert.equal((await vintages.active())?.id, "2025-06", "within a minute");
    time = 61_000;
    assert.equal(
      (await vintages.active())?.id,
      "2025-06",
      "a stale vintage answers at once",
    );
    let latest: string | undefined;
    for (let i = 0; i < 100 && latest !== "2025-12"; i++) {
      await new Promise((settle) => setTimeout(settle, 5));
      latest = (await vintages.active())?.id;
    }
    assert.equal(latest, "2025-12", "then the new one, once it's known");
  } finally {
    await close();
  }
});
