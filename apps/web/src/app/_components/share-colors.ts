/**
 * The share card's colors: theme.css's light palette and the map's ramp.
 * The card is drawn without the page's styles, so they're written out here,
 * and share-card.test.ts checks them against theme.css.
 */
export const CARD = {
  paper: "#ffffff",
  ink: "#17191c",
  slate: "#5b616b",
  signal: "#1f5fbf",
  /** A hexagon with homes, none of which can get the filter. */
  none: "#dcdfe4",
  /** From a few of a hexagon's homes to nearly all of them. */
  ramp: ["#dbe8f7", "#a6c6ee", "#6a9fe0", "#2f6fc6", "#123f86"],
  /** The basemap's water, drawn over the hexagons as the map draws it. */
  water: "#bfe1ee",
} as const;
