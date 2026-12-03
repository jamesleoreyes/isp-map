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

test("Cloudflare's secret is left out locally, and can't be short", () => {
  assert.equal(readEnv({ ORIGIN_SECRET: " " }).ORIGIN_SECRET, undefined);
  const secret = "0123456789abcdef".repeat(4);
  assert.equal(readEnv({ ORIGIN_SECRET: secret }).ORIGIN_SECRET, secret);
  assert.throws(
    () => readEnv({ ORIGIN_SECRET: "hunter2" }),
    /settings: ORIGIN_SECRET\./,
  );
});

test("error reporting accepts a blank setting or an HTTPS DSN with a key and project", () => {
  assert.equal(readEnv({ SENTRY_DSN: " " }).SENTRY_DSN, undefined);
  for (const dsn of [
    "https://token@errors.example.test/42",
    "https://token@errors.example.test:8443/prefix/42",
  ]) {
    assert.equal(readEnv({ SENTRY_DSN: ` ${dsn} ` }).SENTRY_DSN, dsn);
  }
  for (const dsn of [
    "token@host/42",
    "http://token@host/42",
    "https://errors.example.test/42",
    "https://token@host/",
    "https://token@host/42wrong",
    "https://token@host/project",
    "https://bad-key@host/42",
  ]) {
    assert.throws(() => readEnv({ SENTRY_DSN: dsn }), /settings: SENTRY_DSN\./);
  }
});

test("locally, the site may call over HTTP or, with its certificate, HTTPS", () => {
  assert.deepEqual(readEnv({}).WEB_ORIGINS, [
    "http://localhost:3000",
    "https://localhost:3000",
  ]);
});
