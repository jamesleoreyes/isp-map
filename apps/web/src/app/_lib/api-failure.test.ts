import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiFailure, mayRecover } from "./api-failure.ts";

test("asks again after the network fails, or the API is down, slow or busy", () => {
  assert.equal(mayRecover(new TypeError("Failed to fetch")), true);
  assert.equal(mayRecover(new ApiFailure(503, "/v1/meta")), true);
  assert.equal(mayRecover(new ApiFailure(502, "/v1/meta")), true);
  assert.equal(mayRecover(new ApiFailure(408, "/v1/meta")), true);
  assert.equal(mayRecover(new ApiFailure(429, "/v1/meta")), true);
});

test("doesn't ask again where waiting won't help", () => {
  // A wrong address for the API, a request it refused, an answer the site can't read.
  assert.equal(mayRecover(new ApiFailure(404, "/v1/meta")), false);
  assert.equal(mayRecover(new ApiFailure(400, "/v1/meta")), false);
  assert.equal(mayRecover(new SyntaxError("Unexpected token <")), false);
  assert.equal(mayRecover(new Error("Invalid input")), false);
});
