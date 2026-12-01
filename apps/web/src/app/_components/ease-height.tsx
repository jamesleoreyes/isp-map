"use client";

import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";

const QUIET = "(prefers-reduced-motion: reduce)";

/**
 * Its children, eased from the height they had to the height they take
 * whenever `swap` changes, as when placeholders give way to what they stood
 * for, so a panel grows or shrinks smoothly rather than jumping. Between
 * swaps it's as tall as its children, and anything inside that animates
 * its own height does so untouched.
 */
export function EaseHeight({
  swap,
  children,
}: {
  swap: unknown;
  children: ReactNode;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  // The height last drawn, kept up as it changes, so a swap knows where it starts.
  const drawn = useRef<number | null>(null);
  useEffect(() => {
    const content = inner.current;
    if (!content) return;
    const observer = new ResizeObserver(() => {
      drawn.current = content.offsetHeight;
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs for each swap, which it doesn't read
  useLayoutEffect(() => {
    const box = outer.current;
    const content = inner.current;
    const from = drawn.current;
    if (!box || !content || from === null) return;
    const to = content.offsetHeight;
    if (from === to || matchMedia(QUIET).matches) return;
    box.style.height = `${from}px`;
    box.style.overflow = "hidden";
    box.getBoundingClientRect();
    box.style.height = `${to}px`;
    const reset = () => {
      box.style.height = "";
      box.style.overflow = "";
    };
    // Only its own height's end settles it: its children's transitions end
    // here too, as their events bubble up.
    const ended = (event: TransitionEvent) => {
      if (event.target !== box || event.propertyName !== "height") return;
      box.removeEventListener("transitionend", ended);
      reset();
    };
    box.addEventListener("transitionend", ended);
    return () => {
      box.removeEventListener("transitionend", ended);
      reset();
    };
  }, [swap]);
  return (
    <div
      ref={outer}
      className="transition-[height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
    >
      <div ref={inner}>{children}</div>
    </div>
  );
}
