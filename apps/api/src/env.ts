import { z } from "zod";

/**
 * A site, written the way a browser names it in a request's Origin header:
 * scheme, host and port, in lower case, with no path.
 */
const origin = z
  .string()
  .trim()
  .pipe(z.url({ protocol: /^https?$/ }))
  .transform((value) => new URL(value).origin);

const parts = (list: string) =>
  list
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

/** Text that may be left out. A line left blank in .env counts as left out. */
const optionalText = z
  .string()
  .optional()
  .transform((value) => value?.trim() || undefined);

// Sentry accepts a word-character key, an optional path, and a numeric project ID.
// Validate here because its parser logs the raw setting on malformed input.
const sentryDsn = z
  .url({ protocol: /^https$/ })
  .regex(
    /^https:\/\/\w+(?::\w*)?@(?:[\w.-]+|\[[\da-fA-F:.]+\])(?::\d+)?(?:\/[^/?#\\\s]+)*\/\d+$/,
  );

/** On a developer's machine, the database the README sets up. Anywhere real, it has to be set. */
const LOCAL_DATABASE = "postgres://localhost:5432/isp_map";

const settings = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    /** Render sets this. Locally the API listens on 4000. */
    PORT: z.coerce.number().int().positive().default(4000),
    /** Render sets this too: the commit the running version was built from. */
    RENDER_GIT_COMMIT: optionalText,
    /** Postgres. On Neon, the pooled address. */
    DATABASE_URL: z.string().min(1).optional(),
    /**
     * The sites allowed to make lookups from a browser, separated by commas.
     * One may stand for a family of sites with a *, as a Vercel project's
     * previews do: https://isp-map-*-jameslreyes.vercel.app.
     */
    WEB_ORIGINS: z
      .string()
      .default("http://localhost:3000,https://localhost:3000")
      .transform(parts)
      .pipe(z.array(origin).min(1)),
    /**
     * On a developer's machine, a certificate and its key, as PEM files, to
     * serve HTTPS with, as the site can for a phone on the same Wi-Fi: a page
     * loaded over HTTPS may only call an API over HTTPS. Paths are from
     * apps/api. Render serves HTTPS in front of the API, so it sets neither.
     */
    HTTPS_CERT: optionalText,
    HTTPS_KEY: optionalText,
    /**
     * In production, the secret Cloudflare adds to each request it passes
     * on, as X-Origin-Auth. Set, the API refuses any request without it but
     * /healthz, so nobody reaches Render around Cloudflare. Long enough not
     * to be guessed: `openssl rand -hex 32` makes one. Left out locally.
     */
    ORIGIN_SECRET: optionalText.pipe(z.string().min(32).optional()),
    /**
     * In production, where Better Stack takes the API's errors, as the
     * address it gives for Sentry's SDKs. Set, each unexpected error is sent
     * there with its stack and route, and nothing of the request. Left out
     * locally, so nothing is sent.
     */
    SENTRY_DSN: optionalText.pipe(sentryDsn.optional()),
  })
  .superRefine(({ HTTPS_CERT, HTTPS_KEY }, context) => {
    // A certificate is no use without its key, nor a key without its certificate.
    if (Boolean(HTTPS_CERT) === Boolean(HTTPS_KEY)) return;
    context.addIssue({
      code: "custom",
      path: [HTTPS_CERT ? "HTTPS_KEY" : "HTTPS_CERT"],
      message: "HTTPS takes a certificate and its key.",
    });
  });

export type Env = Omit<z.infer<typeof settings>, "DATABASE_URL"> & {
  DATABASE_URL: string;
};

/**
 * Reads the settings the API needs, and stops with the names of the ones
 * that are missing or wrong. Values are never printed.
 */
export function readEnv(
  source: Record<string, string | undefined> = process.env,
): Env {
  const result = settings.safeParse(source);
  if (!result.success) {
    const names = [
      ...new Set(result.error.issues.map((issue) => String(issue.path[0]))),
    ];
    throw new Error(
      `Missing or invalid settings: ${names.join(", ")}. See .env.example.`,
    );
  }
  const env = result.data;
  const url =
    env.DATABASE_URL ??
    (env.NODE_ENV === "production" ? undefined : LOCAL_DATABASE);
  if (!url) {
    throw new Error(
      "Missing or invalid settings: DATABASE_URL. See .env.example.",
    );
  }
  return { ...env, DATABASE_URL: url };
}
