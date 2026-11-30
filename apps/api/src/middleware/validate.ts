// A schema from @isp-map/validation, checked where a route is declared, so
// the handler is given data that is already valid.

import { apiError } from "@isp-map/validation";
import type { MiddlewareHandler, ValidationTargets } from "hono";
import { validator } from "hono/validator";
import { z } from "zod/mini";
import type { AppEnv } from "../context.ts";

export function validate<
  Target extends keyof ValidationTargets,
  S extends z.core.$ZodType,
>(
  target: Target,
  schema: S,
): MiddlewareHandler<
  AppEnv,
  string,
  {
    in: { [K in Target]: z.input<S> };
    out: { [K in Target]: z.output<S> };
  }
> {
  return validator(target, (value, c) => {
    const checked = z.safeParse(schema, value);
    if (checked.success) return checked.data;
    c.set("outcome", "invalidRequest");
    return c.json(
      apiError("invalidRequest", {
        fields: checked.error.issues.map((issue) => issue.path.join(".")),
      }),
      400,
    );
  }) as MiddlewareHandler<AppEnv>;
}
