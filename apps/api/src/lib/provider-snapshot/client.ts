import { Worker } from "node:worker_threads";
import type { CellShare } from "@isp-map/db";
import { createLru } from "../lru.ts";
import type { Selection } from "./data.ts";

type Answer = { cells: Map<string, CellShare>; ms: number };
type Reply = { ready: true } | { key: string; rows: CellShare[]; ms: number };

/** Each process has one worker. A canonical selection computes once for all its tiles. */
export class SnapshotClient {
  private readonly worker: Worker;
  private readonly loaded = Promise.withResolvers<void>();
  readonly ready = this.loaded.promise;
  private readonly cache = createLru<Answer>(
    32_000,
    (answer) => answer.cells.size || 1,
  );
  private readonly pending = new Map<string, PromiseWithResolvers<Answer>>();
  private failed = false;

  constructor(file: string, onFailure: () => void) {
    const url = new URL(
      import.meta.url.endsWith(".ts") ? "./worker.ts" : "./provider-worker.mjs",
      import.meta.url,
    );
    this.worker = new Worker(url, { workerData: file });
    const stop = () => {
      if (this.failed) return;
      this.failed = true;
      const error = new Error("Provider snapshot worker stopped");
      this.loaded.reject(error);
      for (const job of this.pending.values()) job.reject(error);
      this.pending.clear();
      onFailure();
    };
    this.worker.on("error", stop);
    this.worker.on("exit", stop);
    this.worker.on("message", (msg: Reply) => this.receive(msg));
  }

  private receive(msg: Reply) {
    if ("ready" in msg) return this.loaded.resolve();
    const answer = {
      cells: new Map(msg.rows.map((row) => [row.h3, row])),
      ms: msg.ms,
    };
    this.cache.set(msg.key, answer);
    this.pending.get(msg.key)?.resolve(answer);
    this.pending.delete(msg.key);
  }

  async shares(selection: Selection) {
    if (this.failed) throw new Error("Provider snapshot unavailable");
    const key = JSON.stringify(selection);
    const kept = this.cache.get(key);
    if (kept) return { cells: kept.cells, ms: 0 };
    let job = this.pending.get(key);
    if (!job) {
      job = Promise.withResolvers<Answer>();
      this.pending.set(key, job);
      this.worker.postMessage({ key, selection });
    }
    return job.promise;
  }

  async close() {
    await this.worker.terminate();
  }
}
