import type { ProviderPrices } from "../pricing.ts";
import { CHECKED, plan } from "./plan.ts";

/**
 * Satellite providers, from their own broadband labels. Speeds are the top
 * of each label's typical range, since the labels name no advertised one.
 *
 * Left out: Viasat, whose labels need an address or a dated catalog form;
 * and, of the wireless and regional providers checked alongside, Skyrunner,
 * whose only labels sit on a test page; Carolina West Wireless, which ended
 * service in September 2026; UScellular, whose sites now lead to
 * T-Mobile's; and Breezeline and Mediacom, which publish no label that can
 * be read without an address.
 */
export const SATELLITE: readonly ProviderPrices[] = [
  {
    // Starlink: its US residential labels, which may predate its newest plans.
    ispId: 430076,
    source: "https://starlink.com/legal/documents/DOC-1559-88369-90",
    checked: CHECKED,
    plans: [
      plan("Residential Lite", "leoSatellite", 100, 25, 80),
      plan("Residential", "leoSatellite", 150, 25, 120),
    ],
  },
  {
    // HughesNet: its labels for the contiguous US, each price for 12 months.
    ispId: 130627,
    source: "https://www.hughesnet.com/labels",
    checked: CHECKED,
    area: "Contiguous US",
    plans: [
      plan("Lite", "geoSatellite", 25, 3, 44.99, { months: 12, after: 54.99 }),
      plan("Select", "geoSatellite", 50, 5, 54.99, {
        months: 12,
        after: 79.99,
      }),
      plan("Elite", "geoSatellite", 100, 5, 69.99, {
        months: 12,
        after: 94.99,
      }),
      plan("Fusion", "geoSatellite", 100, 5, 99.99, {
        months: 12,
        after: 124.99,
      }),
    ],
  },
];
