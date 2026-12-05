import { rm } from "node:fs/promises";
import { clearTimeout, setTimeout } from "node:timers";
import type { Db } from "@isp-map/db";
import type { LogEntry } from "../../context.ts";
import type { Servable } from "../vintages.ts";
import type { Selection } from "./data.ts";
import { loadSnapshot } from "./load.ts";

type Loaded = NonNullable<Awaited<ReturnType<typeof loadSnapshot>>>;
type Fallback = "missing" | "loading" | "failed" | "historical";
const RETRY_MS = 60_000;

function same(a: Servable | null, b: Servable | null) {
  return a?.id === b?.id && a?.fingerprint === b?.fingerprint;
}

/** Bounds a cold request's wait. The shared download continues for later tiles. */
async function within<T>(work: Promise<T>, ms: number) {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<undefined>((resolve) => {
        timer = setTimeout(() => resolve(undefined), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Only the active vintage owns a worker. Replacements run serially to bound memory. */
export class ProviderSnapshots {
  private desired: Servable | null = null;
  private loaded: Loaded | null = null;
  private task: Promise<void> | undefined;
  private controller: AbortController | undefined;
  private retryAt = 0;
  private state: Fallback | "ready" = "loading";
  private closed = false;
  private readonly db: Db;
  private readonly log: (entry: LogEntry) => void;

  constructor(db: Db, log: (entry: LogEntry) => void) {
    this.db = db;
    this.log = log;
  }

  activate(vintage: Servable | null) {
    if (this.closed) return;
    if (!same(this.desired, vintage)) {
      this.controller?.abort();
      this.desired = vintage;
      this.retryAt = 0;
      this.state = "loading";
    }
    this.begin();
  }

  private begin() {
    if (this.closed || this.task || Date.now() < this.retryAt) return;
    if (this.state === "ready") return;
    if (!this.desired && !this.loaded) return;
    const target = this.desired;
    this.controller = new AbortController();
    this.task = this.replace(target, this.controller.signal)
      .catch(() => {
        if (this.desired === target) this.failed("failed");
      })
      .finally(() => {
        this.task = undefined;
        if (this.desired !== target) this.begin();
      });
  }

  private failed(reason: Fallback) {
    this.state = reason;
    this.retryAt = Date.now() + RETRY_MS;
    this.log({
      event: "provider_snapshot_unavailable",
      vintage: this.desired?.id,
      reason,
    });
  }

  private async dispose() {
    const loaded = this.loaded;
    this.loaded = null;
    if (!loaded) return;
    await loaded.client.close();
    await rm(loaded.dir, { recursive: true, force: true });
  }

  private async replace(target: Servable | null, signal: AbortSignal) {
    await this.dispose();
    if (!target || signal.aborted) return;
    const start = performance.now();
    const loaded = await loadSnapshot(this.db, target, signal, () => {
      if (this.desired === target && this.loaded && !signal.aborted)
        this.failed("failed");
    });
    this.loaded = loaded;
    if (signal.aborted) return;
    if (!loaded) return this.failed("missing");
    this.state = "ready";
    this.log({
      event: "provider_snapshot_ready",
      vintage: target.id,
      bytes: loaded.bytes,
      ms: Math.round(performance.now() - start),
    });
  }

  private async ready(
    vintage: Servable,
    active: () => Promise<Servable | null>,
  ) {
    await active();
    if (!same(vintage, this.desired)) return "historical" as const;
    this.begin();
    while (this.task && same(vintage, this.desired)) await this.task;
    if (!same(vintage, this.desired)) return "historical" as const;
    return this.state === "ready"
      ? (this.loaded?.client ?? "failed")
      : this.state;
  }

  async lookup(
    vintage: Servable,
    selection: Selection,
    active: () => Promise<Servable | null>,
  ) {
    try {
      const client = await within(this.ready(vintage, active), 2000);
      if (!client || typeof client === "string")
        return { fallback: client ?? "loading" } as const;
      return await client.shares(selection);
    } catch {
      return { fallback: "failed" } as const;
    }
  }

  async close() {
    this.closed = true;
    this.desired = null;
    this.controller?.abort();
    await this.task;
    await this.dispose();
  }
}
