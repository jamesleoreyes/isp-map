// `pnpm dev` for the site. With a certificate and its key in .certs (say
// mkcert's, made for this computer's .local name and localhost), it serves
// HTTPS, which a phone on the same Wi-Fi needs before it will share where
// it is. Without them it serves plain HTTP, so a fresh checkout starts as
// it is.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

// next's own command, run with this Node, so it needs no PATH or shell.
const NEXT = createRequire(import.meta.url).resolve("next/dist/bin/next");
const CERT = ".certs/cert.pem";
const KEY = ".certs/cert-key.pem";

const https =
  existsSync(CERT) && existsSync(KEY)
    ? [
        "--experimental-https",
        "--experimental-https-cert",
        CERT,
        "--experimental-https-key",
        KEY,
      ]
    : [];

const server = spawn(process.execPath, [NEXT, "dev", ...https], {
  stdio: "inherit",
});

// Stopping this stops the server, and the server's end is this one's.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => server.kill(signal));
}
server.on("error", (error) => {
  console.error(error);
  process.exit(1);
});
server.on("exit", (code, signal) => process.exit(code ?? (signal ? 0 : 1)));
