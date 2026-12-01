import assert from "node:assert/strict";
import { test } from "node:test";
import { callerAddress, createLimiter } from "./rate-limit.ts";

test("a caller gets its allowance per window, then waits for the next", () => {
  let time = 0;
  const limiter = createLimiter({ limit: 2, windowMs: 60_000 }, () => time);
  assert.equal(limiter.take("a").ok, true);
  assert.equal(limiter.take("a").ok, true);
  const third = limiter.take("a");
  assert.equal(third.ok, false);
  assert.equal(third.retryAfterSeconds, 60);
  assert.equal(limiter.take("b").ok, true, "another caller has its own count");
  time = 60_000;
  assert.equal(limiter.take("a").ok, true, "a new window starts over");
});

test("the caller is the first address Render forwards", () => {
  assert.equal(callerAddress("203.0.113.7, 10.0.0.1"), "203.0.113.7");
  assert.equal(callerAddress(undefined), "unknown");
});
