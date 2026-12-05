import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { BrandMark } from "../_components/brand-mark";
import { BackToMap } from "../_components/map-links";
import { ERRORS_DSN } from "../_lib/settings";

export const metadata: Metadata = {
  title: "About",
  description:
    "How the map works: what it shows, where its numbers come from, how fine it is, and what happens to what you type.",
  alternates: { canonical: "/about" },
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold text-lg">{title}</h2>
      <ul className="flex list-disc flex-col gap-2 ps-5 text-muted-foreground leading-relaxed marker:text-foreground/40">
        {children}
      </ul>
    </section>
  );
}

/** How the map works, in plain words, with the credits its data and basemap ask for. */
export default function AboutPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10 sm:py-14">
      <p className="text-sm">
        <Suspense fallback={<Link href="/">Back to the map</Link>}>
          <BackToMap />
        </Suspense>
      </p>
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <BrandMark className="size-8 shrink-0 text-info" />
          <h1 className="font-semibold text-3xl tracking-tight">
            About this map
          </h1>
        </div>
        <p className="text-lg text-muted-foreground leading-relaxed">
          For each place, one number: the share of homes there that can get the
          internet service you filtered for. Search an address to see what each
          provider says it offers there.
        </p>
      </header>
      <Section title="What the map shows">
        <li>
          A hexagon&apos;s color is the share of its homes that can get your
          filter: the technologies, a download and upload speed, low latency,
          and one provider or any. Grey means homes are there, but none of them
          can.
        </li>
        <li>
          Colored by best speed, a hexagon shows the fastest download its homes
          can get over those technologies at that upload, and turns grey under
          the download you asked for.
        </li>
        <li>
          A home is a building the FCC counts as a place for broadband, so an
          apartment building counts once.
        </li>
      </Section>
      <Section title="Where the numbers come from">
        <li>
          The FCC&apos;s Broadband Data Collection: what each provider reports
          it offers at each location, twice a year. The map shows one release,
          dated in its legend.
        </li>
        <li>
          Providers report it themselves. It says what they offer, not what
          anyone pays or the speed they get, and some of it is wrong. Check with
          a provider before you sign up.
        </li>
        <li>
          Speeds are the fastest each provider advertises, in whole Mbps. An
          offer reported as 0/0 is service slower than 10/1.
        </li>
        <li>
          Satellite service is reported nearly everywhere, so the map
          doesn&apos;t draw it by provider. Search an address to see each
          one&apos;s offer there.
        </li>
      </Section>
      <Section title="What the prices are">
        <li>
          Each price is from the provider&apos;s own broadband label, the FCC
          disclosure every provider publishes for its plans. A panel shows the
          cheapest plan that meets your filter, links its label, and says what
          an introductory price becomes.
        </li>
        <li>
          Prices can vary by address, and only the larger providers&apos; labels
          have been read so far. A provider with no price shown has none on file
          yet.
        </li>
        <li>
          A price limit sorts the providers in the panels and the picker. It
          doesn&apos;t change the map&apos;s colors, since a label isn&apos;t
          tied to a place.
        </li>
      </Section>
      <Section title="How fine it is">
        <li>
          The FCC doesn&apos;t publish where each location is, only its census
          block and its hexagon. So the finest the map can say is a hexagon of
          about 0.3 square miles, and coarser ones as you zoom out.
        </li>
        <li>
          An address is answered for the homes on its census block inside its
          hexagon, or else its whole block. Where the Census Bureau can&apos;t
          place it, the answer is for its hexagon.
        </li>
      </Section>
      <Section title="What happens to what you type">
        <li>
          What you type in the search goes to Mapbox, to find places. Nothing it
          answers is kept.
        </li>
        <li>
          When you pick an address, the map&apos;s server is sent its point,
          never the address, and passes the point to the Census Bureau&apos;s
          geocoder to find its block. Neither is kept or logged.
        </li>
        <li>
          The page&apos;s address keeps the map&apos;s view and your filters, to
          about a kilometer, and never what you searched.
        </li>
        <li>
          Vercel Web Analytics counts page visits and how often pausing over a
          hexagon loads provider details that a click then uses. It receives the
          page&apos;s address cut to its path, without the map&apos;s view or
          your filters. These counts include no locations or provider names.
        </li>
        {ERRORS_DSN && (
          <li>
            When something on a page fails, Better Stack is told what failed and
            where in the site&apos;s code, with the page&apos;s address cut to
            its path. Never the map&apos;s view, your filters or what you
            searched.
          </li>
        )}
      </Section>
      <Section title="Credits">
        <li>
          Data from the FCC&apos;s Broadband Data Collection. This site uses the
          FCC&apos;s data but is not endorsed or certified by the FCC.
        </li>
        <li>
          Providers&apos; logos come from their own websites and are their
          owners&apos; trademarks, shown only to name them. No provider endorses
          this site.
        </li>
        <li>Map © Mapbox, © OpenStreetMap contributors.</li>
        <li>Census blocks from the U.S. Census Bureau.</li>
      </Section>
    </main>
  );
}
