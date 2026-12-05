import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLd } from "./_components/json-ld";
import { MapApp } from "./_components/map-app";
import { PreloadRelease } from "./_components/preload-release";
import { SITE } from "./_lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** What the site is, for search engines: a free web app drawn from the FCC's data. */
const ABOUT_SITE = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: SITE.name,
      url: SITE.url,
      description: SITE.description,
      inLanguage: "en-US",
    },
    {
      "@type": "WebApplication",
      name: SITE.name,
      url: SITE.url,
      description: SITE.description,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires JavaScript and WebGL.",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      isBasedOn: {
        "@type": "Dataset",
        name: "Broadband Data Collection",
        description:
          "What each internet provider reports it offers at each location in the US, collected by the FCC twice a year.",
        url: "https://broadbandmap.fcc.gov",
        publisher: {
          "@type": "GovernmentOrganization",
          name: "Federal Communications Commission",
          url: "https://www.fcc.gov",
        },
      },
    },
  ],
};

export default function Page() {
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-secondary">
      <PreloadRelease />
      <JsonLd data={ABOUT_SITE} />
      {/* The map says the rest; these are for screen readers and search engines. */}
      <h1 className="sr-only">{SITE.title}</h1>
      <p className="sr-only">
        {SITE.description} Search an address to see what each provider says it
        offers there.
      </p>
      <noscript>
        <div className="absolute inset-0 z-20 grid place-items-center p-6">
          <div className="max-w-md rounded-3xl bg-background p-5 text-sm shadow-(--shadow-panel)">
            The map needs JavaScript to draw.{" "}
            <a href="/about" className="underline underline-offset-2">
              About this map
            </a>{" "}
            says what it shows and where its numbers come from.
          </div>
        </div>
      </noscript>
      {/* The filters live in the page's address, which is only known in the browser. */}
      <Suspense fallback={null}>
        <MapApp />
      </Suspense>
    </main>
  );
}
