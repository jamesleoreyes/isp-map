import { STATES, type State } from "@isp-map/core";

export type { State };

/** Reads "RI,NC" or "all" into states, refusing codes it doesn't know. */
export function parseStates(list: string): State[] {
  if (list.trim().toLowerCase() === "all") return [...STATES];
  return list.split(",").map((code) => {
    const usps = code.trim().toUpperCase();
    const state = STATES.find((s) => s.usps === usps);
    if (!state)
      throw new Error(`Unknown state "${code}". Use USPS codes like RI,NC.`);
    return state;
  });
}
