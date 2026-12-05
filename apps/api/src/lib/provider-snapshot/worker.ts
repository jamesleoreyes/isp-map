import { parentPort, workerData } from "node:worker_threads";
import { calculate, openProviderData, type Selection } from "./data.ts";

const port = parentPort;
if (!port) throw new Error("Provider snapshot needs a worker port");
const data = openProviderData(workerData);
port.on(
  "message",
  ({ key, selection }: { key: string; selection: Selection }) => {
    const start = performance.now();
    const rows = calculate(data, selection);
    port.postMessage({ key, rows, ms: performance.now() - start });
  },
);
port.postMessage({ ready: true });
