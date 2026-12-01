import type { ProviderPrices } from "../pricing.ts";
import { CHECKED, plan, ranged } from "./plan.ts";

/**
 * National cable, telco and fixed wireless providers, from their own
 * broadband labels. Residential plans only. Where a label leaves out its
 * upload speed, the label's typical upload stands in. Where a provider's
 * labels list a plan at many prices with no area, the plan keeps the range.
 *
 * Left out: Frontier, whose label file lists each plan at prices from $20
 * to $300 with no area; Verizon and Cox, whose labels need an address (Cox's
 * are now Spectrum's); and Lumos, now T-Mobile Fiber, which shows no labels
 * without one.
 */
export const NATIONAL: readonly ProviderPrices[] = [
  {
    // Spectrum: its national labels, a 12-month price and then the standard
    // one. Its rural fiber is sold on the same plans, symmetric.
    ispId: 130235,
    source: "https://labels.bcl.spectrum.com/RESI-SIP4-A-NAT1Y-EN.html",
    checked: CHECKED,
    plans: [
      plan("Internet 100", "cable", 100, 23, 30, { months: 12, after: 50 }),
      plan("Internet 500", "cable", 500, 23, 50, { months: 12, after: 85 }),
      plan("Internet 1 Gig", "cable", 1000, 40, 70, {
        months: 12,
        after: 105,
      }),
      plan("Internet 100", "fiber", 100, 100, 30, { months: 12, after: 50 }),
      plan("Internet 500", "fiber", 500, 500, 50, { months: 12, after: 85 }),
      plan("Internet 1 Gig", "fiber", 1000, 1000, 70, {
        months: 12,
        after: 105,
      }),
    ],
  },
  {
    // Xfinity: its current plans' most common label terms, a 60-month
    // price and then the list price, which every label of a plan shares.
    // Cable uploads are the lowest its labels list.
    ispId: 130317,
    source: "https://www.xfinity.com/policies/internet-broadband-disclosures",
    checked: CHECKED,
    area: "Its labels' most common terms",
    plans: [
      plan("300 Mbps", "cable", 300, 35, 50, { months: 60, after: 80 }),
      plan("500 Mbps", "cable", 500, 35, 55, { months: 60, after: 95 }),
      plan("1 Gig", "cable", 1000, 35, 60, { months: 60, after: 110 }),
      plan("2 Gig", "cable", 2000, 250, 110, { months: 60, after: 140 }),
      plan("300 Mbps", "fiber", 300, 300, 50, { months: 60, after: 80 }),
      plan("500 Mbps", "fiber", 500, 500, 55, { months: 60, after: 95 }),
      plan("1 Gig", "fiber", 1000, 1000, 60, { months: 60, after: 110 }),
      plan("2 Gig", "fiber", 2000, 2000, 110, { months: 60, after: 140 }),
    ],
  },
  {
    // AT&T: the only labels it shows without an address. Internet Air's
    // speeds are the top of its labels' typical range.
    ispId: 130077,
    source:
      "https://www.att.com/labels/shared/nutrition/F0005937974709209281829172",
    checked: CHECKED,
    plans: [
      plan("Internet 1000", "fiber", 1000, 1000, 90),
      plan("Internet Air", "fixedWireless", 225, 30, 65),
    ],
  },
  {
    // T-Mobile: each plan is labeled at two prices it doesn't explain.
    // Speeds are the top of its labels' typical range.
    ispId: 130403,
    source:
      "https://www.t-mobile.com/landing-pages/broadband-facts/t-mobile-fcc-broadband-facts",
    checked: CHECKED,
    plans: [
      ranged("Rely Home Internet", "fixedWireless", 354, 55, 45, 60),
      ranged("Amplified Home Internet", "fixedWireless", 498, 55, 55, 70),
      plan("All In Home Internet", "fixedWireless", 498, 55, 70),
    ],
  },
  {
    // Optimum: its labels name no area. The plans it labels for its
    // western markets, where the Carolinas are, and its 1 Gig.
    ispId: 130370,
    source: "https://www.optimum.com/terms-of-service/open-internet-disclosure",
    checked: CHECKED,
    plans: [
      plan("100 Mbps Internet", "cable", 100, 11, 35, {
        months: 12,
        after: 50,
      }),
      plan("300 Mbps Internet", "cable", 300, 22, 45, {
        months: 12,
        after: 70,
      }),
      plan("1 Gig Internet", "cable", 1000, 38, 85, { months: 12, after: 110 }),
    ],
  },
  {
    // Brightspeed: its January 2026 label file, no introductory prices.
    // Not the legacy plans existing customers keep.
    ispId: 470022,
    source: "https://www.brightspeed.com/help/broadband-label",
    checked: CHECKED,
    plans: [
      ranged("Fiber Internet 100 Mbps", "fiber", 100, 100, 29.99, 69.99),
      ranged("Fiber Internet 300 Mbps", "fiber", 300, 300, 49, 59),
      ranged("Fiber Internet 500 Mbps", "fiber", 500, 500, 39.99, 79.99),
      ranged("Fiber Internet 1 Gig", "fiber", 1000, 1000, 49, 89.99),
      ranged("Fiber Internet 2 Gig", "fiber", 2000, 2000, 69, 109.99),
      plan("Internet 10 Mbps", "dsl", 10, 0.8, 65),
      plan("Internet 40 Mbps", "dsl", 40, 3, 65),
      plan("Internet 100 Mbps", "dsl", 100, 10, 65),
    ],
  },
  {
    // Kinetic: no introductory prices. Its faster plans are taken as fiber,
    // with the typical upload most of their labels list.
    ispId: 131413,
    source: "https://www.gokinetic.com/about/legal/legal-notices",
    checked: CHECKED,
    plans: [
      ranged("100 Mbps", "fiber", 100, 25, 24.99, 59.99),
      ranged("300 Mbps", "fiber", 300, 25, 34.99, 59.99),
      ranged("1 Gig", "fiber", 1000, 25, 44.99, 74.99),
      ranged("2 Gig", "fiber", 2000, 2000, 64.99, 89.99),
      plan("25 Mbps", "dsl", 25, 3, 59.99),
      plan("75 Mbps", "dsl", 75, 8, 59.99),
    ],
  },
];
