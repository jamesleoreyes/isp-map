import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "./_components/brand-mark";
import { SITE } from "./_lib/site";

// A layout's title template is for the pages below it, not one beside it,
// so this title is written whole.
export const metadata: Metadata = {
  title: { absolute: `Page not found · ${SITE.name}` },
};

/** Any address the site has no page for, in the about page's style, with the way back. */
export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10 sm:py-14">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <BrandMark className="size-8 shrink-0 text-info" />
          <h1 className="font-semibold text-3xl tracking-tight">
            No page here
          </h1>
        </div>
        <p className="text-lg text-muted-foreground leading-relaxed">
          There&apos;s no page at this address. It may have moved, or the link
          may be mistyped.
        </p>
      </header>
      <p className="text-sm">
        <Link
          href="/"
          className="underline underline-offset-2 hover:text-foreground"
        >
          Back to the map
        </Link>
      </p>
    </main>
  );
}
