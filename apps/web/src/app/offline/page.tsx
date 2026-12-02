import type { Metadata } from "next";
import { BrandMark } from "../_components/brand-mark";

// Not a page to find: the service worker keeps it to show in place of a
// page that couldn't load, and search engines and the sitemap leave it out.
export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false, follow: false },
};

/**
 * What public/sw.js shows when a page can't be fetched, in the about
 * page's style. The address stays the one asked for, so trying again is a
 * plain link to it, which works before any script has loaded.
 */
export default function Offline() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10 sm:py-14">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <BrandMark className="size-8 shrink-0 text-info" />
          <h1 className="font-semibold text-3xl tracking-tight">
            No connection
          </h1>
        </div>
        <p className="text-lg text-muted-foreground leading-relaxed">
          The map needs the internet to draw its streets and hexagons and to
          look up an address. Once you&apos;re back online, try again.
        </p>
      </header>
      <p className="text-sm">
        <a
          // biome-ignore lint/a11y/useValidAnchor: an empty address is the page's own, so following it asks the network again
          href=""
          className="underline underline-offset-2 hover:text-foreground"
        >
          Try again
        </a>
      </p>
    </main>
  );
}
