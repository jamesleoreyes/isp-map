import { type Filter, filterQuery } from "@isp-map/core";
import {
  type IspsAnswer,
  ispsAnswer,
  type MetaAnswer,
  metaAnswer,
} from "@isp-map/validation";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod/mini";
import { API_URL } from "./settings";

/** Reads an answer through its schema, so a newer or older API can't break the page. */
async function read<S extends z.core.$ZodType>(
  path: string,
  schema: S,
): Promise<z.output<S>> {
  const res = await fetch(`${API_URL}${path}`);
  if (!res.ok) throw new Error(`The API answered ${res.status} for ${path}`);
  return z.parse(schema, await res.json());
}

export const metaQuery = queryOptions<MetaAnswer>({
  queryKey: ["meta"],
  queryFn: () => read("/v1/meta", metaAnswer),
});

export const ispsQuery = (vintage: string) =>
  queryOptions<IspsAnswer>({
    queryKey: ["isps", vintage],
    queryFn: () => read(`/v1/${vintage}/isps`, ispsAnswer),
  });

/** The map's tile address for a release and a filter, with Mapbox's {z}/{x}/{y} left in. */
export function tileUrl(vintage: string, filter: Filter): string {
  return `${API_URL}/v1/${vintage}/tiles/{z}/{x}/{y}.mvt?${filterQuery(filter)}`;
}
