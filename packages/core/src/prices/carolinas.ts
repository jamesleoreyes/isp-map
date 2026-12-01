import type { ProviderPrices } from "../pricing.ts";
import { CHECKED, plan } from "./plan.ts";

/**
 * Fiber and cable providers of North and South Carolina, from their own
 * broadband labels. Residential plans only; where a label leaves out its
 * upload speed, the label's typical upload stands in.
 */
export const CAROLINAS: readonly ProviderPrices[] = [
  {
    // Google Fiber: its North and South Carolina labels list the same plans.
    ispId: 240041,
    source: "https://gfiber.com/broadband-labels/",
    checked: CHECKED,
    area: "North and South Carolina",
    plans: [
      plan("1 Gig", "fiber", 1000, 1000, 70),
      plan("3 Gig", "fiber", 3000, 3000, 100),
      plan("8 Gig", "fiber", 8000, 8000, 150),
    ],
  },
  {
    // Ripple Fiber: no area on its labels.
    ispId: 450093,
    source: "https://ripplefiber.com/current-broadband-facts",
    checked: CHECKED,
    plans: [
      plan("650 Mbps", "fiber", 650, 650, 40),
      plan("1 Gig with WiFi Backup", "fiber", 1000, 1000, 55),
      plan("2 Gig with WiFi Backup", "fiber", 2000, 2000, 75),
      plan("5 Gig with WiFi Backup", "fiber", 5000, 5000, 105),
      plan("8 Gig with WiFi Backup", "fiber", 8000, 8000, 135),
    ],
  },
  {
    // HTC: its label file is dated April 2025; each plan needs 12 months.
    ispId: 130620,
    source: "https://www.htcinc.net/htc-compliance-statement/",
    checked: CHECKED,
    plans: [
      plan("Fiber 500", "fiber", 500, 500, 49.95, { months: 12, after: 69.95 }),
      plan("Fiber 1 Gig", "fiber", 1000, 1000, 54.95, {
        months: 12,
        after: 79.95,
      }),
      plan("Cable 500", "cable", 500, 20, 49.95, { months: 12, after: 69.95 }),
      plan("Cable 1 Gig", "cable", 1000, 35, 54.95, {
        months: 12,
        after: 79.95,
      }),
    ],
  },
  {
    // West Carolina (WCTEL): the labels without a "B" in their ids, which
    // the costlier "B" ones (likely business) are left out beside.
    ispId: 131459,
    source: "https://westcarolina.com/",
    checked: CHECKED,
    plans: [
      plan("250 Mbps", "fiber", 250, 250, 50),
      plan("500 Mbps", "fiber", 500, 500, 65),
      plan("1 Gig", "fiber", 1000, 1000, 80),
      plan("2.5 Gig", "fiber", 2500, 2500, 95),
      plan("5 Gig", "fiber", 5000, 5000, 110),
      plan("8 Gig", "fiber", 8000, 8000, 125),
    ],
  },
  {
    // WOW!: its labels name no area; these are the ones whose prices match
    // its Charleston page. Uploads are the labels' typical ones.
    ispId: 131480,
    source:
      "https://broadband-labels.wowway.com/F00185793750B26DATA05030AA.html",
    checked: CHECKED,
    area: "Charleston, South Carolina",
    plans: [
      plan("Internet 300", "cable", 300, 24, 30),
      plan("Internet 600", "cable", 600, 48, 45),
      plan("Internet 1 Gig", "cable", 1000, 53, 60),
    ],
  },
  {
    // Comporium: prices vary by its service area, and the lowest each plan's
    // labels list is kept. They don't say how long a lower price lasts.
    ispId: 131125,
    source: "https://labels.comporium.com/",
    checked: CHECKED,
    area: "The lowest of its areas' labels",
    plans: [
      plan("Fiber Essential 200", "fiber", 200, 200, 29.94),
      plan("Fiber Standard 400", "fiber", 400, 400, 39.94),
      plan("Fiber Ultra 600", "fiber", 600, 600, 49.94),
      plan("Fiber Zipstream 1 Gig", "fiber", 1000, 1000, 69.94),
      plan("Fiber Zipstream 2 Gig", "fiber", 2000, 2000, 99.94),
      plan("Cable Essential 200", "cable", 200, 10, 29.94),
      plan("Cable Standard 400", "cable", 400, 10, 39.94),
      plan("Cable Ultra 600", "cable", 600, 20, 49.94),
      plan("Cable Zipstream 1 Gig", "cable", 1000, 50, 69.94),
      plan("DSL Package 1", "dsl", 7, 1, 48.45),
      plan("DSL Package 3", "dsl", 11, 1, 74.95),
    ],
  },
  {
    // Vyve: its retail labels name no area. Its standard cable and
    // symmetrical fiber families; not pre-paid, a utility district's fiber,
    // or the cable family with 105 Mbps up, which some markets get.
    // Unstated uploads are the labels' typical ones.
    ispId: 410114,
    source: "https://www.vyvebroadband.com/broadband-labels/",
    checked: CHECKED,
    plans: [
      plan("Vyve Essentials Connect", "cable", 227, 29, 67.49),
      plan("300 Mbps Value", "cable", 300, 35, 87.44),
      plan("600 Mbps Value", "cable", 600, 47, 117.44),
      plan("Vyve Gig Value", "cable", 1000, 56, 157.43),
      plan("2 Gig Value", "cable", 2000, 200, 199.93),
      plan("Vyve 300 Value WiFi", "fiber", 300, 300, 87.44),
      plan("Vyve 600 Value WiFi", "fiber", 600, 600, 117.44),
      plan("Vyve 1 Gig Value WiFi", "fiber", 1000, 1000, 147.43),
      plan("Vyve 2 Gig Value WiFi", "fiber", 2000, 2000, 199.93),
      plan("Vyve 8 Gig Value WiFi", "fiber", 8000, 8000, 399.93),
    ],
  },
  {
    // RiverStreet: its own riverstreet.net has an expired certificate, so
    // these are the labels on myriverstreet.net. Only the plans its pricing
    // page also lists, and its cheapest cable plan.
    ispId: 131486,
    source: "https://myriverstreet.net/standard-pricing/",
    checked: CHECKED,
    plans: [
      plan("Fiber OPTi-Fi 500", "fiber", 500, 500, 85),
      plan("Fiber OPTi-Fi 1GIG", "fiber", 1000, 1000, 110),
      plan("Coax 250/20", "cable", 250, 20, 100),
    ],
  },
];
