"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

const LINK = "underline underline-offset-2 hover:text-foreground";

/** A link that keeps the page's address: the map's view and filters, and nothing else. */
function KeepingView({ to, children }: { to: string; children: ReactNode }) {
  const query = useSearchParams().toString();
  return (
    <Link href={query ? `${to}?${query}` : to} className={LINK}>
      {children}
    </Link>
  );
}

/** From the map to the page that says how it works. */
export function AboutLink() {
  return <KeepingView to="/about">About</KeepingView>;
}

/** From the about page back to the map as it was. */
export function BackToMap() {
  return <KeepingView to="/">Back to the map</KeepingView>;
}
