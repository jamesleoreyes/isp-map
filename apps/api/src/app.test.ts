import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Db } from "@isp-map/db";
import { createTestDb } from "@isp-map/db/testing";
import { createApp } from "./app.ts";

let db: Db;
let close: () => Promise<void>;
let app: ReturnType<typeof createApp>;

before(async () => {
  ({ db, close } = await createTestDb());
  app = createApp({ db, webOrigins: ["http://localhost:3000"] });
});

after(async () => close());

test("/healthz answers without the database", async () => {
  const res = await app.request("/healthz");
  assert.equal(res.status, 200);
});
