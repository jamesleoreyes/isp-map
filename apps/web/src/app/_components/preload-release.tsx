"use client";

import { preload } from "react-dom";
import { API_URL, META_PATH } from "../_lib/settings";

/** Discover the active release while the map page's JavaScript is loading. */
export function PreloadRelease() {
  preload(API_URL + META_PATH, { as: "fetch", crossOrigin: "anonymous" });
  return null;
}
