"use client";

import { useEffect } from "react";

const NO_TRANSITIONS = "*,*::before,*::after{transition:none !important}";

/**
 * A change of scheme recolors nearly everything at once, and every
 * transition on a color would fire together and smear it. Transitions are
 * off for the frame the new colors land in, so the change snaps.
 */
export function useSnapSchemeChanges(): void {
  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const style = document.createElement("style");
      style.append(document.createTextNode(NO_TRANSITIONS));
      document.head.append(style);
      // Reading layout resolves the new colors while the override holds.
      const _flush = document.body.offsetHeight;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => style.remove());
      });
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
}
