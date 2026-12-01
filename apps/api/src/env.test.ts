import assert from "node:assert/strict";
import { test } from "node:test";
import { readEnv } from "./env.ts";

test("the API serves plain HTTP unless given a certificate and its key", () => {
  const env = readEnv({ HTTPS_CERT: " ", HTTPS_KEY: "" });
  assert.equal(env.HTTPS_CERT, undefined);
  assert.equal(env.HTTPS_KEY, undefined);
});

test("a certificate and its key are kept as written", () => {
  const env = readEnv({ HTTPS_CERT: "cert.pem ", HTTPS_KEY: "key.pem" });
  assert.equal(env.HTTPS_CERT, "cert.pem");
  assert.equal(env.HTTPS_KEY, "key.pem");
});

test("one without the other stops the API, naming the one left out", () => {
  assert.throws(
    () => readEnv({ HTTPS_CERT: "cert.pem" }),
    /settings: HTTPS_KEY\./,
  );
  assert.throws(
    () => readEnv({ HTTPS_KEY: "key.pem" }),
    /settings: HTTPS_CERT\./,
  );
});

test("locally, the site may call over HTTP or, with its certificate, HTTPS", () => {
  assert.deepEqual(readEnv({}).WEB_ORIGINS, [
    "http://localhost:3000",
    "https://localhost:3000",
  ]);
});
