import { GROUPS } from "@isp-map/core";
import { z } from "zod/mini";

const labeledPlan = z.object({
  name: z.string(),
  group: z.enum(GROUPS),
  down: z.number(),
  up: z.number(),
  monthly: z.number(),
  upTo: z.optional(z.number()),
  intro: z.optional(z.object({ months: z.number(), after: z.number() })),
});

/** Every provider's plans as its broadband labels state them: GET /v1/prices. */
export const pricesAnswer = z.array(
  z.object({
    ispId: z.number(),
    source: z.string(),
    checked: z.string(),
    area: z.optional(z.string()),
    plans: z.array(labeledPlan),
  }),
);

export type PricesAnswer = z.infer<typeof pricesAnswer>;
