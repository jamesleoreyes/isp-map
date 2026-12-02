import type { ReactNode } from "react";

/** A term and what it means, one to a line. */
function Term({ name, children }: { name: string; children: ReactNode }) {
  return (
    <p>
      <span className="font-medium">{name}:</span>{" "}
      <span className="text-muted-foreground">{children}</span>
    </p>
  );
}

/** What the speeds mean, for the Speed section's ⓘ. */
export const SPEED_NOTE = (
  <p>
    The fastest download and upload each provider advertises, in megabits a
    second. 100/20, 100 down and 20 up, is the FCC&apos;s benchmark for
    broadband.
  </p>
);

/** What each connection is, for the Connection type section's ⓘ. */
export const CONNECTION_NOTE = (
  <div className="flex flex-col gap-1.5">
    <Term name="Fiber">
      light through glass, the fastest, as quick up as down.
    </Term>
    <Term name="Cable">TV lines, fast down and slower up.</Term>
    <Term name="Fixed wireless">
      a radio link from a tower to the home, as 5G home internet is.
    </Term>
    <Term name="DSL">
      phone lines, slower the farther a home is from the provider.
    </Term>
    <Term name="Satellite">
      low-orbit is fast with low latency; geostationary is slower, and high
      latency.
    </Term>
  </div>
);

/** What latency is, for the low-latency switch's ⓘ. */
export const LATENCY_NOTE = (
  <p>
    Latency is the wait before data arrives. Service the FCC counts as high
    latency, over 100 milliseconds, makes video calls and games lag.
  </p>
);

/** What the two colorings show, for Color by's ⓘ. */
export const COLOR_BY_NOTE = (
  <div className="flex flex-col gap-1.5">
    <Term name="Share of homes">
      how many of a hexagon&apos;s homes can get the service you filtered for.
    </Term>
    <Term name="Best speed">
      the fastest download any of its homes can get over the connections you
      chose.
    </Term>
  </div>
);

/** What a hexagon's share and its providers' bars show, for its panel's headline. */
export const CELL_NOTE = (
  <div className="flex flex-col gap-1.5">
    <p>
      The share of this hexagon&apos;s homes that can get what you filtered for,
      from any provider.
    </p>
    <p className="text-muted-foreground">
      Each provider&apos;s bar is the hexagon&apos;s homes, filled for those it
      reaches: blue where its service there meets your filters, grey where it
      doesn&apos;t.
    </p>
  </div>
);
