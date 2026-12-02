// The deploy workflow's gates, run by actions/github-script: whether CI
// passed the exact revision, and when Render is serving it. Providers'
// answers never become log lines; only the fixed codes below do.

import { setTimeout as delay } from "node:timers/promises";

/** The CI check a revision must pass before it deploys. */
export const REQUIRED_CHECK = "Lint, types, tests and build";

/** Render's states for a deploy still on its way to live. */
const PENDING = new Set([
  "created",
  "queued",
  "build_in_progress",
  "update_in_progress",
  "pre_deploy_in_progress",
]);

/** The only reasons a deploy step gives for failing. */
const FAILURES = new Set([
  "DEPLOYMENT_VALIDATION_FAILED",
  "DEPLOYMENT_VALIDATION_TIMEOUT",
  "RENDER_CONFIGURATION_INVALID",
  "RENDER_DEPLOY_NOT_STARTED",
  "RENDER_DEPLOY_NOT_IDENTIFIED",
  "RENDER_LOOKUP_FAILED",
  "RENDER_REVISION_MISMATCH",
  "RENDER_DEPLOY_FAILED",
  "RENDER_READINESS_TIMEOUT",
]);

/**
 * Whether CI passed a revision: "success", "pending", or a throw when it
 * failed. A re-run after a flake counts, so one success is enough, and a
 * failure counts only once no run of the check is still going.
 */
export function validationState(checkRuns, revision) {
  const runs = checkRuns.filter(
    (run) =>
      run.name === REQUIRED_CHECK &&
      run.app?.slug === "github-actions" &&
      run.head_sha === revision,
  );
  const passed = runs.some(
    (run) => run.status === "completed" && run.conclusion === "success",
  );
  if (passed) return "success";
  if (runs.length === 0 || runs.some((run) => run.status !== "completed")) {
    return "pending";
  }
  throw new Error("DEPLOYMENT_VALIDATION_FAILED");
}

/** Waits for CI to pass a revision, for as long as CI takes and some. */
export async function waitForValidation(
  { github, owner, repo, revision },
  { sleep = delay, attempts = 120 } = {},
) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const checkRuns = await github.paginate(github.rest.checks.listForRef, {
      owner,
      repo,
      ref: revision,
      filter: "all",
      per_page: 100,
    });
    if (validationState(checkRuns, revision) === "success") return;
    await sleep(15_000);
  }
  throw new Error("DEPLOYMENT_VALIDATION_TIMEOUT");
}

/** The settings a Render deploy needs, checked before anything is sent. */
function renderSettings(env) {
  const revision = env.REVISION ?? "";
  const serviceId = env.RENDER_SERVICE_ID ?? "";
  let hook;
  try {
    hook = new URL(env.RENDER_DEPLOY_HOOK_URL ?? "");
  } catch {
    throw new Error("RENDER_CONFIGURATION_INVALID");
  }
  const valid =
    /^[a-f0-9]{40}$/.test(revision) &&
    /^srv-[a-z0-9]+$/.test(serviceId) &&
    Boolean(env.RENDER_API_KEY) &&
    Boolean(env.API_URL) &&
    hook.protocol === "https:" &&
    hook.hostname === "api.render.com";
  if (!valid) throw new Error("RENDER_CONFIGURATION_INVALID");
  hook.searchParams.set("ref", revision);
  return { revision, serviceId, hook, apiKey: env.RENDER_API_KEY };
}

/** Whether the API answers /healthz with this exact commit. */
async function serves(apiUrl, revision, request) {
  try {
    const response = await request(new URL("/healthz", apiUrl), {
      headers: { "Cache-Control": "no-cache" },
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status !== 200) return false;
    const body = await response.json();
    return body.ok === true && body.commit === revision;
  } catch {
    // A new copy may not answer yet; the next try asks again.
    return false;
  }
}

/** Starts Render's deploy of the revision and returns its id. */
async function startDeploy(hook, request) {
  // A lost answer is not retried: it might have queued a deploy already.
  const response = await request(hook, {
    method: "POST",
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status !== 200) throw new Error("RENDER_DEPLOY_NOT_STARTED");
  const deployId = (await response.json()).deploy?.id;
  if (!/^dep-[a-z0-9]+$/.test(deployId ?? "")) {
    throw new Error("RENDER_DEPLOY_NOT_IDENTIFIED");
  }
  return deployId;
}

/**
 * Deploys the revision on Render with its deploy hook, then waits until
 * that deploy is live and the API's /healthz names the same commit.
 */
export async function deployRender(
  env,
  { fetch: request = fetch, sleep = delay, attempts = 90 } = {},
) {
  const { revision, serviceId, hook, apiKey } = renderSettings(env);
  const deployId = await startDeploy(hook, request);
  const url = `https://api.render.com/v1/services/${serviceId}/deploys/${deployId}`;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
  };
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const response = await request(url, {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error("RENDER_LOOKUP_FAILED");
    const deploy = await response.json();
    if (deploy.commit?.id !== revision) {
      throw new Error("RENDER_REVISION_MISMATCH");
    }
    if (deploy.status === "live") {
      if (await serves(env.API_URL, revision, request)) return { deployId };
    } else if (!PENDING.has(deploy.status)) {
      throw new Error("RENDER_DEPLOY_FAILED");
    }
    await sleep(10_000);
  }
  throw new Error("RENDER_READINESS_TIMEOUT");
}

/** A step's failure as one of the fixed codes, never a provider's own words. */
export function failureReason(error) {
  return error instanceof Error && FAILURES.has(error.message)
    ? error.message
    : "DEPLOYMENT_STEP_FAILED";
}
