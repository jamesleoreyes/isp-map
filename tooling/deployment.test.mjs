import assert from "node:assert/strict";
import { test } from "node:test";
import {
  deployRender,
  failureReason,
  REQUIRED_CHECK,
  validationState,
  waitForValidation,
} from "./deployment.mjs";

const SHA = "a".repeat(40);
const OTHER = "b".repeat(40);

const run = (status, conclusion, overrides = {}) => ({
  name: REQUIRED_CHECK,
  app: { slug: "github-actions" },
  head_sha: SHA,
  status,
  conclusion,
  ...overrides,
});

test("one passing run of the check is enough, even beside a flake", () => {
  assert.equal(
    validationState(
      [run("completed", "failure"), run("completed", "success")],
      SHA,
    ),
    "success",
  );
});

test("no run yet, or one still going, is pending", () => {
  assert.equal(validationState([], SHA), "pending");
  assert.equal(
    validationState(
      [run("completed", "failure"), run("in_progress", null)],
      SHA,
    ),
    "pending",
  );
  assert.equal(
    validationState([run("completed", "success", { head_sha: OTHER })], SHA),
    "pending",
  );
  assert.equal(
    validationState(
      [run("completed", "success", { app: { slug: "other" } })],
      SHA,
    ),
    "pending",
  );
});

test("a finished failure stops the deploy", () => {
  assert.throws(
    () => validationState([run("completed", "failure")], SHA),
    /DEPLOYMENT_VALIDATION_FAILED/,
  );
});

test("waiting for CI gives up after its attempts", async () => {
  const github = {
    paginate: async () => [],
    rest: { checks: { listForRef: () => {} } },
  };
  await assert.rejects(
    waitForValidation(
      { github, owner: "o", repo: "r", revision: SHA },
      { sleep: async () => {}, attempts: 2 },
    ),
    /DEPLOYMENT_VALIDATION_TIMEOUT/,
  );
});

const ENV = {
  REVISION: SHA,
  RENDER_SERVICE_ID: "srv-abc123",
  RENDER_API_KEY: "key",
  RENDER_DEPLOY_HOOK_URL: "https://api.render.com/deploy/srv-abc123?key=secret",
  API_URL: "https://api.example.com",
};

/** Render and the API, answering in turn: the hook, then each deploy status, with /healthz after each live one. */
function fakeRender(statuses, { commit = SHA, healthCommit = SHA } = {}) {
  const calls = [];
  const request = async (input, init = {}) => {
    const url = String(input);
    calls.push({ url, method: init.method ?? "GET" });
    if (url.startsWith("https://api.render.com/deploy/")) {
      return Response.json({ deploy: { id: "dep-xyz" } });
    }
    if (url.endsWith("/healthz")) {
      return Response.json({ ok: true, commit: healthCommit });
    }
    return Response.json({
      id: "dep-xyz",
      status: statuses.shift() ?? "live",
      commit: { id: commit },
    });
  };
  return { request, calls };
}

test("a deploy is done once Render says live and the API names the commit", async () => {
  const render = fakeRender([
    "build_in_progress",
    "update_in_progress",
    "live",
  ]);
  const result = await deployRender(ENV, {
    fetch: render.request,
    sleep: async () => {},
  });
  assert.deepEqual(result, { deployId: "dep-xyz" });
  const hook = new URL(render.calls[0].url);
  assert.equal(render.calls[0].method, "POST");
  assert.equal(hook.searchParams.get("ref"), SHA);
  assert.ok(render.calls.at(-1).url.endsWith("/healthz"));
});

test("an old copy still answering keeps the deploy waiting", async () => {
  const render = fakeRender([], { healthCommit: OTHER });
  await assert.rejects(
    deployRender(ENV, {
      fetch: render.request,
      sleep: async () => {},
      attempts: 3,
    }),
    /RENDER_READINESS_TIMEOUT/,
  );
});

test("a failed build, or another commit, stops the deploy", async () => {
  const failed = fakeRender(["build_failed"]);
  await assert.rejects(
    deployRender(ENV, { fetch: failed.request, sleep: async () => {} }),
    /RENDER_DEPLOY_FAILED/,
  );
  const other = fakeRender(["live"], { commit: OTHER });
  await assert.rejects(
    deployRender(ENV, { fetch: other.request, sleep: async () => {} }),
    /RENDER_REVISION_MISMATCH/,
  );
});

test("settings are checked before anything is sent", async () => {
  const render = fakeRender([]);
  for (const env of [
    { ...ENV, REVISION: "main" },
    { ...ENV, RENDER_DEPLOY_HOOK_URL: "https://evil.example/deploy" },
    { ...ENV, RENDER_API_KEY: "" },
  ]) {
    await assert.rejects(
      deployRender(env, { fetch: render.request }),
      /RENDER_CONFIGURATION_INVALID/,
    );
  }
  assert.equal(render.calls.length, 0);
});

test("only fixed codes ever reach the log", () => {
  assert.equal(
    failureReason(new Error("RENDER_DEPLOY_FAILED")),
    "RENDER_DEPLOY_FAILED",
  );
  assert.equal(
    failureReason(new Error("secret-bearing provider text")),
    "DEPLOYMENT_STEP_FAILED",
  );
  assert.equal(failureReason("nope"), "DEPLOYMENT_STEP_FAILED");
});
